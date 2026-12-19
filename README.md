# El Rey del Maná — mundo abierto 3D en Three.js

## ▶ Juega online: https://traderxael.github.io/el-rey-del-mana/

RPG de **mundo abierto** 3D estilo anime/cel-shaded ejecutable íntegramente en el navegador con
[Three.js](https://threejs.org). Secuela jugable de la cinemática *El Rey del Maná*:
Han Jiho, ingeniero de Seúl, llega a **Liria**, despierta un **Sistema** con misiones cada vez
más difíciles y, combinando ingeniería moderna y magia, funda un reino.

**100 % procedural**: sin modelos, texturas ni sonidos externos.

## Referencias de diseño e inspiración

- **Zelda: Breath of the Wild** — regla del triángulo en el terreno (colinas y picos que enmarcan
  vistas hacia hitos), *planeador*, torres/santuarios de teletransporte y caminos que conectan regiones.
- **Genshin Impact** — estilo anime cel-shaded (`MeshToonMaterial` + rampa `NearestFilter` + contorno
  *inverted-hull*), contraste entre biomas vibrantes, bosque *sakura* con pétalos, cofres y viaje rápido.
- **Three.js / Ghibli shaders** — agua estilizada GLSL con gradiente de profundidad, ruido turbulento y
  espuma de costa; hierba 3D animada por viento (`InstancedMesh` + shader); nubes pintadas en el domo.

## Novedades de la versión de mundo abierto

- **Mapa ampliado (800×800 m) con 6 biomas y red de caminos**:
  1. **Aldea de Liria**: casas entramadas con chimeneas y jardineras, plaza empedrada, fuente, fogata,
     puesto de mercado, fragua de herrería, glorieta de sanación y estandartes reales.
  2. **Campos del Molino**: praderas doradas de trigo y gran **molino de viento** con aspas giratorias.
  3. **Lago Espejo**: agua GLSL con profundidad y espuma orgánica, embarcadero de madera, bote y nenúfares.
  4. **Bosque Sakura**: cerezos rosados, pétalos flotantes y el colosal **Árbol del Maná**.
  5. **Ruinas del Sol**: anfiteatro de piedra antigua, arcos rotos, braseros solares y Caballeros.
  6. **Cordillera del Abismo**: cumbres nevadas, **Puente Real**, **Círculo de Cristales**, **Golems de Piedra** y el **Portal Abisal**.
- **Personajes 3D articulados estilo anime**: riges con hombros/codos/caderas/rodillas, rostros procedurales,
  cabello en capas, armas/props de oficio, contornos *inverted-hull*, sombra de contacto y capa/bufanda ondeante.
  - **12 PNJ únicos** (incl. Herrero Kael, Arquitecta Lena, Guardia Mei y Erudita Sol).
  - **Enemigos por bioma**: limos, lobos, **Caballeros de las Ruinas**, **Golems de Piedra** y jefe **La Sombra del Abismo**.
  - **Fauna**: ciervos de Liria y bandadas de aves.
- **Exploración y movilidad**: **Corcel de Maná (`V`)**, **Planeador de ingeniería (`Espacio` en el aire)**,
  **6 Santuarios de viaje rápido** (clicables en el mapa `M`), **8 cofres del tesoro**,
  descubrimiento de regiones (+XP) y **3 misiones secundarias**.
- **Forja de Kael**: mejora **Báculo de Maná** (`ATQ`) y **Armadura Real** (`DEF` / vida máx) con oro y materiales.
- **Mapa topográfico (`M`) y minimapa con brújula (`N/E/S/O`)**, relieve sombreado, curvas de nivel y caminos.

## Controles

| Tecla | Acción |
|---|---|
| `WASD` / flechas | Moverse |
| Ratón (clic o arrastre con clic der.) | Cámara |
| `Shift` | Correr |
| `Espacio` | Saltar / **en el aire: Planeador** |
| `V` | Invocar / guardar **Corcel de Maná** |
| `Q` | Esquiva mágica |
| `Clic izq.` | Pulso de maná |
| `G` | Bomba de maná |
| `E` | Interactuar / recolectar / santuarios / cofres / colocar |
| `1-4` | Objetos rápidos |
| `C` | Fabricar y construir |
| `I` | Inventario |
| `J` | Diario (misiones, secundarias, reino y exploración) |
| `M` | Mapa mundial y **viaje rápido** |
| `Esc` / `0` | Pausa / Silenciar |

## Cómo jugar localmente

- **Un solo archivo**: abre `dist/el-rey-del-mana.html` en tu navegador (726 KB, sin servidor ni CDN).
- **Código fuente**: `python3 -m http.server 8123` y abre `http://127.0.0.1:8123/index.html` (`?q=alta|media|baja`).

## Pruebas

`tests/logic.test.mjs` valida (46 checks): historia completa (11 misiones), coronación, misiones infinitas,
misiones secundarias, santuarios y cofres sobre tierra firme, red de caminos, biomas, mejoras y migración de guardado v2→v3.
