package dev.agentoffice.hooks;

import dev.agentoffice.catalog.AgentStatus;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ClaudeHookMapperTest {

    private final ClaudeHookMapper mapper = new ClaudeHookMapper();

    private static Map<String, Object> event(String name, Object... keyValues) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("hook_event_name", name);
        payload.put("session_id", "s-1");
        for (int i = 0; i < keyValues.length; i += 2) {
            payload.put((String) keyValues[i], keyValues[i + 1]);
        }
        return payload;
    }

    @Test
    void mainConversationToolUseMakesClaudeWork() {
        HookSignal signal = mapper.map(event("PreToolUse", "tool_name", "Edit",
                "tool_input", Map.of("file_path", "/repo/src/App.tsx"))).orElseThrow();

        assertThat(signal.routingKey()).isEqualTo("claude");
        assertThat(signal.status()).isEqualTo(AgentStatus.WORKING);
        assertThat(signal.summary()).isEqualTo("Editando App.tsx");
    }

    @Test
    void toolUseInsideSubagentIsAttributedToTheSubagent() {
        HookSignal signal = mapper.map(event("PreToolUse", "agent_id", "a-9", "agent_type", "Explore",
                "tool_name", "Grep", "tool_input", Map.of("pattern", "secret"))).orElseThrow();

        assertThat(signal.routingKey()).isEqualTo("explore");
        assertThat(signal.summary()).isEqualTo("Buscando en el código");
    }

    @Test
    void mcpToolIsAttributedToItsConnectorAndFreedAfterwards() {
        HookSignal start = mapper.map(event("PreToolUse", "tool_name", "mcp__Gmail__create_draft")).orElseThrow();
        HookSignal end = mapper.map(event("PostToolUse", "tool_name", "mcp__Gmail__create_draft")).orElseThrow();

        assertThat(start.routingKey()).isEqualTo("gmail");
        assertThat(start.summary()).isEqualTo("Gmail · create_draft");
        assertThat(end.status()).isEqualTo(AgentStatus.IDLE);
    }

    @Test
    void skillToolIsAttributedToTheSkillWithoutPluginPrefix() {
        HookSignal signal = mapper.map(event("PreToolUse", "tool_name", "Skill",
                "tool_input", Map.of("skill", "anthropic-skills:pdf"))).orElseThrow();

        assertThat(signal.routingKey()).isEqualTo("pdf");
    }

    @Test
    void successfulBuiltInToolIsIgnored() {
        assertThat(mapper.map(event("PostToolUse", "tool_name", "Read"))).isEmpty();
    }

    @Test
    void permissionRequestPutsTheActorInWaiting() {
        HookSignal signal = mapper.map(event("PermissionRequest", "tool_name", "Bash",
                "tool_input", Map.of("command", "rm -rf build"))).orElseThrow();

        assertThat(signal.status()).isEqualTo(AgentStatus.WAITING);
        assertThat(signal.summary()).isEqualTo("Pide permiso: Ejecutando rm");
    }

    @Test
    void failureMarksError() {
        HookSignal signal = mapper.map(event("PostToolUseFailure", "tool_name", "Bash")).orElseThrow();

        assertThat(signal.status()).isEqualTo(AgentStatus.ERROR);
    }

    @Test
    void notificationTypesMapToWaitingOrIdle() {
        assertThat(mapper.map(event("Notification", "notification_type", "permission_prompt")).orElseThrow().status())
                .isEqualTo(AgentStatus.WAITING);
        assertThat(mapper.map(event("Notification", "notification_type", "idle_prompt")).orElseThrow().status())
                .isEqualTo(AgentStatus.IDLE);
        assertThat(mapper.map(event("Notification", "notification_type", "auth_success"))).isEmpty();
    }

    @Test
    void subagentLifecycleUsesAgentType() {
        HookSignal start = mapper.map(event("SubagentStart", "agent_id", "a-1", "agent_type", "Plan")).orElseThrow();
        HookSignal stop = mapper.map(event("SubagentStop", "agent_id", "a-1", "agent_type", "Plan")).orElseThrow();

        assertThat(start.routingKey()).isEqualTo("plan");
        assertThat(start.status()).isEqualTo(AgentStatus.WORKING);
        assertThat(stop.status()).isEqualTo(AgentStatus.IDLE);
    }

    @Test
    void stopEndsTheTurn() {
        HookSignal signal = mapper.map(event("Stop")).orElseThrow();

        assertThat(signal.routingKey()).isEqualTo("claude");
        assertThat(signal.endsTurn()).isTrue();
    }

    @Test
    void recordsWhoAskedForTheWork() {
        assertThat(mapper.map(event("SubagentStart", "agent_id", "a-1", "agent_type", "Explore")).orElseThrow().requestedBy())
                .isEqualTo("claude");
        assertThat(mapper.map(event("PreToolUse", "tool_name", "Skill", "tool_input", Map.of("skill", "xlsx"))).orElseThrow().requestedBy())
                .isEqualTo("claude");
        assertThat(mapper.map(event("PreToolUse", "agent_id", "a-1", "agent_type", "general-purpose",
                "tool_name", "mcp__gmail__send_message")).orElseThrow().requestedBy()).isEqualTo("general-purpose");
        // A built-in tool is the agent's own work: nobody else asked
        assertThat(mapper.map(event("PreToolUse", "tool_name", "Read")).orElseThrow().requestedBy()).isNull();
        assertThat(mapper.map(event("Stop")).orElseThrow().requestedBy()).isNull();
    }

    @Test
    void sessionEndEndsTheTurnAndTheSession() {
        HookSignal signal = mapper.map(event("SessionEnd")).orElseThrow();

        assertThat(signal.endsTurn()).isTrue();
        assertThat(signal.endsSession()).isTrue();
        assertThat(mapper.map(event("Stop")).orElseThrow().endsSession()).isFalse();
    }

    @Test
    void projectKeepsOnlyTheFolderName() {
        assertThat(mapper.map(event("UserPromptSubmit", "project", "agentoffice")).orElseThrow().project())
                .isEqualTo("agentoffice");
        assertThat(mapper.map(event("UserPromptSubmit", "project", "C:\\Users\\someone\\secret\\shop-api")).orElseThrow().project())
                .isEqualTo("shop-api");
        assertThat(mapper.map(event("UserPromptSubmit", "project", "/home/someone/web/")).orElseThrow().project())
                .isEqualTo("web");
        assertThat(mapper.map(event("UserPromptSubmit", "project", "  ")).orElseThrow().project()).isNull();
        assertThat(mapper.map(event("UserPromptSubmit", "project", "x".repeat(300))).orElseThrow().project())
                .hasSize(ClaudeHookMapper.MAX_PROJECT);
        assertThat(mapper.map(event("UserPromptSubmit")).orElseThrow().project()).isNull();
    }

    @Test
    void unknownOrMalformedEventsAreIgnored() {
        assertThat(mapper.map(event("MessageDisplay"))).isEmpty();
        assertThat(mapper.map(Map.of())).isEmpty();
        assertThat(mapper.map(event("PreToolUse", "tool_input", "not-a-map"))).isPresent();
    }
}
