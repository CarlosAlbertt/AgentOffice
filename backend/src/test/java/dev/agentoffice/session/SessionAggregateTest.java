package dev.agentoffice.session;

import dev.agentoffice.catalog.AgentStatus;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SessionAggregateTest {

    private static SessionState state(String session, AgentStatus status, long second) {
        return new SessionState("claude", session, "proj-" + session, status, "task " + session, Instant.ofEpochSecond(second));
    }

    @Test
    void noSessionsMeansNoLead() {
        assertThat(SessionAggregate.lead(List.of())).isEmpty();
    }

    @Test
    void waitingOnAHumanBeatsEverythingElse() {
        var lead = SessionAggregate.lead(List.of(
                state("a", AgentStatus.WORKING, 30),
                state("b", AgentStatus.WAITING, 10),
                state("c", AgentStatus.ERROR, 20)));

        assertThat(lead).get().extracting(SessionState::sessionId).isEqualTo("b");
    }

    @Test
    void workBeatsRestAndTiesGoToTheMostRecent() {
        var lead = SessionAggregate.lead(List.of(
                state("old", AgentStatus.WORKING, 10),
                state("idle", AgentStatus.IDLE, 99),
                state("new", AgentStatus.WORKING, 20)));

        assertThat(lead).get().extracting(SessionState::sessionId).isEqualTo("new");
    }

    @Test
    void sortedListsMostUrgentFirst() {
        var sorted = SessionAggregate.sorted(List.of(
                state("idle", AgentStatus.IDLE, 5),
                state("err", AgentStatus.ERROR, 1),
                state("work", AgentStatus.WORKING, 3)));

        assertThat(sorted).extracting(SessionState::sessionId).containsExactly("err", "work", "idle");
    }

    @Test
    void theBrowserGetsAShortStableKeyInsteadOfTheSessionId() {
        var dto = AgentSessionDto.from(state("0f3c1d2e-aaaa-bbbb-cccc-1234567890ab", AgentStatus.IDLE, 1));

        assertThat(dto.key()).hasSize(8).matches("[0-9a-f]{8}").doesNotContain("0f3c1d2e");
        assertThat(dto.key()).isEqualTo(AgentSessionDto.shortKey("0f3c1d2e-aaaa-bbbb-cccc-1234567890ab"));
    }
}
