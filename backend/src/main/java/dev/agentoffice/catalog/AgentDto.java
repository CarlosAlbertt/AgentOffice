package dev.agentoffice.catalog;

import dev.agentoffice.session.AgentSessionDto;
import dev.agentoffice.session.SessionAggregate;
import dev.agentoffice.session.SessionState;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

/**
 * An agent as the browser sees it. {@code status} and {@code currentTask} come from the most urgent
 * of its {@code sessions}; the list lets the UI show what the agent does in each Claude Code window.
 */
public record AgentDto(
        String id,
        String name,
        String handle,
        String departmentId,
        AgentKind kind,
        AgentStatus status,
        String currentTask,
        Instant statusChangedAt,
        List<AgentSessionDto> sessions) {

    public static AgentDto from(Agent agent, Collection<SessionState> sessions) {
        return new AgentDto(
                agent.getId(),
                agent.getName(),
                agent.getHandle(),
                agent.getDepartmentId(),
                agent.getKind(),
                agent.getStatus(),
                agent.getCurrentTask(),
                agent.getStatusChangedAt(),
                SessionAggregate.sorted(sessions).stream().map(AgentSessionDto::from).toList());
    }
}
