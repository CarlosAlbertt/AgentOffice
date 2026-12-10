package dev.agentoffice.activity;

import dev.agentoffice.TestcontainersConfiguration;
import dev.agentoffice.catalog.AgentDto;
import dev.agentoffice.catalog.AgentRepository;
import dev.agentoffice.catalog.AgentStatus;
import dev.agentoffice.hooks.HookSignal;
import dev.agentoffice.session.AgentSessionDto;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Duration;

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

    private static HookSignal signal(String key, String session, String event, AgentStatus status, boolean endsTurn) {
        return new HookSignal(key, session, "proj-" + session, event, status, event + " " + session, null, endsTurn, false, null);
    }

    private static HookSignal sessionEnd(String session) {
        return new HookSignal("claude", session, null, "SessionEnd", AgentStatus.IDLE, "Sesión cerrada", null, true, true, null);
    }

    private AgentStatus statusOf(String agentId) {
        return agents.findById(agentId).orElseThrow().getStatus();
    }

    @Test
    void subagentWorksThenTheTurnEndsAndEveryoneGoesIdle() {
        activity.apply(signal("explore", "s-it", "SubagentStart", AgentStatus.WORKING, false));
        assertThat(statusOf("explore")).isEqualTo(AgentStatus.WORKING);

        activity.apply(signal("claude", "s-it", "Stop", AgentStatus.IDLE, true));

        assertThat(statusOf("explore")).isEqualTo(AgentStatus.IDLE);
        assertThat(activity.recent(5)).extracting(ActivityDto::hookEvent).startsWith("Stop", "SubagentStart");
        assertThat(activity.recent(1).getFirst().project()).isEqualTo("proj-s-it");
        activity.apply(sessionEnd("s-it"));
    }

    @Test
    void twoSessionsNoLongerOverwriteEachOther() {
        activity.apply(signal("plan", "s-a", "SubagentStart", AgentStatus.WORKING, false));
        AgentDto both = activity.apply(signal("plan", "s-b", "PermissionRequest", AgentStatus.WAITING, false));

        assertThat(both.status()).isEqualTo(AgentStatus.WAITING);
        assertThat(both.sessions()).extracting(AgentSessionDto::project).containsExactly("proj-s-b", "proj-s-a");

        // The turn of session B ends: B's wait is over, A keeps working.
        activity.apply(signal("claude", "s-b", "Stop", AgentStatus.IDLE, true));
        assertThat(statusOf("plan")).isEqualTo(AgentStatus.WORKING);

        // Session A closes: only B's (now idle) state is left.
        AgentDto afterEnd = activity.apply(sessionEnd("s-a"));
        assertThat(afterEnd.id()).isEqualTo("claude");
        assertThat(statusOf("plan")).isEqualTo(AgentStatus.IDLE);

        activity.apply(sessionEnd("s-b"));
        assertThat(agents.findById("plan").orElseThrow().getCurrentTask()).isNull();
    }

    @Test
    void staleWorkIsReleasedAndQuietSessionsAreForgotten() {
        activity.apply(signal("explore", "s-stale", "SubagentStart", AgentStatus.WORKING, false));

        assertThat(activity.releaseStale(Duration.ofHours(1))).isZero();
        assertThat(activity.releaseStale(Duration.ofSeconds(-1))).isPositive();
        assertThat(statusOf("explore")).isEqualTo(AgentStatus.IDLE);

        assertThat(activity.purgeSessions(Duration.ofSeconds(-1))).isPositive();
        assertThat(activity.apply(signal("explore", "s-new", "SubagentStop", AgentStatus.IDLE, false)).sessions())
                .hasSize(1);
        activity.apply(sessionEnd("s-new"));
    }

    @Test
    void recordsWhoAskedAndPutsAgentsInBusinessDepartments() {
        activity.apply(signal("xlsx", "s-req", "PreToolUse", AgentStatus.WORKING, false).requestedBy("general-purpose"));
        activity.apply(signal("pdf", "s-req", "PreToolUse", AgentStatus.WORKING, false).requestedBy("no-such-agent"));

        assertThat(activity.recent(2)).extracting(ActivityDto::fromAgentId).containsExactly(null, "general-purpose");
        assertThat(agents.findById("xlsx").orElseThrow().getDepartmentId()).isEqualTo("fin");
        assertThat(agents.findById("general-purpose").orElseThrow().getDepartmentId()).isEqualTo("dev");
        activity.apply(sessionEnd("s-req"));
    }

    @Test
    void unknownNamesFallBackToTheMainAgentAndPlannedAgentsNeverChange() {
        assertThat(activity.apply(signal("no-such-agent", "s-x", "PreToolUse", AgentStatus.WORKING, false)).id())
                .isEqualTo("claude");
        assertThat(statusOf("sentinel")).isEqualTo(AgentStatus.OFFLINE);
        activity.apply(sessionEnd("s-x"));
    }
}
