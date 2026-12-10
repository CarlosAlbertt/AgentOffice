# ADR 002 · Mascotas mecha chibi procedurales

- **Estado:** aceptado · 2026-12-10 · en escena, sustituido por los chibis ligeros instanciados del [ADR 005](005-edificio-y-ecosistema.md); la mascota sigue como insignia del departamento en los paneles

## Contexto
Se quería una mezcla de robot y humanoide con personalidad, una mascota por departamento, que exprese estados (trabajando, esperando, error, libre) de un vistazo.

## Decisión
Personajes **generados por código** con primitivas de three.js: casco con visor-pantalla (canvas 2D como textura) donde se dibujan ojos y boca, sudadera, accesorios por departamento y una manía propia. La personalidad (energía, curiosidad, formalidad) parametriza la animación.

## Alternativas descartadas
- **Modelos GLTF hechos en Blender o con IA:** mejor acabado, pero necesitan un artista o pipeline, rigging y animaciones por estado; cada cambio de estilo es caro.
- **Avatares de terceros (Ready Player Me):** el servicio cerró el 31 de enero de 2026.

## Consecuencias
- Cero assets externos: funciona offline y no hay licencias de modelos.
- Las expresiones se añaden en 2D (barato), sin morph targets.
- El acabado tiene techo: si el producto lo necesita, se puede sustituir el builder por GLTF sin tocar el resto (la escena solo consume el `ChibiRig`).
