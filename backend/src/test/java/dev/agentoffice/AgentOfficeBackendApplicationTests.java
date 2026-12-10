package dev.agentoffice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Full context with Flyway migrations against PostgreSQL; skipped where Docker is not available. */
@Testcontainers(disabledWithoutDocker = true)
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class AgentOfficeBackendApplicationTests {

	@Test
	void contextLoads() {
	}

}
