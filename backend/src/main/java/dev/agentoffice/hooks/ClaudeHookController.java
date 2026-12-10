package dev.agentoffice.hooks;

import dev.agentoffice.activity.ActivityService;
import dev.agentoffice.catalog.AgentDto;
import dev.agentoffice.config.AgentOfficeProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

/**
 * Receives Claude Code hook events sent by {@code hooks/forward-event.mjs}.
 * Fails closed: with no token configured every request is refused.
 */
@RestController
@RequestMapping("/api/hooks")
public class ClaudeHookController {

    public static final String TOKEN_HEADER = "X-Agent-Office-Token";

    private final ClaudeHookMapper mapper;
    private final ActivityService activity;
    private final AgentOfficeProperties properties;

    public ClaudeHookController(ClaudeHookMapper mapper, ActivityService activity, AgentOfficeProperties properties) {
        this.mapper = mapper;
        this.activity = activity;
        this.properties = properties;
    }

    @PostMapping("/claude-code")
    public ResponseEntity<HookResult> receive(
            @RequestHeader(name = TOKEN_HEADER, required = false) String token,
            @RequestBody Map<String, Object> payload) {
        String expected = properties.hookToken();
        if (expected == null || expected.isBlank()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(HookResult.refused("hook token not configured"));
        }
        if (token == null || !constantTimeEquals(expected, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(HookResult.refused("invalid token"));
        }
        return mapper.map(payload)
                .map(activity::apply)
                .map(agent -> ResponseEntity.accepted().body(HookResult.accepted(agent)))
                .orElseGet(() -> ResponseEntity.accepted().body(HookResult.ignored()));
    }

    private static boolean constantTimeEquals(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    public record HookResult(String result, String agentId, String reason) {
        static HookResult accepted(AgentDto agent) {
            return new HookResult("accepted", agent.id(), null);
        }

        static HookResult ignored() {
            return new HookResult("ignored", null, null);
        }

        static HookResult refused(String reason) {
            return new HookResult("refused", null, reason);
        }
    }
}
