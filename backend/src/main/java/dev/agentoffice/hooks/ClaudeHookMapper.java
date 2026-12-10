package dev.agentoffice.hooks;

import dev.agentoffice.catalog.AgentStatus;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import static dev.agentoffice.hooks.HookSignal.MAIN_AGENT;

/**
 * Deterministic translation of Claude Code hook events into agent status changes.
 * <p>
 * Who is acting:
 * <ul>
 *   <li>inside a subagent the payload carries {@code agent_id} and {@code agent_type}: the subagent acts;</li>
 *   <li>an MCP tool ({@code mcp__server__tool}) is attributed to the connector agent of that server;</li>
 *   <li>the {@code Skill} tool is attributed to the skill's agent;</li>
 *   <li>anything else belongs to the main conversation ({@value HookSignal#MAIN_AGENT}).</li>
 * </ul>
 * When one agent puts another to work (the main conversation starts a subagent, an agent calls a
 * skill or a connector) the signal records who asked: the office shows it as a visit between desks.
 * <p>
 * Events that say nothing useful for the office (for example a successful built-in tool) return empty.
 */
@Component
public class ClaudeHookMapper {

    static final int MAX_PROJECT = 80;

    public Optional<HookSignal> map(Map<String, Object> payload) {
        String event = ToolDescriber.str(payload, "hook_event_name");
        if (event == null) {
            return Optional.empty();
        }
        String session = ToolDescriber.str(payload, "session_id");
        String project = project(payload);
        String actor = actor(payload);
        String tool = ToolDescriber.str(payload, "tool_name");
        Map<String, Object> input = toolInput(payload);

        return Optional.ofNullable(switch (event) {
            case "SessionStart" -> signal(project, MAIN_AGENT, session, event, AgentStatus.IDLE, "Sesión iniciada", null, false);
            case "UserPromptSubmit" -> signal(project, actor, session, event, AgentStatus.WORKING, "Pensando en tu petición", null, false);
            case "PreToolUse" -> signal(project, toolActor(tool, input, actor), session, event, AgentStatus.WORKING,
                    ToolDescriber.describe(tool, input), tool, false).requestedBy(actor);
            case "PostToolUse" -> isMcp(tool)
                    ? signal(project, toolActor(tool, input, actor), session, event, AgentStatus.IDLE,
                    "Terminado: " + ToolDescriber.shortName(tool), tool, false)
                    : null;
            case "PostToolUseFailure" -> signal(project, toolActor(tool, input, actor), session, event, AgentStatus.ERROR,
                    "Falló " + ToolDescriber.shortName(tool), tool, false);
            case "PermissionRequest" -> signal(project, toolActor(tool, input, actor), session, event, AgentStatus.WAITING,
                    "Pide permiso: " + ToolDescriber.describe(tool, input), tool, false);
            case "Notification" -> notification(payload, project, session, event);
            case "SubagentStart" -> signal(project, actor, session, event, AgentStatus.WORKING, "Subagente en marcha", null, false)
                    .requestedBy(MAIN_AGENT);
            case "SubagentStop" -> signal(project, actor, session, event, AgentStatus.IDLE, "Subagente terminado", null, false);
            case "Stop" -> signal(project, MAIN_AGENT, session, event, AgentStatus.IDLE, "Turno terminado", null, true);
            case "StopFailure" -> signal(project, MAIN_AGENT, session, event, AgentStatus.ERROR, "Error de la API", null, true);
            case "SessionEnd" -> new HookSignal(MAIN_AGENT, session, project, event, AgentStatus.IDLE, "Sesión cerrada", null, true, true, null);
            default -> null;
        });
    }

    private HookSignal notification(Map<String, Object> payload, String project, String session, String event) {
        String type = ToolDescriber.str(payload, "notification_type");
        if ("permission_prompt".equals(type)) {
            return signal(project, MAIN_AGENT, session, event, AgentStatus.WAITING, "Necesita tu aprobación", null, false);
        }
        if ("idle_prompt".equals(type)) {
            return signal(project, MAIN_AGENT, session, event, AgentStatus.IDLE, "Esperando tu mensaje", null, false);
        }
        return null;
    }

    /**
     * The project folder name the forwarder sends. Only the last path segment is kept, so a sender
     * that passes a full path still never gets it stored.
     */
    static String project(Map<String, Object> payload) {
        String raw = ToolDescriber.str(payload, "project");
        String name = raw == null ? null : ToolDescriber.fileName(raw.strip().replaceAll("[/\\\\]+$", ""));
        if (name == null) {
            return null;
        }
        String safe = ToolDescriber.clean(name);
        safe = safe.length() <= MAX_PROJECT ? safe : safe.substring(0, MAX_PROJECT - 1) + "…";
        return safe.isBlank() ? null : safe;
    }

    /** The subagent type when the hook fired inside a subagent, otherwise the main conversation. */
    static String actor(Map<String, Object> payload) {
        String agentType = ToolDescriber.str(payload, "agent_type");
        return agentType == null ? MAIN_AGENT : normalize(agentType);
    }

    static String toolActor(String tool, Map<String, Object> input, String actor) {
        if (isMcp(tool)) {
            String[] parts = tool.split("__", 3);
            return parts.length >= 2 ? normalize(parts[1]) : actor;
        }
        if ("Skill".equals(tool)) {
            String skill = ToolDescriber.skillName(input);
            return skill == null ? actor : normalize(skill);
        }
        return actor;
    }

    private static boolean isMcp(String tool) {
        return tool != null && tool.startsWith("mcp__");
    }

    /** Lowercase and drop a plugin prefix: "anthropic-skills:pdf" becomes "pdf". */
    static String normalize(String name) {
        String trimmed = name.strip().toLowerCase(Locale.ROOT);
        int colon = trimmed.lastIndexOf(':');
        return colon >= 0 ? trimmed.substring(colon + 1) : trimmed;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> toolInput(Map<String, Object> payload) {
        Object value = payload.get("tool_input");
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    private static HookSignal signal(String project, String key, String session, String event, AgentStatus status,
                                     String summary, String tool, boolean endsTurn) {
        return new HookSignal(key, session, project, event, status, ToolDescriber.clean(summary), tool, endsTurn, false, null);
    }
}
