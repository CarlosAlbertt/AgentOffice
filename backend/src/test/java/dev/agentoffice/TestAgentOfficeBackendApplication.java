package dev.agentoffice;

import org.springframework.boot.SpringApplication;

public class TestAgentOfficeBackendApplication {

	public static void main(String[] args) {
		SpringApplication.from(AgentOfficeBackendApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
