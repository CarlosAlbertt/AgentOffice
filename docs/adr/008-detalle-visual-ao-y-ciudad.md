# ADR 008 · Más detalle visual: oclusión ambiental, ciudad en 3D y pasillos vestidos

- **Estado:** aceptado · 2026-12-17

## Contexto
Tras la optimización de ADR 007, la torre va a **125 fps** en el portátil de referencia, en la vista «Torre» y en calidad automática. Con ese margen se pide más detalle visual en todo: el fondo, el edificio y las oficinas.

Cuatro cosas restaban realismo:
- el conjunto se veía plano, porque no había sombra de contacto entre muebles, suelo y paredes;
- el fondo era un recorte 2D de ciudad sobre un cielo liso;
- la calle estaba quieta;
- el pasillo de cada planta era una franja vacía.

## Decisión
1. **Oclusión ambiental (GTAO), solo en calidad alta** (`scene/AmbientOcclusion.tsx`). Es la técnica *ground-truth ambient occlusion*, y viene incluida en `three/examples`, así que no añade dependencias.
   - La escena se dibuja **una vez** en un render target con MSAA y textura de profundidad.
   - GTAO reconstruye las normales a partir de esa profundidad. No hace falta un segundo pase de geometría.
   - La AO y su filtro de ruido (*denoise*) se calculan a **media resolución**.
   - `OutputPass` aplica el *tone mapping* y la conversión a sRGB.
   - Activación por nivel: en «alta», siempre; en «auto», con factor ≥ 0,9, igual que las sombras; en «media» y «baja», nunca.
2. **Cielo vivo** (shader del cielo en `OfficeWorld.tsx`):
   - nubes procedurales (fbm) que se desplazan y se tiñen según la hora (blancas, melocotón al atardecer, pizarra de noche);
   - dos sierras en el horizonte con perspectiva atmosférica.
3. **Barrio en 3D** (`scene/world/city.ts`):
   - calle trasera y dos filas de manzanas de pisos de estilo madrileño: balcones de forja, comercios con toldo, cornisas, depósitos de agua, máquinas de aire y antenas;
   - algunas oficinas de vidrio;
   - las manzanas detrás de la torre son bajas para no tapar la azotea, y crecen hacia los lados;
   - el color se funde con la neblina según la distancia;
   - las ventanas usan un material propio (`windows`): de día reflejan el cielo y de noche una parte se ilumina en cálido.
4. **Calle con vida** (`outdoors.ts`):
   - 4 coches circulan por dos carriles, con conducción por la derecha. Cada coche es un *joint* de `bakeStatic`, así que se mueve como un grupo con 1-2 draw calls;
   - semáforos, parada de autobús, papeleras, bocas de riego, alcantarillas, líneas de borde y farolas en la otra acera;
   - con `prefers-reduced-motion`, el tráfico no se mueve.
5. **Pasillos y fachada** (`corridor.ts`):
   - alfombra de pasillo con un color por planta, que se interrumpe en las puertas;
   - señal de salida y extintor en cada extremo;
   - en las plantas altas, una **jardinera continua** junto a la barandilla: arbustos, gramíneas, flores y algún olivo. Desde la calle, cada planta muestra una banda verde.
   - La jardinera es un **obstáculo del A\*** (`FRONT_PLANTER` en `domain/building.ts`). Un test comprueba que los agentes no la pisan y que el borde de PB sigue siendo transitable.
6. **Oficinas:** cada sala tiene un split de aire acondicionado sobre la ventana, y cada puesto una papelera y una regleta bajo la mesa.

## Alternativas descartadas
- **`@react-three/postprocessing` + N8AO:** la calidad es parecida, pero son dos dependencias nuevas para algo que three ya trae.
- **SSAO clásico:** es más ruidoso y necesita un pase de normales (la geometría dos veces).
- **Sombras de contacto falsas (decals bajo cada mueble):** funcionan en todas las calidades, pero obligan a mantener una mancha por mueble y no oscurecen esquinas ni huecos. Ya existe un sombreado barato por vértice (`shadeContacts`) para «media» y «baja».
- **Ciudad con texturas de fachada:** pesa más en memoria y no reacciona a la hora. Las cajas con color por vértice se fusionan en 1-2 draw calls.
- **Lámparas colgantes en el pasillo:** se probaron, pero tapaban la vista cercana de las salas. Se quitaron.

## Consecuencias
- Medido en SwiftShader (render por CPU, 1440×860, mediodía, vista «Torre»):

  | Calidad | Antes (fps) | Después (fps) | Triángulos |
  |---|---|---|---|
  | media | 7,0 | 6,0 | 353 k → 426 k (+21 %) |
  | alta | 4,6 | 2,8 | — |

  En CPU, todo pase a pantalla completa es caro. En una GPU real, una AO a media resolución suele costar del orden de 1 ms. **Falta medirlo en el portátil.**
- Con AO, el color pasa por `OutputPass`. Los materiales con `toneMapped: false` (bombillas, brillos) también reciben *tone mapping* en alta. Se comparó de noche entre alta y media y no hay diferencias visibles salvo la propia AO.
- Si «alta» baja de 60 fps en algún equipo, hay dos palancas: bajar las muestras de GTAO (10 → 6) o volver al modo «auto», que apaga la AO al bajar los fps.

## Riesgos
- Con `PerformanceMonitor`, en el modo auto la AO puede encenderse y apagarse cerca del umbral, igual que las sombras. No se ha observado, pero conviene vigilarlo en el portátil.
