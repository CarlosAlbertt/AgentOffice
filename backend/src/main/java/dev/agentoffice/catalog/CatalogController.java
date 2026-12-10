package dev.agentoffice.catalog;

import dev.agentoffice.session.SessionState;
import dev.agentoffice.session.SessionStore;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class CatalogController {

    private final DepartmentRepository departments;
    private final AgentRepository agents;
    private final SessionStore sessions;

    public CatalogController(DepartmentRepository departments, AgentRepository agents, SessionStore sessions) {
        this.departments = departments;
        this.agents = agents;
        this.sessions = sessions;
    }

    /** Departments in display order, each with its agents and their live status. */
    @GetMapping("/departments")
    @Transactional(readOnly = true)
    public List<DepartmentDto> departments() {
        Map<String, List<AgentDto>> byDepartment = allAgents().stream()
                .collect(Collectors.groupingBy(AgentDto::departmentId));
        return departments.findAllByOrderBySortOrderAsc().stream()
                .map(d -> DepartmentDto.from(d, byDepartment.getOrDefault(d.getId(), List.of())))
                .toList();
    }

    @GetMapping("/agents")
    @Transactional(readOnly = true)
    public List<AgentDto> agents() {
        return allAgents();
    }

    /** Two queries whatever the number of agents: the agents, then every session state at once. */
    private List<AgentDto> allAgents() {
        Map<String, List<SessionState>> states = sessions.allStatesByAgent();
        return agents.findAllByOrderByDepartmentIdAscNameAsc().stream()
                .map(a -> AgentDto.from(a, states.getOrDefault(a.getId(), List.of())))
                .toList();
    }
}
