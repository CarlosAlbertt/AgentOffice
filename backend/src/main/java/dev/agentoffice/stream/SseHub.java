package dev.agentoffice.stream;

import dev.agentoffice.activity.OfficeUpdate;
import dev.agentoffice.catalog.AgentDto;
import dev.agentoffice.config.AgentOfficeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Keeps the open Server-Sent Events connections and pushes every committed change to them.
 * Events: {@code agent} (an AgentDto) and {@code activity} (an ActivityDto).
 */
@Component
public class SseHub {

    private static final Logger log = LoggerFactory.getLogger(SseHub.class);

    private final List<SseEmitter> clients = new CopyOnWriteArrayList<>();
    private final AgentOfficeProperties properties;

    public SseHub(AgentOfficeProperties properties) {
        this.properties = properties;
    }

    public SseEmitter subscribe() {
        if (clients.size() >= properties.maxStreamClients()) {
            throw new TooManyClientsException();
        }
        SseEmitter emitter = new SseEmitter(0L);
        emitter.onCompletion(() -> clients.remove(emitter));
        emitter.onTimeout(() -> clients.remove(emitter));
        emitter.onError(e -> clients.remove(emitter));
        clients.add(emitter);
        send(emitter, SseEmitter.event().name("ready").data("ok"));
        return emitter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onUpdate(OfficeUpdate update) {
        for (AgentDto agent : update.agents()) {
            broadcast(SseEmitter.event().name("agent").data(agent));
        }
        if (update.activity() != null) {
            broadcast(SseEmitter.event().name("activity").data(update.activity()));
        }
    }

    /** A comment every 20 s keeps proxies from closing idle connections and detects dead clients. */
    @Scheduled(fixedRate = 20_000)
    public void heartbeat() {
        broadcast(SseEmitter.event().comment("ping"));
    }

    int clientCount() {
        return clients.size();
    }

    private void broadcast(SseEmitter.SseEventBuilder event) {
        for (SseEmitter client : clients) {
            send(client, event);
        }
    }

    private void send(SseEmitter client, SseEmitter.SseEventBuilder event) {
        try {
            client.send(event);
        } catch (IOException | IllegalStateException e) {
            log.debug("Dropping SSE client: {}", e.getMessage());
            clients.remove(client);
            client.completeWithError(e);
        }
    }

    public static class TooManyClientsException extends RuntimeException {
        public TooManyClientsException() {
            super("Too many live viewers connected");
        }
    }
}
