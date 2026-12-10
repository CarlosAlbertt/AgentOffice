package dev.agentoffice.catalog;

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

    public CatalogController(DepartmentRepository departments, AgentRepository agents) {
        this.departments = departments;
        this.agents = agents;
    }

    /** Departments in display order, each with its agents and their live status. */
    @GetMapping("/departments")
    @Transactional(readOnly = true)
    public List<DepartmentDto> departments() {
        Map<String, List<AgentDto>> byDepartment = agents.findAllByOrderByDepartmentIdAscNameAsc().stream()
                .map(AgentDto::from)
                .collect(Collectors.groupingBy(AgentDto::departmentId));
        return departments.findAllByOrderBySortOrderAsc().stream()
                .map(d -> DepartmentDto.from(d, byDepartment.getOrDefault(d.getId(), List.of())))
                .toList();
    }

    @GetMapping("/agents")
    @Transactional(readOnly = true)
    public List<AgentDto> agents() {
        return agents.findAllByOrderByDepartmentIdAscNameAsc().stream().map(AgentDto::from).toList();
    }
}
