# ADR 007 · Torre de oficinas por plantas, con ascensores y vista de corte

- **Estado:** aceptado · 2026-12-11

## Contexto
El edificio de ADR 005/006 era una sola planta con forma de «casa de muñecas». Se pide un **edificio empresarial**: más grande, varias plantas si hace falta, y más trabajo en los modelos (estructura, mobiliario, decoración).

Hay que mantener tres cosas: los agentes caminan sin atravesar paredes (A*), se ve lo que pasa dentro de cada sala y funciona en portátiles con gráfica integrada.

## Decisión
1. **Torre por crujías** (`domain/building.ts`). Cada planta mide 34,8 × 8,4 m y tiene 4 crujías de 7,2 m más un núcleo central de 6 m con dos ascensores. Las plantas se apilan cada 4 m.
   - **PB:** vestíbulo con recepción (crujías 0+1), cafetería y el primer departamento.
   - **P1…Pn:** 3 departamentos y 1 zona común (ocio, descanso, sala de juntas o gimnasio), que alterna de lado para que las plantas no sean iguales.
   - **Azotea:** siempre en la última planta. Tiene tarima con tumbonas y sombrillas, mesas bajo guirnaldas de luces, huerto, pérgola y césped.
   - Los departamentos se ordenan por planta (Ventas abajo, Dirección arriba), y los huecos libres se rellenan con salas de reuniones, juntas, gimnasio o descanso.
2. **Navegación multiplanta** (`domain/nav.ts`). Hay una `NavGrid` (A*) por planta, y `BuildingNav.route` encadena tramos:
   1. ir a la puerta de ascensor que más conviene;
   2. un *waypoint* en la misma puerta de la planta destino (el viaje);
   3. seguir hasta el destino.

   En `simulation.ts` el agente espera 0,9 s mirando a la puerta, viaja dentro de la cabina (oculto) a 2,6 m/s y sale. Un 60 % de los descansos se toman en la propia planta, para que los ascensores no estén siempre llenos.
3. **Vista de corte** (*cut-away*). Cada planta es un `Group`. Al elegir una planta, o al entrar en un departamento, se ocultan las plantas superiores (estructura, luces, agentes y etiquetas), y la cámara mira desde arriba. En la vista «Torre» se ve el edificio entero de frente, con todas las plantas abiertas por delante.
4. **Estructura más trabajada** (`scene/world/structure.ts`):
   - forjados con canto y falso techo;
   - fachada trasera con ventanas, carpintería y estores;
   - mamparas de oficina (zócalo de yeso + vidrio + montantes) con puertas de vidrio abiertas;
   - núcleo con puertas de ascensor, botoneras y placa de planta;
   - escaparate y puerta giratoria en PB;
   - barandillas de vidrio y casetón con el logo iluminado.
5. **Mobiliario nuevo** (`furniture.ts`, `amenities.ts`): silla de oficina de 5 radios, puesto de trabajo con cajonera, portátil y flexo, sofás, butacas, sillas de bistró, lámparas, árboles de interior, cinta de correr, esterillas, mesa de juntas para 8, etc. Cada zona común tiene sus **puntos de uso** con postura propia (correr, estirarse, tumbarse, hablar…), y sus muebles son obstáculos en el A*.
6. **Interfaz**:
   - selector de plantas abajo («Torre · Azotea · P3 … PB») y teclas ↑ ↓;
   - cada departamento muestra su planta en la lista;
   - en la vista de una planta solo llevan etiqueta los agentes de esa planta.
7. **Rendimiento**: `bakeStatic` fusiona la geometría estática **por planta y material**. Así ocultar una planta es poner `visible = false` en un grupo, y las *draw calls* crecen con las plantas, no con los muebles.

## Alternativas descartadas
- **Planta única más grande**: más sencillo, pero no parece un edificio empresarial y con 13 departamentos la planta quedaría de ~90 m (cámara lejísimos).
- **Una escena por planta** (cargar o descargar al cambiar): menos geometría en memoria, pero se pierde la vista de torre y los agentes que viajan entre plantas.
- **Escaleras en vez de ascensores**: rampas o escalones complican el A* (alturas) y ocupan media crujía por planta.
- **Ocultar plantas superiores con *clipping planes***: funciona por píxel y deja ver cortes limpios, pero cuesta más en GPU que ocultar grupos enteros y complica las sombras.

## Consecuencias
- Con los 8 departamentos de la demo quedan PB + 3 plantas + azotea. Con 13 departamentos crece hacia arriba sola (tests).
- Rendimiento medido con render por **software** (SwiftShader, 1440×860, noche, torre completa):
  - media: 5,4 fps (antes 7,0), 90 *draw calls* (antes 42), 354k triángulos (antes 235k);
  - baja: 11,8 fps;
  - alta: 4,0 fps.

  La CPU se mantiene en ~2,5 ms por frame, así que el coste es relleno de píxeles del render por software. En GPU real no se ha medido.
- La vista de una planta dibuja menos (las plantas superiores se ocultan).
- **Optimización posterior (coste por píxel)**:
  - el entorno de estudio pasa de *cubemap* a *light probe* (9 coeficientes, sin lecturas de textura por píxel);
  - el vidrio pasa a sin iluminación y una sola cara;
  - las luces puntuales de las lámparas se apagan de día, en las plantas ocultas y en la vista de torre (solo se ven de cerca).

  Medido en SwiftShader, torre, media: 5,1 → 7,3 fps (+43 %), igual de día y de noche; alta: 4,0 → 5,0 fps (+25 %). Sin cambio visual apreciable en capturas A/B.
  - Contrapartida: encender o apagar luces cambia el número de luces del shader y three.js recompila los materiales una vez (un tirón breve al anochecer o al cambiar de vista).
- Añadir un tipo de zona común = una entrada en `AmenityKind`, su `furnishAmenity` (obstáculos y puntos de uso) y su función de dibujo en `amenities.ts`, con **las mismas medidas** en ambos sitios.

## Riesgos conocidos
- Las medidas de los muebles están duplicadas entre dominio (obstáculos) y escena (modelos). Si se desalinean, un agente puede atravesar un mueble. Mitigación: comentarios cruzados; mejora pendiente, generar ambos desde una sola tabla.
- En móvil vertical, la vista de planta queda pequeña porque se encuadra por el ancho.
