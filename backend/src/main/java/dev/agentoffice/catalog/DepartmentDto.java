package dev.agentoffice.catalog;

import java.util.List;

public record DepartmentDto(String id, String name, String color, String mascot, List<AgentDto> agents) {

    public static DepartmentDto from(Department department, List<AgentDto> agents) {
        return new DepartmentDto(
                department.getId(),
                department.getName(),
                department.getColor(),
                department.getMascot(),
                agents);
    }
}
