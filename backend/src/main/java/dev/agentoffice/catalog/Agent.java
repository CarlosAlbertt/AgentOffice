package dev.agentoffice.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "agent")
public class Agent {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String handle;

    @Column(name = "department_id", nullable = false)
    private String departmentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AgentKind kind;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AgentStatus status;

    @Column(name = "current_task")
    private String currentTask;

    @Column(name = "session_id")
    private String sessionId;

    @Column(name = "status_changed_at", nullable = false)
    private Instant statusChangedAt;

    protected Agent() {
        // JPA
    }

    /** Planned agents do not exist yet, so live events never change them. */
    public boolean isPlanned() {
        return kind == AgentKind.PLANNED;
    }

    public void updateStatus(AgentStatus newStatus, String task, String session, Instant at) {
        this.status = newStatus;
        this.currentTask = task;
        if (session != null) {
            this.sessionId = session;
        }
        this.statusChangedAt = at;
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getHandle() {
        return handle;
    }

    public String getDepartmentId() {
        return departmentId;
    }

    public AgentKind getKind() {
        return kind;
    }

    public AgentStatus getStatus() {
        return status;
    }

    public String getCurrentTask() {
        return currentTask;
    }

    public String getSessionId() {
        return sessionId;
    }

    public Instant getStatusChangedAt() {
        return statusChangedAt;
    }
}
