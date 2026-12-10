package dev.agentoffice.session;

import dev.agentoffice.catalog.AgentStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Sessions and per-session agent states, in plain SQL: upserts must be atomic because Claude Code
 * fires async hooks concurrently, which {@code INSERT ... ON CONFLICT} gives us and JPA does not.
 * <p>
 * Lock order, shared by every writer so they wait instead of deadlocking: the session row (taken by
 * {@link #touch} or {@link #lockSessionsSeenBefore}), then the agent rows in id order, then states.
 */
@Repository
public class SessionStore {

    /** Unfinished work: ends with the turn. */
    static final List<String> BUSY = List.of("WORKING", "WAITING");

    /** Everything but IDLE: ends after a quiet period (an error stays visible until then). */
    static final List<String> CLEARABLE = List.of("WORKING", "WAITING", "ERROR");

    private static final String SELECT_STATES = """
            select s.agent_id, s.session_id, c.project, s.status, s.current_task, s.status_changed_at
            from agent_session_state s
            join claude_session c on c.id = s.session_id
            """;

    private static final RowMapper<SessionState> STATE = (rs, row) -> new SessionState(
            rs.getString("agent_id"),
            rs.getString("session_id"),
            rs.getString("project"),
            AgentStatus.valueOf(rs.getString("status")),
            rs.getString("current_task"),
            rs.getObject("status_changed_at", OffsetDateTime.class).toInstant());

    private final JdbcClient jdbc;

    public SessionStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Creates the session on first sight, refreshes it afterwards; a later project name wins. */
    public void touch(String sessionId, String project, Instant now) {
        jdbc.sql("""
                        insert into claude_session (id, project, started_at, last_seen_at)
                        values (:id, :project, :now, :now)
                        on conflict (id) do update
                        set last_seen_at = excluded.last_seen_at,
                            project = coalesce(excluded.project, claude_session.project)
                        """)
                .param("id", sessionId)
                .param("project", project)
                .param("now", at(now))
                .update();
    }

    public void upsertState(String agentId, String sessionId, AgentStatus status, String task, Instant now) {
        jdbc.sql("""
                        insert into agent_session_state (agent_id, session_id, status, current_task, status_changed_at)
                        values (:agent, :session, :status, :task, :now)
                        on conflict (agent_id, session_id) do update
                        set status = excluded.status,
                            current_task = excluded.current_task,
                            status_changed_at = excluded.status_changed_at
                        """)
                .param("agent", agentId)
                .param("session", sessionId)
                .param("status", status.name())
                .param("task", task)
                .param("now", at(now))
                .update();
    }

    /** Agents still working or waiting in the session. */
    public List<String> agentsBusyIn(String sessionId) {
        return jdbc.sql("select agent_id from agent_session_state where session_id = :session and status in (:busy)")
                .param("session", sessionId)
                .param("busy", BUSY)
                .query(String.class)
                .list();
    }

    public List<String> agentsIn(Collection<String> sessionIds) {
        if (sessionIds.isEmpty()) {
            return List.of();
        }
        return jdbc.sql("select distinct agent_id from agent_session_state where session_id in (:sessions)")
                .param("sessions", sessionIds)
                .query(String.class)
                .list();
    }

    /** The turn is over: work still open for the given (locked) agents in this session goes idle. */
    public void finishTurn(String sessionId, Collection<String> agentIds, String task, Instant now) {
        if (agentIds.isEmpty()) {
            return;
        }
        jdbc.sql("""
                        update agent_session_state
                        set status = 'IDLE', current_task = :task, status_changed_at = :now
                        where session_id = :session and agent_id in (:agents) and status in (:busy)
                        """)
                .param("task", task)
                .param("now", at(now))
                .param("session", sessionId)
                .param("agents", agentIds)
                .param("busy", BUSY)
                .update();
    }

    /** Deletes the sessions and, by cascade, every agent state in them. */
    public int deleteSessions(Collection<String> sessionIds) {
        if (sessionIds.isEmpty()) {
            return 0;
        }
        return jdbc.sql("delete from claude_session where id in (:sessions)").param("sessions", sessionIds).update();
    }

    /**
     * Agents that need a recount: an unfinished state older than the cutoff, or a visible status
     * no session backs any more (e.g. an event that raced with the end of its session).
     */
    public List<String> agentsToRelease(Instant cutoff) {
        return jdbc.sql("""
                        select agent_id from agent_session_state
                        where status in (:clearable) and status_changed_at < :cutoff
                        union
                        select a.id from agent a
                        where a.kind <> 'PLANNED' and a.status in (:clearable)
                          and not exists (select 1 from agent_session_state s where s.agent_id = a.id and s.status = a.status)
                        """)
                .param("clearable", CLEARABLE)
                .param("cutoff", at(cutoff))
                .query(String.class)
                .list();
    }

    public void releaseStale(Collection<String> agentIds, Instant cutoff, String task, Instant now) {
        if (agentIds.isEmpty()) {
            return;
        }
        jdbc.sql("""
                        update agent_session_state
                        set status = 'IDLE', current_task = :task, status_changed_at = :now
                        where agent_id in (:agents) and status in (:clearable) and status_changed_at < :cutoff
                        """)
                .param("task", task)
                .param("now", at(now))
                .param("agents", agentIds)
                .param("clearable", CLEARABLE)
                .param("cutoff", at(cutoff))
                .update();
    }

    /**
     * Sessions quiet since before the cutoff, locked ({@code FOR UPDATE}) in id order like a hook
     * locks its own session, so a purge and a late hook of the same session wait for each other.
     */
    public List<String> lockSessionsSeenBefore(Instant cutoff) {
        return jdbc.sql("select id from claude_session where last_seen_at < :cutoff order by id for update")
                .param("cutoff", at(cutoff))
                .query(String.class)
                .list();
    }

    public List<SessionState> statesOf(String agentId) {
        return jdbc.sql(SELECT_STATES + " where s.agent_id = :agent").param("agent", agentId).query(STATE).list();
    }

    public Map<String, List<SessionState>> allStatesByAgent() {
        return jdbc.sql(SELECT_STATES).query(STATE).list().stream()
                .collect(Collectors.groupingBy(SessionState::agentId));
    }

    /** pgjdbc binds OffsetDateTime to timestamptz; Instant is not supported directly. */
    private static OffsetDateTime at(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
