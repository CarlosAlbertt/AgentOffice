package dev.agentoffice.hooks;

import dev.agentoffice.catalog.AgentStatus;

/**
 * What one Claude Code hook event means for the office.
 *
 * @param routingKey lowercase name Claude Code uses for the agent (subagent type, skill or MCP server)
 * @param sessionId  Claude Code session id, used to close every agent of a turn when it ends
 * @param hookEvent  original hook event name, kept for the activity log
 * @param status     new status, or {@code null} when the event is only logged
 * @param summary    short, privacy-safe description of the activity
 * @param toolName   tool involved, if any
 * @param endsTurn   true when the main conversation's turn or session ended
 */
public record HookSignal(
        String routingKey,
        String sessionId,
        String hookEvent,
        AgentStatus status,
        String summary,
        String toolName,
        boolean endsTurn) {

    public static final String MAIN_AGENT = "claude";
}
