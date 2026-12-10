package dev.agentoffice.session;

import dev.agentoffice.catalog.AgentStatus;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Picks the session an agent should be shown with. Same priority as departments in the UI:
 * waiting on a human beats an error, which beats work, which beats rest; ties go to the most recent.
 */
public final class SessionAggregate {

    private static final List<AgentStatus> PRIORITY =
            List.of(AgentStatus.WAITING, AgentStatus.ERROR, AgentStatus.WORKING, AgentStatus.IDLE);

    private static final Comparator<SessionState> ORDER = Comparator
            .comparingInt((SessionState s) -> rank(s.status()))
            .thenComparing(SessionState::statusChangedAt, Comparator.reverseOrder());

    private SessionAggregate() {
    }

    public static Optional<SessionState> lead(Collection<SessionState> states) {
        return states.stream().min(ORDER);
    }

    /** Sessions in display order: most urgent first. */
    public static List<SessionState> sorted(Collection<SessionState> states) {
        return states.stream().sorted(ORDER).toList();
    }

    private static int rank(AgentStatus status) {
        int index = PRIORITY.indexOf(status);
        return index < 0 ? PRIORITY.size() : index;
    }
}
