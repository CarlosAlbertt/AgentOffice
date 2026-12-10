package dev.agentoffice.session;

import dev.agentoffice.catalog.AgentStatus;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;

/**
 * One session of an agent as the browser sees it. The real session id never leaves the server:
 * {@code key} is a short hash, enough to tell sessions apart and to key UI lists.
 */
public record AgentSessionDto(String key, String project, AgentStatus status, String currentTask, Instant statusChangedAt) {

    public static AgentSessionDto from(SessionState state) {
        return new AgentSessionDto(shortKey(state.sessionId()), state.project(), state.status(),
                state.currentTask(), state.statusChangedAt());
    }

    static String shortKey(String sessionId) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(sessionId.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 4);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available", e);
        }
    }
}
