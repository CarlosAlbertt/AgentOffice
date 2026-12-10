package dev.agentoffice.activity;

import dev.agentoffice.catalog.AgentStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/** One line of the activity log. Holds only privacy-safe summaries, never raw hook payloads. */
@Entity
@Table(name = "agent_event")
public class AgentEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "agent_id", nullable = false)
    private String agentId;

    @Column(name = "session_id")
    private String sessionId;

    @Column
    private String project;

    @Column(name = "from_agent_id")
    private String fromAgentId;

    @Column(name = "hook_event", nullable = false)
    private String hookEvent;

    @Column(name = "tool_name")
    private String toolName;

    @Column
    private String summary;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AgentStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AgentEvent() {
        // JPA
    }

    public AgentEvent(String agentId, String fromAgentId, String sessionId, String project, String hookEvent,
                      String toolName, String summary, AgentStatus status, Instant createdAt) {
        this.agentId = agentId;
        this.fromAgentId = fromAgentId;
        this.sessionId = sessionId;
        this.project = project;
        this.hookEvent = hookEvent;
        this.toolName = toolName;
        this.summary = summary;
        this.status = status;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getAgentId() {
        return agentId;
    }

    public String getSessionId() {
        return sessionId;
    }

    public String getFromAgentId() {
        return fromAgentId;
    }

    public String getProject() {
        return project;
    }

    public String getHookEvent() {
        return hookEvent;
    }

    public String getToolName() {
        return toolName;
    }

    public String getSummary() {
        return summary;
    }

    public AgentStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
