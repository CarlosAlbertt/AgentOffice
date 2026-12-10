package dev.agentoffice.activity;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@Validated
public class ActivityController {

    private final ActivityService activity;

    public ActivityController(ActivityService activity) {
        this.activity = activity;
    }

    /** Latest activity lines, newest first. */
    @GetMapping("/activity")
    public List<ActivityDto> recent(@RequestParam(defaultValue = "50") @Min(1) @Max(200) int limit) {
        return activity.recent(limit);
    }
}
