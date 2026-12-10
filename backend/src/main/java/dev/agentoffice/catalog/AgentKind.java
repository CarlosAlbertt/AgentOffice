package dev.agentoffice.catalog;

/** Where an agent comes from: a Claude Code subagent, a skill, an MCP connector, or a planned agent not built yet. */
public enum AgentKind {
    SUBAGENT,
    SKILL,
    MCP,
    PLANNED
}
