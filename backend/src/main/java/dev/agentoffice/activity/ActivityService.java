package dev.agentoffice.activity;

import dev.agentoffice.catalog.Agent;
import dev.agentoffice.catalog.AgentAlias;
import dev.agentoffice.catalog.AgentAliasRepository;
import dev.agentoffice.catalog.AgentDto;
import dev.agentoffice.catalog.AgentRepository;
import dev.agentoffice.catalog.AgentStatus;
import dev.agentoffice.hooks.HookSignal;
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
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Service
public class ActivityService {

    private static final Logger log = LoggerFactory.getLogger(ActivityService.class);
    private static final Set<AgentStatus> BUSY = EnumSet.of(AgentStatus.WORKING, AgentStatus.WAITING);

    private final AgentRepository agents;
    private final AgentAliasRepository aliases;
    private final AgentEventRepository events;
    private final ApplicationEventPublisher publisher;
    private final Clock clock;

    public ActivityService(AgentRepository agents, AgentAliasRepository aliases, AgentEventRepository events,
                           ApplicationEventPublisher publisher, Clock clock) {
        this.agents = agents;
        this.aliases = aliases;
        this.events = events;
        this.publisher = publisher;
        this.clock = clock;
    }

    /** Applies one hook signal: updates the agent, logs the activity and notifies live viewers after commit. */
    @Transactional
    public AgentDto apply(HookSignal signal) {
        Instant now = clock.instant();
        Agent agent = resolve(signal.routingKey());
        List<AgentDto> changed = new ArrayList<>();

        AgentStatus logged = signal.status() == null ? agent.getStatus() : signal.status();
        if (signal.status() != null && !agent.isPlanned()) {
            agent.updateStatus(signal.status(), signal.summary(), signal.sessionId(), now);
            changed.add(AgentDto.from(agent));
        }
        if (signal.endsTurn() && signal.sessionId() != null) {
            for (Agent other : agents.findBySessionIdAndStatusIn(signal.sessionId(), BUSY)) {
                if (!other.getId().equals(agent.getId())) {
                    other.updateStatus(AgentStatus.IDLE, "Turno terminado", null, now);
                    changed.add(AgentDto.from(other));
                }
            }
        }

        AgentEvent saved = events.save(new AgentEvent(agent.getId(), signal.sessionId(), signal.hookEvent(),
                signal.toolName(), signal.summary(), logged, now));
        publisher.publishEvent(new OfficeUpdate(changed, ActivityDto.from(saved)));
        return AgentDto.from(agent);
    }

    @Transactional(readOnly = true)
    public List<ActivityDto> recent(int limit) {
        return events.findAllByOrderByCreatedAtDescIdDesc(Limit.of(limit)).stream().map(ActivityDto::from).toList();
    }

    /** Agents stuck WORKING or WAITING (for example after Claude Code crashed) go back to IDLE. */
    @Transactional
    public int releaseStale(Duration staleAfter) {
        Instant now = clock.instant();
        List<AgentDto> changed = new ArrayList<>();
        for (Agent agent : agents.findByStatusInAndStatusChangedAtBefore(BUSY, now.minus(staleAfter))) {
            agent.updateStatus(AgentStatus.IDLE, "Sin actividad reciente", null, now);
            changed.add(AgentDto.from(agent));
        }
        if (!changed.isEmpty()) {
            publisher.publishEvent(new OfficeUpdate(changed, null));
        }
        return changed.size();
    }

    @Transactional
    public int purgeOlderThan(Duration retention) {
        return events.deleteOlderThan(clock.instant().minus(retention));
    }

    /** Unknown names fall back to the main conversation, so no event is lost. */
    private Agent resolve(String routingKey) {
        String agentId = aliases.findById(routingKey == null ? HookSignal.MAIN_AGENT : routingKey)
                .map(AgentAlias::getAgentId)
                .orElseGet(() -> {
                    log.debug("No agent for routing key '{}', using the main agent", routingKey);
                    return HookSignal.MAIN_AGENT;
                });
        return agents.findById(agentId)
                .orElseThrow(() -> new IllegalStateException("Catalog is missing agent " + agentId));
    }
}
