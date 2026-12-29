# A FONDO

Un juego de autos en la autopista, de noche y con lluvia, hecho dos veces: en JavaScript y en [Blood](https://blood-lang.org) compilado a WebAssembly.
Con `B` cambiás de lenguaje mientras manejás y con `C` comparás los dos en tu máquina.

A night motorway racer built twice: in JavaScript and in Blood, compiled to WebAssembly.
`B` swaps the language while you drive and `C` benchmarks both on your machine.

## Jugar / Play

**https://a-fondo-three.vercel.app** (necesita WebGL2 / needs WebGL2)

`1` a `4` elegir auto, flechas o WASD, `Shift` nitro, un toque de `Espacio` mientras doblás para derrapar, `P` pausa. También anda con joystick y en pantallas táctiles.

## Compilar / Build

Necesita Blood 0.0.25, Clang, `wasm-ld`, Node y Python 3. `wasm-opt` es opcional (achica el módulo).

```sh
OPT=z tools/build.sh                     # blood/afondo.wasm
python3 tools/page.py                    # arma web/index.html
node tools/same.js blood/afondo.wasm     # corre la misma carrera en los dos lenguajes y compara cada número
node tools/bot.js                        # un bot maneja 12 carreras para probar el equilibrio
```

| Archivo | Qué hace |
|---|---|
| `js/core.js`, `blood/src/core.blood`, `render.blood` | Las reglas, la física, el tráfico y la escena, una vez en cada lenguaje |
| `js/mesh.js`, `blood/src/mesh.blood` | Los modelos del tráfico, los edificios y los carteles |
| `web/gfx.js` | Los gráficos en WebGL2, compartidos por las dos versiones |
| `web/page.src.html`, `web/signs.js` | Menús, controles, sonido y carteles |
| `tools/car.mjs` | Prepara el modelo del auto deportivo |

## Créditos / Credits

La física del giro sigue el modelo de Marco Monster y [carphysics2d](https://github.com/spacejack/carphysics2d) (MIT), y la ayuda de dirección se inspira en [Godot Easy Vehicle Physics](https://github.com/DAShoe1/Godot-Easy-Vehicle-Physics) (MIT).

El auto deportivo es una versión modificada de [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), de Eric Chadwick y Darmstadt Graphics Group GmbH, con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se simplificó la malla, se quitaron los logos y se cambiaron pintura, forma y alerones.

The sports car is a modified version of Car Concept by Eric Chadwick and Darmstadt Graphics Group GmbH, licensed under CC BY 4.0: simplified mesh, logos removed, new paint, shape and aero parts.
