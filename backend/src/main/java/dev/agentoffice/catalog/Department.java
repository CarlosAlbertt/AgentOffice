package dev.agentoffice.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "department")
public class Department {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String color;

    @Column(nullable = false)
    private String mascot;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    protected Department() {
        // JPA
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getColor() {
        return color;
    }

    public String getMascot() {
        return mascot;
    }

    public int getSortOrder() {
        return sortOrder;
    }
}
