package dev.agentoffice.activity;

import dev.agentoffice.config.AgentOfficeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class MaintenanceJobs {

    private static final Logger log = LoggerFactory.getLogger(MaintenanceJobs.class);

    private final ActivityService activity;
    private final AgentOfficeProperties properties;

    public MaintenanceJobs(ActivityService activity, AgentOfficeProperties properties) {
        this.activity = activity;
        this.properties = properties;
    }

    @Scheduled(fixedDelayString = "PT1M", initialDelayString = "PT1M")
    public void releaseStaleAgents() {
        int released = activity.releaseStale(properties.staleAfter());
        if (released > 0) {
            log.info("Released {} agents with no recent activity", released);
        }
    }

    @Scheduled(fixedDelayString = "PT15M", initialDelayString = "PT2M")
    public void purgeQuietSessions() {
        int deleted = activity.purgeSessions(properties.sessionRetention());
        if (deleted > 0) {
            log.info("Forgot {} Claude Code sessions quiet for more than {}", deleted, properties.sessionRetention());
        }
    }

    @Scheduled(cron = "0 17 3 * * *")
    public void purgeOldActivity() {
        int deleted = activity.purgeOlderThan(properties.eventRetention());
        log.info("Purged {} activity lines older than {}", deleted, properties.eventRetention());
    }
}
