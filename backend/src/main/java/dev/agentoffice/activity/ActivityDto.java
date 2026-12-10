package dev.agentoffice.activity;

import dev.agentoffice.catalog.AgentStatus;

import java.time.Instant;

public record ActivityDto(
        Long id,
        String agentId,
        /** The agent that asked for this work, when another agent did. */
        String fromAgentId,
        String project,
        String hookEvent,
        String toolName,
        String summary,
        AgentStatus status,
        Instant createdAt) {

    public static ActivityDto from(AgentEvent event) {
        return new ActivityDto(
                event.getId(),
                event.getAgentId(),
                event.getFromAgentId(),
                event.getProject(),
                event.getHookEvent(),
                event.getToolName(),
                event.getSummary(),
                event.getStatus(),
                event.getCreatedAt());
    }
}
