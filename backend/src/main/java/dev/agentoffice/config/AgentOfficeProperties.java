package dev.agentoffice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;

/**
 * @param hookToken          shared secret that hook senders must present; blank means hooks are rejected
 * @param allowedOrigins     browser origins allowed to call the API (the Vite dev server in development)
 * @param staleAfter         work or an error with no news for this long goes back to IDLE
 * @param eventRetention     activity older than this is deleted
 * @param sessionRetention   a Claude Code session with no events for this long is forgotten
 * @param maxStreamClients   cap on simultaneous SSE connections
 */
@ConfigurationProperties(prefix = "agent-office")
public record AgentOfficeProperties(
        String hookToken,
        List<String> allowedOrigins,
        Duration staleAfter,
        Duration eventRetention,
        Duration sessionRetention,
        int maxStreamClients) {
}
