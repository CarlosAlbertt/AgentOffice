# ADR 006 · Estilo acogedor y decoración por departamento

- **Estado:** aceptado · 2026-12-10

## Contexto
El edificio (ADR 005) funcionaba pero se veía plano: todas las salas iguales, exterior vacío. Se pide un aspecto «muy bonito», tipo simulador de vida acogedor (diorama de juguete, colores pastel), y que **cada departamento se decore según su estilo**. Es una inspiración de género: no se copia arte, personajes ni diseño de ningún juego concreto.

Restricciones: sin descargas de assets (todo procedural, funciona offline), pocas *draw calls* (portátiles con gráfica integrada) y que los agentes sigan caminando sin atravesar muebles.

## Decisión
1. **Temas como datos** (`scene/world/themes.ts`): por departamento, alfombra, papel pintado, zócalo y moldura, madera de mesa, tapicería de silla y accesorio de los agentes. Departamentos desconocidos toman un tema por posición.
2. **Huecos de decoración en el plano** (`domain/building.ts`, `RoomLayout.decor`): cada sala reserva esquinas (fondo: piezas altas; frente: piezas bajas para no tapar las mesas). Se registran como **obstáculos** del A*, así la navegación sigue siendo correcta. Un test comprueba que no pisan mesas y que todo sigue alcanzable con la sala llena.
3. **Mobiliario por estilo** (`scene/world/decorate.ts`): Dirección (librería de nogal, globo, trofeos, cuadro), Programación (pizarra, kanban, cafetera, patito de goma), Sistemas (racks con LEDs, panel de monitorización, caja de herramientas), Finanzas (archivadores, caja fuerte, ábaco, hucha), Marketing (tablero de inspiración, caballete, pufs), Legal (librería de derecho, balanza, mazo), Ventas (mostrador con toldo, estantería de producto, paquetes), RR. HH. (tablón de fotos, carrito de té, pelota de yoga).
4. **Un segundo atlas** (`decorTexture.ts`, 2048²) dibujado en canvas: alfombras, papeles pintados y cuadros. Dos materiales lo usan (iluminado y autoiluminado para pantallas/LEDs): +2 draw calls.
5. **Jardín** (`outdoors.ts`): césped con manchas por vértice, parterre, camino de losas, farolas que brillan de noche, bancos, estanque y árboles variados. Todo en el material sin iluminación del exterior (1 draw call) y flores/hojas en icosaedros de 20 triángulos.
6. **Acabado**: tone mapping *Neutral* (colores pastel más fieles que ACES), sombreado de contacto horneado en el color de vértice (`shadeContacts`) en lugar de SSAO, mofletes y un accesorio por departamento en los agentes (una `InstancedMesh` por accesorio con **solo** sus portadores).

## Alternativas descartadas
- **Modelos GLTF / packs de assets**: más realistas, pero añaden descargas, licencias y peso; el estilo procedural es coherente con ADR 002.
- **Post-procesado (SSAO, tilt-shift, bloom)**: queda precioso, pero cuesta varias pasadas a pantalla completa; en integradas es lo primero que se nota. El sombreado de contacto horneado da el 70 % del efecto gratis.
- **MeshToonMaterial**: aspecto cel-shading más «dibujo animado» que «juguete»; no encaja.

## Consecuencias
- Draw calls: ~42 en calidad media (antes 30). Triángulos: ~235k (antes 138k).
- Rendimiento medido con render por **software** (SwiftShader, 1440×860, noche): alta 5,0 fps (antes 7,0) · media 7,0 (9,4) · baja 16,0 (22,8). En software el coste es casi todo relleno de píxeles; en GPU real no se ha medido.
- Añadir un departamento nuevo con estilo propio = una entrada en `THEMES` + una función en `FURNISH` + su alfombra/papel en el atlas.
