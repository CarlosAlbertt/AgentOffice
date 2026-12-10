package dev.agentoffice.catalog;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface AgentRepository extends JpaRepository<Agent, String> {

    List<Agent> findAllByOrderByDepartmentIdAscNameAsc();

    /**
     * Locks the agents ({@code SELECT ... FOR UPDATE}) in id order. Every writer locks in this same
     * order, so two concurrent hooks touching the same agents wait for each other instead of deadlocking.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Agent a where a.id in :ids order by a.id")
    List<Agent> lockAllById(Collection<String> ids);
}
