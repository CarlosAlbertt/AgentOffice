package dev.agentoffice.activity;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;

public interface AgentEventRepository extends JpaRepository<AgentEvent, Long> {

    List<AgentEvent> findAllByOrderByCreatedAtDescIdDesc(Limit limit);

    @Modifying
    @Query("delete from AgentEvent e where e.createdAt < :before")
    int deleteOlderThan(Instant before);
}
