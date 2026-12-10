package dev.agentoffice.hooks;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ToolDescriberTest {

    @Test
    void commandsKeepOnlyTheProgramName() {
        String text = ToolDescriber.describe("Bash",
                Map.of("command", "/usr/bin/curl -H 'Authorization: Bearer sk-secret' https://api.example.com"));

        assertThat(text).isEqualTo("Ejecutando curl").doesNotContain("secret");
    }

    @Test
    void pathsKeepOnlyTheFileName() {
        assertThat(ToolDescriber.describe("Read", Map.of("file_path", "C:\\Users\\someone\\clients\\contract.pdf")))
                .isEqualTo("Leyendo contract.pdf");
    }

    @Test
    void urlsKeepOnlyTheHost() {
        assertThat(ToolDescriber.describe("WebFetch", Map.of("url", "https://docs.example.com/private?token=abc")))
                .isEqualTo("Leyendo docs.example.com");
    }

    @Test
    void searchesNeverShowTheQuery() {
        assertThat(ToolDescriber.describe("WebSearch", Map.of("query", "salary of a named person")))
                .isEqualTo("Buscando en la web");
    }

    @Test
    void missingInputFallsBackToGenericText() {
        assertThat(ToolDescriber.describe("Edit", null)).isEqualTo("Editando un fichero");
        assertThat(ToolDescriber.describe(null, Map.of())).isEqualTo("Trabajando");
        assertThat(ToolDescriber.describe("Agent", Map.of("subagent_type", "Explore"))).isEqualTo("Delegando en Explore");
    }

    @Test
    void longOrControlTextIsCleaned() {
        String cleaned = ToolDescriber.clean("a\nb" + "x".repeat(300));

        assertThat(cleaned).doesNotContain("\n").hasSize(ToolDescriber.MAX_LENGTH).endsWith("…");
    }
}
