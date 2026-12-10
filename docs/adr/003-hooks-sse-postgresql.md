# ADR 003 · Hooks de Claude Code → Spring Boot → SSE

- **Estado:** aceptado · 2026-12-10

## Contexto
La oficina debe reflejar en tiempo real lo que hacen los agentes de Claude Code sin ralentizarlo ni filtrar datos sensibles.

## Decisión
1. **Hooks de Claude Code** de tipo `command` y `async`, que ejecutan `hooks/forward-event.mjs`. El script **minimiza** el evento en origen y hace un POST con un token compartido.
2. **Spring Boot** valida, sanea de nuevo, traduce el evento a un estado (`ClaudeHookMapper`) y lo persiste en **PostgreSQL**.
3. Tras el commit (`@TransactionalEventListener(AFTER_COMMIT)`) se difunde por **Server-Sent Events**.

## Alternativas descartadas
- **Hooks `http` nativos:** son síncronos; un backend lento frenaría a Claude.
- **WebSocket:** el flujo es unidireccional servidor→navegador; SSE es más simple, reconecta solo y pasa por proxies HTTP.
- **Leer los transcripts `.jsonl`:** contienen prompts y resultados completos; justo lo que no queremos mover.
- **Cola (Kafka, RabbitMQ):** sobreingeniería para un solo productor local.

## Consecuencias
- SSE con `SseEmitter` usa un hilo por conexión en espera; con el límite de 50 clientes es suficiente. Si creciera: virtual threads o WebFlux.
- Un único nodo: el hub SSE vive en memoria. Para varias instancias haría falta `LISTEN/NOTIFY` de PostgreSQL o Redis pub/sub.
- Si un hook se pierde, el job de inactividad (30 min) devuelve el agente a "libre".
