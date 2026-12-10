package dev.agentoffice.activity;

import dev.agentoffice.catalog.AgentDto;

import java.util.List;

/**
 * Published after a change is committed, so subscribers only ever see persisted state.
 *
 * @param agents   agents whose status changed
 * @param activity the new activity line, or {@code null} for maintenance changes
 */
public record OfficeUpdate(List<AgentDto> agents, ActivityDto activity) {
}
