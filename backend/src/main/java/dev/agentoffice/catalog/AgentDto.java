package dev.agentoffice.catalog;

import java.time.Instant;

public record AgentDto(
        String id,
        String name,
        String handle,
        String departmentId,
        AgentKind kind,
        AgentStatus status,
        String currentTask,
        Instant statusChangedAt) {

    public static AgentDto from(Agent agent) {
        return new AgentDto(
                agent.getId(),
                agent.getName(),
                agent.getHandle(),
                agent.getDepartmentId(),
                agent.getKind(),
                agent.getStatus(),
                agent.getCurrentTask(),
                agent.getStatusChangedAt());
    }
}
