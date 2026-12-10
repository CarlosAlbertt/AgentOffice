package dev.agentoffice.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface AgentRepository extends JpaRepository<Agent, String> {

    List<Agent> findAllByOrderByDepartmentIdAscNameAsc();

    List<Agent> findBySessionIdAndStatusIn(String sessionId, Collection<AgentStatus> statuses);

    List<Agent> findByStatusInAndStatusChangedAtBefore(Collection<AgentStatus> statuses, Instant before);
}
