# ADR 001 · Motor 3D: React Three Fiber

- **Estado:** aceptado · 2026-12-10

## Contexto
La primera versión 3D con Three.js "a pelo" en un HTML funcionaba pero no escalaba: estado global mezclado con el bucle de render, sin tipos, sin tests y difícil de integrar con un HUD de datos en directo.

## Decisión
React 19 + TypeScript + **React Three Fiber 9** + **drei**, con Vite. La escena es un componente React más; el estado vive en **zustand** y lo leen tanto el HUD como la escena.

Las mascotas se construyen de forma imperativa (`buildChibi`) y se animan en `useFrame` con una clase (`ChibiAnimator`): son ~80 mallas con offsets afinados a mano, que se leen mejor como builder que como JSX, y la animación no provoca renders de React.

## Alternativas descartadas
- **Unity / Godot (export web):** binarios pesados, peor integración con el HUD web y otro lenguaje que mantener.
- **Babylon.js:** muy completo, pero el ecosistema React (drei, R3F) encaja mejor con el stack.
- **Three.js sin React:** es lo que había; mezclar UI y 3D a mano es la fuente de la deuda.

## Consecuencias
- three.js pesa ~190 KB gzip: se separa en su propio chunk cacheable.
- Se depende del ritmo de versiones de R3F/drei respecto a three (r187 avisa de `THREE.Clock` deprecado dentro de R3F; es inocuo).
