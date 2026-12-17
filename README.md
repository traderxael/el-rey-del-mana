# El Rey del Maná — mundo abierto 3D en Three.js

## ▶ Juega online: https://traderxael.github.io/el-rey-del-mana/

Juego de rol de **mundo abierto** ejecutable íntegramente en el navegador, hecho con
[Three.js](https://threejs.org). Secuela jugable de la cinemática *El Rey del Maná*:
Han Jiho, ingeniero de Seúl, cae en el mundo de **Liria**, despierta un **Sistema** que
le impone misiones de dificultad creciente y, con su conocimiento moderno + magia,
termina **fundando un reino**.

No usa modelos, texturas ni sonidos externos: **todo es procedural** (terreno,
personajes 3D,animaciones, cielo, audio WebAudio).

## Cómo jugar

**Opción A — un solo archivo (recomendada):**
abre `dist/el-rey-del-mana.html` en cualquier navegador moderno. No necesita servidor.

**Opción B — servidor local (código fuente):**
```bash
cd web
python3 -m http.server 8123      # o: npx serve
# → http://127.0.0.1:8123/index.html
```
Calidad ajustable por query: `?q=alta` (defecto) · `?q=media` · `?q=baja`.

## Controles

| Tecla | Acción |
|---|---|
| `WASD` / flechas | Moverse |
| Ratón (clic en el mundo) | Capturar cámara |
| `Shift` | Correr (consume vigor) |
| `Espacio` | Saltar |
| `Q` | Esquiva mágica (cuesta maná) |
| `Clic izq.` | Dedo de maná (ataque a distancia) |
| `G` | Bomba de maná |
| `E` | Interactuar / recolectar / colocar |
| `1-4` | Objetos rápidos |
| `C` | Fabricar y construir |
| `I` | Inventario |
| `J` | Diario (misiones / reino / controles) |
| `M` | Mapa |
| `Esc` | Pausa / cerrar paneles |
| `0` | Silenciar |

## Características

- **Mundo abierto procedural** de 640×640 m: praderas, bosque, cordillera nevada,
  lago, playa, aldea, **islas flotantes** y un **portal** al norte.
- **Personajes 3D** riggeados por código (jugador, 8 PNJ, limos, lobos, jefe) con
  animación de andar/correr/saltar y bufanda que ondea.
- **Ciclo día/noche** con dos lunas, estrellas, farolas que se encienden solas y clima
  (lluvia).
- **Sistema de misiones** con 11 historia de dificultad creciente (fácil → mítica) +
  **misiones infinitas** tras la coronación.
- **Conocimiento moderno**: filtro de agua, acueducto, generador de maná, farolas.
- **Combate**: apuntado asistido, esquiva, ondas de choque del jefe, botín con imán.
- **Reino**: población/felicidad/defensa que crecen con tus hazañas; el castillo se
  alza al coronarte.
- **Fabricación y construcción** con fantasmas validados por el terreno.
- **Guardado automático** en `localStorage` (continuar donde lo dejaste).
- **Audio procedural** (WebAudio): efectos y ambiente. Sin archivos.
- **Calidad adaptativa**: baja resolución/sombras si el FPS cae.

## Estructura

```
web/
  index.html          shell + HUD + importmap
  build.mjs           empaqueta todo en dist/el-rey-del-mana.html
  src/
    main.js           bucle, input, cámara, oleadas, jefe, coronación, API de depuración
    world.js          terreno, cielo, agua, vegetación, aldea, castillo, portal, clima
    character.js      riges 3D procedurales (humanos, limos, lobos, jefe)
    entities.js       jugador, enemigos + IA, PNJ, proyectiles, partículas, botín
    systems.js        misiones, crafteo, construcción, reino, guardado
    ui.js             HUD, minimapa, paneles, diálogos, notificaciones del Sistema
    audio.js          sintetizador WebAudio
    noise.js          ruido/fBm determinista
  tests/smoke.mjs     prueba de humo con Playwright (juego real + capturas)
  vendor/             three.module.js + three.core.js (local, sin CDN)
```

## Pruebas

```bash
cd web
node tests/smoke.mjs        # requiere: python3 -m http.server 8123 & y Chromium de Playwright
```
Verifica arranque, movimiento, recolección, combate, cadena de misiones, crafteo,
construcción, oleada, jefe, coronación, misiones infinitas y guardado/carga.

## API de depuración

En la consola del navegador: `window.__game` → `.tp(x,z)`, `.give(item,n)`, `.xp(n)`,
`.completeQuest()`, `.gotoQuest(i)`, `.spawnBoss()`, `.startWave(n)`, `.snap()`.

---
Hecho con Three.js · sin assets externos · 2026