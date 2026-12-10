package dev.agentoffice.session;

import dev.agentoffice.catalog.AgentStatus;

import java.time.Instant;

/** What one agent is doing in one Claude Code session. */
public record SessionState(
        String agentId,
        String sessionId,
        String project,
        AgentStatus status,
        String currentTask,
        Instant statusChangedAt) {
}
