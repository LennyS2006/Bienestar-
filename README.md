# Barro y Brasa

Un juego original de aldeas y dragones para Android, y el paquete de arte con el que está hecho.

**El juego está en [`juego/`](juego).** Ahí se explica cómo instalarlo, conectarlo a Firebase y publicarlo. Lo que sigue es la guía del arte.

![Aldea de ejemplo hecha con las piezas del paquete](arte/aldea.jpg)

El género es libre: construir por casillas, juntar recursos, entrenar tropas y criar dragones. Los gráficos, nombres y personajes de otros juegos no lo son, así que aquí no hay ninguno. Este paquete tiene su propio mundo: una aldea de alfareros con casas que parecen vasijas, dragones que nacen cocidos en un horno y unos enemigos de barro agrietado llamados Resecos.

## Qué hay en `arte/`

| Carpeta | Contenido |
| --- | --- |
| `sprites/hd` y `sprites/sd` | Cada pieza en PNG con fondo transparente y sombra |
| `animaciones/hd` y `animaciones/sd` | Hojas para caminar, volar y atacar |
| `retratos` | Personajes y dragones en grande, para menús y tiendas |
| `atlas` | Todos los sprites SD, salvo el terreno, en hojas de 2048 px con su JSON |
| `suelo` | Texturas de suelo que se repiten sin que se note la unión |
| `vida` | Capas de lo que gira, se mueve o se enciende de noche: aspas, banderas, ventanas |
| `modelos` | Los mismos diseños en 3D (GLB), con sus animaciones |
| `marca` | Los dibujos del ícono y de la pantalla de carga |
| `muros` | Tramos y puertas de muro, de madera y de piedra, con su JSON |
| `ruleta` | La ruleta de la tienda, en tres capas que giran por separado |
| `catalogo.json` | Nombre, tamaño, ancla, casillas y archivos de cada pieza |

Hay diez categorías: edificios, dragones, gente, resecos, fortaleza, animales, naturaleza, decoración, terreno e iconos. Los edificios terminados en `_2` y `_3` son el mismo edificio mejorado.

## Cómo usarlo

**Casillas.** Una casilla es un rombo de 256 × 128 px en HD y de 128 × 64 px en SD. Para pasar de casilla a pantalla en HD:

```
pantallaX = (x + y) * 128
pantallaY = (x - y) * 64      // hacia abajo
```

Dibuja primero las piezas con menor `x - y`. En las que ocupan varias casillas, usa el centro de su huella.

**Ancla.** `ancla` es el píxel del sprite, contado desde arriba a la izquierda, que va en el centro de la huella. En `catalogo.json` está en píxeles HD; en SD vale la mitad.

**Hojas de animación.** Tienen 6 columnas (cuadros) y 4 filas (hacia dónde mira la figura):

| Fila | Mira hacia | Avanza en |
| --- | --- | --- |
| 1, `SO` | abajo a la izquierda | y − 1 |
| 2, `SE` | abajo a la derecha | x + 1 |
| 3, `NE` | arriba a la derecha | y + 1 |
| 4, `NO` | arriba a la izquierda | x − 1 |

El primer cuadro de `camina` sirve de pose quieta. En `ataca`, el golpe cae en el cuadro 4: ahí el ollero y el cucharón ya soltaron su olla, y tu juego dibuja el proyectil (`i_olla`, `i_flecha`, `i_fuego`). La velocidad de cada hoja está en `fps`.

**En tu motor**

- **Unity:** cuadrícula isométrica con celda de 1 × 0,5 y 256 píxeles por unidad (128 en SD). El pivote es `(anclaX / ancho, 1 − anclaY / alto)`.
- **Godot:** TileSet isométrico de 256 × 128. Con el sprite sin centrar, desplázalo `(−anclaX, −anclaY)`.
- **Phaser y PixiJS:** carga los atlas como JSON; el ancla ya viene incluida.

**SD o HD.** Para teléfonos conviene SD: ocupa la cuarta parte de la memoria, y dos hojas HD de vuelo (las del Papalote y la Carámbara adultos) pasan de 4096 px, un tamaño que no todos aceptan. Deja HD para tabletas y acercamientos.

**Color de bando.** En los modelos 3D, cambia el material `equipo` para distinguir aliados y rivales.

**Modelos 3D.** Usan colores lisos, sin texturas. Los más grandes pasan de 40 000 triángulos: si haces el juego en 3D para teléfonos, redúcelos antes.

## Cambiar o ampliar el arte

Todo se modela con código en `herramientas/`. Con Python 3.13:

```
pip install bpy==5.3.1 pillow numpy scipy imagequant pyoxipng
cd herramientas
python producir.py fijo salida casa hornalla_adulto     # sprites, retratos y modelos
python producir.py anim salida hornalla_adulto:vuelo    # una hoja de animación
python producir.py fijo salida todo                     # lista todas las piezas
python suelo.py salida                                  # texturas de suelo
python empacar.py salida ../arte                        # arma la carpeta arte/
python verificar.py                                     # revisa el paquete
```

Los colores están al principio de `taller.py`.

## Antes de publicar

- El ícono y la pantalla de carga salen de dos dibujos que aportó el dueño del juego (`arte/marca`), hechos a partir de los personajes de este paquete. Todo lo demás sale del código de esta carpeta. No se copiaron ni calcaron archivos de otros juegos y no hay recursos de terceros.
- Busca el nombre definitivo en el registro de marcas de tu país y en las tiendas de aplicaciones.
- Los textos, la música, el logo y las pantallas del juego también tienen que ser tuyos.
- Lo que creas con Blender es tuyo. Los scripts que usan su API, si los publicas, deben llevar una licencia compatible con la GPL ([explicación de Blender](https://www.blender.org/support/faq/)).
- Esto no reemplaza una revisión legal.
