package dev.agentoffice.hooks;

import java.net.URI;
import java.util.Map;

/**
 * Turns a tool call into a short, human-readable task that is safe to store and display.
 * <p>
 * Privacy rule: never keep command arguments, file contents, prompts, queries or full paths.
 * Only the program name, the file name, the host of a URL or the subagent/skill name survive.
 */
public final class ToolDescriber {

    static final int MAX_LENGTH = 120;

    private ToolDescriber() {
    }

    public static String describe(String toolName, Map<String, Object> input) {
        if (toolName == null || toolName.isBlank()) {
            return "Trabajando";
        }
        Map<String, Object> in = input == null ? Map.of() : input;
        String text = switch (toolName) {
            case "Bash", "PowerShell" -> "Ejecutando " + orDefault(program(str(in, "command")), "un comando");
            case "Read" -> "Leyendo " + orDefault(fileName(str(in, "file_path")), "un fichero");
            case "Edit", "MultiEdit" -> "Editando " + orDefault(fileName(str(in, "file_path")), "un fichero");
            case "Write" -> "Escribiendo " + orDefault(fileName(str(in, "file_path")), "un fichero");
            case "NotebookEdit" -> "Editando " + orDefault(fileName(str(in, "notebook_path")), "un notebook");
            case "Glob", "Grep" -> "Buscando en el código";
            case "WebFetch" -> "Leyendo " + orDefault(host(str(in, "url")), "una página web");
            case "WebSearch" -> "Buscando en la web";
            case "Agent", "Task" -> "Delegando en " + orDefault(str(in, "subagent_type"), "un subagente");
            case "Skill" -> "Usando la skill " + orDefault(skillName(in), "sin nombre");
            case "TodoWrite", "TaskCreate", "TaskUpdate" -> "Organizando tareas";
            default -> toolName.startsWith("mcp__") ? describeMcp(toolName) : "Usando " + toolName;
        };
        return clean(text);
    }

    /** Short tool label for failure summaries, e.g. "Bash" or "Gmail · send_message". */
    public static String shortName(String toolName) {
        if (toolName == null) {
            return "una herramienta";
        }
        return clean(toolName.startsWith("mcp__") ? describeMcp(toolName) : toolName);
    }

    static String skillName(Map<String, Object> input) {
        String skill = str(input, "skill");
        if (skill == null) {
            skill = str(input, "command");
        }
        return skill == null ? null : skill.strip().replaceFirst("^/", "");
    }

    private static String describeMcp(String toolName) {
        String[] parts = toolName.split("__", 3);
        if (parts.length < 3) {
            return "Usando un conector";
        }
        return parts[1].replace('_', ' ') + " · " + parts[2];
    }

    /** First word of a command, without its path: "git commit -m secret" becomes "git". */
    static String program(String command) {
        if (command == null || command.isBlank()) {
            return null;
        }
        String first = command.strip().split("\\s+", 2)[0];
        return fileName(first);
    }

    static String fileName(String path) {
        if (path == null || path.isBlank()) {
            return null;
        }
        String normalized = path.replace('\\', '/');
        String name = normalized.substring(normalized.lastIndexOf('/') + 1);
        return name.isBlank() ? null : name;
    }

    static String host(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        try {
            return URI.create(url.strip()).getHost();
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    static String str(Map<String, Object> map, String key) {
        Object value = map.get(key);
        return value instanceof String s && !s.isBlank() ? s : null;
    }

    private static String orDefault(String value, String fallback) {
        return value == null ? fallback : value;
    }

    /** Removes control characters and caps the length so the value fits the column and the UI. */
    static String clean(String text) {
        String safe = text.replaceAll("\\p{Cntrl}", " ").strip();
        return safe.length() <= MAX_LENGTH ? safe : safe.substring(0, MAX_LENGTH - 1) + "…";
    }
}
