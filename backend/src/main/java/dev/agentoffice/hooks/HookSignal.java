package dev.agentoffice.hooks;

import dev.agentoffice.catalog.AgentStatus;

/**
 * What one Claude Code hook event means for the office.
 *
 * @param routingKey lowercase name Claude Code uses for the agent (subagent type, skill or MCP server)
 * @param sessionId  Claude Code session id: each session keeps its own status per agent
 * @param project    name of the project folder the session runs in (never a full path), if known
 * @param hookEvent  original hook event name, kept for the activity log
 * @param status     new status, or {@code null} when the event is only logged
 * @param summary    short, privacy-safe description of the activity
 * @param toolName   tool involved, if any
 * @param endsTurn   true when the main conversation's turn ended: unfinished work of the session is over
 * @param endsSession true when the Claude Code session closed: its per-agent states are dropped
 * @param requestedBy routing key of the agent that asked for this work (the main conversation that
 *                    starts a subagent, the agent that calls a skill or connector), or {@code null}
 */
public record HookSignal(
        String routingKey,
        String sessionId,
        String project,
        String hookEvent,
        AgentStatus status,
        String summary,
        String toolName,
        boolean endsTurn,
        boolean endsSession,
        String requestedBy) {

    public static final String MAIN_AGENT = "claude";

    /** The same signal, noting who asked for it (ignored when it is the agent itself). */
    public HookSignal requestedBy(String requester) {
        String by = requester == null || requester.equals(routingKey) ? null : requester;
        return new HookSignal(routingKey, sessionId, project, hookEvent, status, summary, toolName, endsTurn, endsSession, by);
    }
}
