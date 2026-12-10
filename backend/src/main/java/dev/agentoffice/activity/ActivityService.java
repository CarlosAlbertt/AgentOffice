package dev.agentoffice.activity;

import dev.agentoffice.catalog.Agent;
import dev.agentoffice.catalog.AgentAlias;
import dev.agentoffice.catalog.AgentAliasRepository;
import dev.agentoffice.catalog.AgentDto;
import dev.agentoffice.catalog.AgentRepository;
import dev.agentoffice.catalog.AgentStatus;
import dev.agentoffice.hooks.HookSignal;
import dev.agentoffice.session.SessionAggregate;
import dev.agentoffice.session.SessionState;
import dev.agentoffice.session.SessionStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

/**
 * Applies hook signals. Each agent keeps one state per Claude Code session, so two windows working
 * at once no longer overwrite each other; the status shown for the agent is the most urgent of them.
 */
@Service
public class ActivityService {

    private static final Logger log = LoggerFactory.getLogger(ActivityService.class);

    /** Hooks without a session id (old Claude Code versions, manual tests) share one bucket. */
    static final String UNKNOWN_SESSION = "unknown";

    private final AgentRepository agents;
    private final AgentAliasRepository aliases;
    private final AgentEventRepository events;
    private final SessionStore sessions;
    private final ApplicationEventPublisher publisher;
    private final Clock clock;

    public ActivityService(AgentRepository agents, AgentAliasRepository aliases, AgentEventRepository events,
                           SessionStore sessions, ApplicationEventPublisher publisher, Clock clock) {
        this.agents = agents;
        this.aliases = aliases;
        this.events = events;
        this.sessions = sessions;
        this.publisher = publisher;
        this.clock = clock;
    }

    /** Applies one hook signal: updates the agent's state in that session, logs it and notifies viewers after commit. */
    @Transactional
    public AgentDto apply(HookSignal signal) {
        Instant now = clock.instant();
        String agentId = resolve(signal.routingKey());
        String session = signal.sessionId() == null ? UNKNOWN_SESSION : signal.sessionId();

        // Lock order: session row, then agents by id, then their states (see SessionStore).
        sessions.touch(session, signal.project(), now);
        Set<String> touched = new TreeSet<>();
        touched.add(agentId);
        if (signal.endsSession()) {
            touched.addAll(sessions.agentsIn(List.of(session)));
        } else if (signal.endsTurn()) {
            touched.addAll(sessions.agentsBusyIn(session));
        }
        List<Agent> locked = agents.lockAllById(touched);
        Agent agent = locked.stream().filter(a -> a.getId().equals(agentId)).findFirst()
                .orElseThrow(() -> new IllegalStateException("Catalog is missing agent " + agentId));

        if (signal.endsSession()) {
            sessions.deleteSessions(List.of(session));
        } else {
            if (signal.status() != null && !agent.isPlanned()) {
                sessions.upsertState(agentId, session, signal.status(), signal.summary(), now);
            }
            if (signal.endsTurn()) {
                List<String> others = touched.stream().filter(id -> !id.equals(agentId)).toList();
                sessions.finishTurn(session, others, "Turno terminado", now);
            }
        }

        List<AgentDto> changed = recount(locked, now);
        AgentStatus logged = signal.status() == null ? agent.getStatus() : signal.status();
        String requester = requester(signal.requestedBy(), agentId);
        AgentEvent saved = events.save(new AgentEvent(agentId, requester, signal.sessionId(), signal.project(),
                signal.hookEvent(), signal.toolName(), signal.summary(), logged, now));
        publisher.publishEvent(new OfficeUpdate(changed, ActivityDto.from(saved)));
        return changed.stream().filter(a -> a.id().equals(agentId)).findFirst()
                .orElseGet(() -> AgentDto.from(agent, sessions.statesOf(agentId)));
    }

    @Transactional(readOnly = true)
    public List<ActivityDto> recent(int limit) {
        return events.findAllByOrderByCreatedAtDescIdDesc(Limit.of(limit)).stream().map(ActivityDto::from).toList();
    }

    /** Work or errors with no news for a while (for example after Claude Code crashed) go back to IDLE. */
    @Transactional
    public int releaseStale(Duration staleAfter) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(staleAfter);
        List<String> ids = sessions.agentsToRelease(cutoff);
        if (ids.isEmpty()) {
            return 0;
        }
        List<Agent> locked = agents.lockAllById(new TreeSet<>(ids));
        sessions.releaseStale(ids, cutoff, "Sin actividad reciente", now);
        return publishMaintenance(recount(locked, now));
    }

    /** Sessions closed without a SessionEnd hook (a killed terminal) are forgotten after a quiet period. */
    @Transactional
    public int purgeSessions(Duration retention) {
        Instant now = clock.instant();
        List<String> ids = sessions.lockSessionsSeenBefore(now.minus(retention));
        if (ids.isEmpty()) {
            return 0;
        }
        List<Agent> locked = agents.lockAllById(new TreeSet<>(sessions.agentsIn(ids)));
        int deleted = sessions.deleteSessions(ids);
        publishMaintenance(recount(locked, now));
        return deleted;
    }

    @Transactional
    public int purgeOlderThan(Duration retention) {
        return events.deleteOlderThan(clock.instant().minus(retention));
    }

    /** Sets each (locked) agent's visible status from its sessions and returns them as the browser sees them. */
    private List<AgentDto> recount(Collection<Agent> locked, Instant now) {
        List<AgentDto> result = new ArrayList<>();
        for (Agent agent : locked) {
            List<SessionState> states = sessions.statesOf(agent.getId());
            if (!agent.isPlanned()) {
                Optional<SessionState> lead = SessionAggregate.lead(states);
                if (lead.isPresent()) {
                    SessionState s = lead.get();
                    agent.updateStatus(s.status(), s.currentTask(), s.sessionId(), s.statusChangedAt());
                } else if (agent.getStatus() != AgentStatus.IDLE || agent.getCurrentTask() != null) {
                    agent.updateStatus(AgentStatus.IDLE, null, null, now);
                }
            }
            result.add(AgentDto.from(agent, states));
        }
        return result;
    }

    private int publishMaintenance(List<AgentDto> changed) {
        if (!changed.isEmpty()) {
            publisher.publishEvent(new OfficeUpdate(changed, null));
        }
        return changed.size();
    }

    /** Unlike the target, an unknown requester is dropped: a wrong arrow is worse than none. */
    private String requester(String routingKey, String target) {
        if (routingKey == null) {
            return null;
        }
        return aliases.findById(routingKey).map(AgentAlias::getAgentId).filter(id -> !id.equals(target)).orElse(null);
    }

    /** Unknown names fall back to the main conversation, so no event is lost. */
    private String resolve(String routingKey) {
        return aliases.findById(routingKey == null ? HookSignal.MAIN_AGENT : routingKey)
                .map(AgentAlias::getAgentId)
                .orElseGet(() -> {
                    log.debug("No agent for routing key '{}', using the main agent", routingKey);
                    return HookSignal.MAIN_AGENT;
                });
    }
}
