package dev.agentoffice.activity;

import dev.agentoffice.TestcontainersConfiguration;
import dev.agentoffice.catalog.AgentRepository;
import dev.agentoffice.catalog.AgentStatus;
import dev.agentoffice.hooks.HookSignal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

/** Runs against a real PostgreSQL in Docker; skipped automatically where Docker is not available. */
@Testcontainers(disabledWithoutDocker = true)
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "agent-office.hook-token=test-token")
class ActivityFlowIntegrationTest {

    @Autowired
    ActivityService activity;

    @Autowired
    AgentRepository agents;

    @Test
    void subagentWorksThenTheTurnEndsAndEveryoneGoesIdle() {
        activity.apply(new HookSignal("explore", "s-it", "SubagentStart", AgentStatus.WORKING, "Subagente en marcha", null, false));
        assertThat(agents.findById("explore").orElseThrow().getStatus()).isEqualTo(AgentStatus.WORKING);

        activity.apply(new HookSignal("claude", "s-it", "Stop", AgentStatus.IDLE, "Turno terminado", null, true));

        assertThat(agents.findById("explore").orElseThrow().getStatus()).isEqualTo(AgentStatus.IDLE);
        assertThat(activity.recent(5)).extracting(ActivityDto::hookEvent).startsWith("Stop", "SubagentStart");
    }

    @Test
    void unknownNamesFallBackToTheMainAgentAndPlannedAgentsNeverChange() {
        assertThat(activity.apply(new HookSignal("no-such-agent", "s-x", "PreToolUse", AgentStatus.WORKING, "x", null, false)).id())
                .isEqualTo("claude");
        assertThat(agents.findById("sentinel").orElseThrow().getStatus()).isEqualTo(AgentStatus.OFFLINE);
    }
}
