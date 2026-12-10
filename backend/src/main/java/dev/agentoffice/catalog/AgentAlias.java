package dev.agentoffice.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A name Claude Code uses for an agent: subagent type, skill name or MCP server name. */
@Entity
@Table(name = "agent_alias")
public class AgentAlias {

    @Id
    private String alias;

    @Column(name = "agent_id", nullable = false)
    private String agentId;

    protected AgentAlias() {
        // JPA
    }

    public String getAlias() {
        return alias;
    }

    public String getAgentId() {
        return agentId;
    }
}
