package dev.agentoffice.hooks;

import dev.agentoffice.activity.ActivityService;
import dev.agentoffice.catalog.AgentDto;
import dev.agentoffice.catalog.AgentKind;
import dev.agentoffice.catalog.AgentStatus;
import dev.agentoffice.config.AgentOfficeProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ClaudeHookControllerTest {

    private static final Map<String, Object> PAYLOAD = Map.of("hook_event_name", "Stop", "session_id", "s-1");

    private ActivityService activity;

    @BeforeEach
    void setUp() {
        activity = mock(ActivityService.class);
        when(activity.apply(any())).thenReturn(new AgentDto("claude", "Claude", "claude", "orq",
                AgentKind.SUBAGENT, AgentStatus.IDLE, "Turno terminado", Instant.EPOCH, List.of()));
    }

    private ClaudeHookController controller(String token) {
        var properties = new AgentOfficeProperties(token, List.of(), Duration.ofMinutes(30), Duration.ofDays(7),
                Duration.ofHours(12), 10);
        return new ClaudeHookController(new ClaudeHookMapper(), activity, properties);
    }

    @Test
    void refusesEverythingWhenNoTokenIsConfigured() {
        ResponseEntity<?> response = controller("").receive("anything", PAYLOAD);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        verify(activity, never()).apply(any());
    }

    @Test
    void refusesAWrongOrMissingToken() {
        assertThat(controller("s3cret").receive("wrong", PAYLOAD).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(controller("s3cret").receive(null, PAYLOAD).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        verify(activity, never()).apply(any());
    }

    @Test
    void acceptsAValidEvent() {
        ResponseEntity<ClaudeHookController.HookResult> response = controller("s3cret").receive("s3cret", PAYLOAD);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        assertThat(response.getBody().agentId()).isEqualTo("claude");
    }

    @Test
    void acknowledgesEventsItDoesNotUse() {
        ResponseEntity<ClaudeHookController.HookResult> response =
                controller("s3cret").receive("s3cret", Map.of("hook_event_name", "MessageDisplay"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        assertThat(response.getBody().result()).isEqualTo("ignored");
        verify(activity, never()).apply(any());
    }
}
