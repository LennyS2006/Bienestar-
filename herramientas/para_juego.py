"""Prepara los recursos del juego a partir de arte/.

  python para_juego.py            escribe en ../juego/public/recursos y ../juego/src/datos

Usa los sprites SD: en un teléfono se ven nítidos y ocupan la cuarta parte de la memoria que los HD.
"""
import json, os, shutil
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
ARTE = os.path.join(AQUI, '..', 'arte')
SALIDA = os.path.join(AQUI, '..', 'juego', 'public', 'recursos')
FICHA = os.path.join(AQUI, '..', 'juego', 'src', 'datos', 'recursos.json')
CATALOGO = json.load(open(f'{ARTE}/catalogo.json'))['piezas']
LADO = 2048      # tamaño máximo de una lámina: lo aceptan todos los teléfonos
AIRE = 3         # separación entre piezas, para que no se mezclen al reducir


def abrir(ruta):
    return Image.open(ruta).convert('RGBA')


def acomodar(imagenes, ancho_max=LADO, alto_max=LADO):
    """Reparte las imágenes en láminas, por estantes y de mayor a menor alto."""
    orden = sorted(imagenes, key=lambda q: (-q[1].height, -q[1].width, q[0]))
    laminas = [[]]
    x = y = AIRE
    estante = 0
    for nombre, im in orden:
        if x + im.width + AIRE > ancho_max:
            x, y, estante = AIRE, y + estante + AIRE, 0
        if y + im.height + AIRE > alto_max:
            laminas.append([])
            x, y, estante = AIRE, AIRE, 0
        laminas[-1].append((nombre, im, x, y))
        x += im.width + AIRE
        estante = max(estante, im.height)
    return laminas


def guardar_lamina(piezas, ruta, calidad):
    ancho = max(x + im.width for _, im, x, _ in piezas) + AIRE
    alto = max(y + im.height for _, im, _, y in piezas) + AIRE
    lienzo = Image.new('RGBA', (ancho, alto))
    for _, im, x, y in piezas:
        lienzo.paste(im, (x, y))
    lienzo.save(ruta, quality=calidad, alpha_quality=100, method=6)
    return ancho, alto


def atlas(nombre, imagenes, calidad=90):
    """Láminas WebP más un JSON en el formato multiatlas de Phaser."""
    texturas = []
    for n, piezas in enumerate(acomodar(imagenes)):
        archivo = f'{nombre}-{n}.webp'
        ancho, alto = guardar_lamina(piezas, f'{SALIDA}/{archivo}', calidad)
        cuadros = [dict(filename=i, rotated=False, trimmed=False, frame=dict(x=x, y=y, w=im.width, h=im.height),
                        sourceSize=dict(w=im.width, h=im.height), spriteSourceSize=dict(x=0, y=0, w=im.width, h=im.height))
                   for i, im, x, y in piezas]
        texturas.append(dict(image=archivo, format='RGBA8888', size=dict(w=ancho, h=alto), scale=1, frames=cuadros))
    json.dump(dict(textures=texturas), open(os.path.join(os.path.dirname(FICHA), f'{nombre}.json'), 'w'), separators=(',', ':'))
    return [(t['size']['w'], t['size']['h']) for t in texturas]


def piso():
    """Texturas del suelo: cada una se repite cada 4 casillas; las duras van de a cuatro en una sola.
    Las tres últimas son de regiones lejanas y el juego las baja recién cuando hacen falta."""
    for t in ('pasto', 'florido', 'tierra', 'arena', 'nieve', 'seco', 'sal', 'ceniza', 'lava'):
        Image.open(f'{ARTE}/suelo/{t}.png').convert('RGB').save(f'{SALIDA}/piso-{t}.webp', quality=84, method=6)
    duro = Image.new('RGB', (512, 512))
    for n, t in enumerate(('losa', 'camino', 'cultivo', 'mosaico')):
        duro.paste(Image.open(f'{ARTE}/suelo/{t}.png').convert('RGB'), (n % 2 * 256, n // 2 * 256))
    duro.save(f'{SALIDA}/piso-duro.webp', quality=88, method=6)
    Image.open(f'{ARTE}/suelo/ruido.png').convert('RGB').save(f'{SALIDA}/piso-ruido.webp', lossless=True, method=6)


def ruleta():
    """Las tres partes de la ruleta de la tienda, cada una por separado: una gira y las otras no."""
    for n in ('disco', 'marco', 'aguja'):
        abrir(f'{ARTE}/ruleta/{n}.png').save(f'{SALIDA}/ruleta-{n}.webp', quality=88, alpha_quality=95, method=6)


def muros():
    """Los tramos de muro y las puertas del duelo (los hace muros.py): un dibujo por cada forma de juntarse con los de al lado."""
    nombres = dict(empalizada='Muro de madera', muro='Muro de piedra', puerta_m='Puerta de madera', puerta_p='Puerta de piedra')
    imagenes, ficha = [], {}
    for n in sorted(f[:-4] for f in os.listdir(f'{ARTE}/muros') if f.endswith('.png')):
        im, q = abrir(f'{ARTE}/muros/{n}.png'), json.load(open(f'{ARTE}/muros/{n}.json'))
        par = Image.new('RGBA', (im.width + im.width % 2, im.height + im.height % 2))
        par.paste(im, (0, 0))
        # con el color ya multiplicado, los bordes no se aclaran al reducir
        sd = par.convert('RGBa').resize((par.width // 2, par.height // 2), Image.LANCZOS).convert('RGBA')
        imagenes.append((n, sd))
        ficha[n] = dict(nombre=next(v for k, v in nombres.items() if n.startswith(k + '_')), casillas=[1, 1], tam=[sd.width, sd.height], ancla=[round(q['ax'] / 2, 2), round(q['ay'] / 2, 2)])
    print('muros', atlas('muros', imagenes, 92))
    return ficha


def miniatura(im, ancho, alto):
    im = im.crop(im.getbbox())
    k = min(ancho / im.width, alto / im.height, 1)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)


def convertir(tarea):
    origen, destino, calidad = tarea
    abrir(origen).save(destino, quality=calidad, alpha_quality=95, method=5)


def main():
    for n in os.listdir(SALIDA) if os.path.isdir(SALIDA) else ():
        r = f'{SALIDA}/{n}'
        if n != 'sonido.mp3':      # ese lo hace sonido.py
            shutil.rmtree(r) if os.path.isdir(r) else os.remove(r)
    os.makedirs(f'{SALIDA}/anim')
    os.makedirs(f'{SALIDA}/retratos')

    hoja = lambda p: p['categoria'] in ('gente', 'resecos', 'animales') or p['id'].endswith(('_cria', '_adulto'))
    quietas = [p for p in CATALOGO if p['categoria'] not in ('terreno', 'iconos') and not hoja(p)]
    sd = lambda p: abrir(f"{ARTE}/sprites/sd/{p['sprite']['archivo']}")
    hd = lambda p: abrir(f"{ARTE}/sprites/hd/{p['sprite']['archivo']}")

    capa = lambda p, q: abrir(f"{ARTE}/vida/{p['categoria']}/{p['id']}_{q}.png")
    mundo, fuerte, duelo, luces = [], [], [], []
    for p in quietas:
        v = p.get('vida', {})
        l = {'fortaleza': fuerte, 'duelo': duelo}.get(p['categoria'], mundo)      # las fortalezas y el duelo van aparte: se bajan al entrar la primera vez
        l.append((p['id'], capa(p, 'quieto') if v.get('quieto') else sd(p)))
        l += [(f"{p['id']}~m{n}", capa(p, f'mueve{n}')) for n in range(len(v.get('mueve', [])))]
        l += [(f"{p['id']}~r{n}", capa(p, f'rueda{n}')) for n in range(len(v.get('giros', [])))]
        if 'luz' in v and l is not duelo:      # los duelos son siempre de día
            luces.append((p['id'], capa(p, 'luz')))
    print('mundo', atlas('mundo', mundo))
    print('fuerte', atlas('fuerte', fuerte))
    print('duelo', atlas('duelo', duelo))
    print('luces', atlas('luces', luces, 80))
    piso()
    ruleta()
    tramos = muros()
    print('suelo', atlas('suelo', [(p['id'], sd(p)) for p in CATALOGO if p['categoria'] == 'terreno'], 94))

    # interfaz: miniaturas e iconos en una sola lámina, para usarlos como fondo en la página
    chicas = [(p['id'], miniatura(hd(p), 104, 104)) for p in CATALOGO if p['categoria'] == 'iconos']
    chicas += [(p['id'], miniatura(hd(p), 190, 150)) for p in CATALOGO if p['categoria'] not in ('iconos', 'terreno')]
    chicas += [(p['id'], miniatura(hd(p), 150, 90)) for p in CATALOGO if p['categoria'] == 'terreno']
    laminas = acomodar(chicas, 2048, 4096)
    assert len(laminas) == 1, 'las miniaturas no caben en una lámina'
    interfaz = dict(tam=guardar_lamina(laminas[0], f'{SALIDA}/interfaz.webp', 88), piezas={i: [x, y, im.width, im.height] for i, im, x, y in laminas[0]})

    tareas = [(f"{ARTE}/animaciones/sd/{h['archivo']}", f"{SALIDA}/anim/{p['id']}_{a}.webp", 86) for p in CATALOGO for a, h in p['animaciones'].items()]
    tareas += [(f"{ARTE}/retratos/{p['retrato']}", f"{SALIDA}/retratos/{p['id']}.webp", 88) for p in CATALOGO if 'retrato' in p]
    with ProcessPoolExecutor(4) as grupo:
        list(grupo.map(convertir, tareas))

    # ficha: medidas y anclas en píxeles SD
    media = lambda v: [round(n / 2, 2) for n in v]
    ficha = {}
    for p in CATALOGO:
        if p['categoria'] == 'iconos':
            continue
        s = p['sprite']
        ficha[p['id']] = dict(nombre=p['nombre'], casillas=p['casillas'], tam=media([s['ancho'], s['alto']]), ancla=media(s['ancla']))
        v = p.get('vida')
        if v:
            m = lambda l: [round(n / 2, 1) for n in l]
            f = {}
            if 'puntos' in v:
                f['puntos'] = [[t, round(x / 2, 1), round(y / 2, 1), k] for t, x, y, k in v['puntos']]
            if 'mueve' in v:
                f['mueve'] = [m(q) for q in v['mueve']]
            if 'giros' in v:
                f['giros'] = [dict(g, lado=g['lado'] / 2, x=round(g['x'] / 2, 1), y=round(g['y'] / 2, 1)) for g in v['giros']]
            if 'luz' in v and p['categoria'] != 'duelo':
                f['luz'] = m(v['luz'])
            if f:
                ficha[p['id']]['vida'] = f
        if p['animaciones']:
            ficha[p['id']]['anim'] = {a: dict(cuadro=media(h['cuadro']), ancla=media(h['ancla']), fps=h['fps']) for a, h in p['animaciones'].items()}
    ficha.update(tramos)
    os.makedirs(os.path.dirname(FICHA), exist_ok=True)
    texto = json.dumps(dict(interfaz=interfaz, piezas=ficha), ensure_ascii=False)
    open(FICHA, 'w').write(texto.replace('"piezas": {', '"piezas": {\n').replace('}, "', '},\n"') + '\n')
    peso = sum(os.path.getsize(os.path.join(d, f)) for d, _, F in os.walk(SALIDA) for f in F)
    print(len(tareas), 'hojas y retratos;', round(peso / 2**20, 1), 'MB en total; interfaz', interfaz['tam'])


if __name__ == '__main__':
    main()
