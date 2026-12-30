"""Sonidos y timbres del juego, hechos con cuentas: no hay ninguna grabación ni muestra ajena.

  python sonido.py PROYECTO [CARPETA_WAV]

Escribe PROYECTO/public/recursos/sonido.mp3 (todos los sonidos, uno detrás de otro) y
PROYECTO/src/datos/sonidos.json (dónde empieza y cuánto dura cada uno). La música no va grabada:
el juego la toca con estos timbres siguiendo la partitura de src/datos/musica.ts.
"""
import json, os, subprocess, sys
import numpy as np
from scipy import signal

SR = 48000
azar = np.random.default_rng(7)
seg = lambda s: int(round(s*SR))
eje = lambda s: np.arange(seg(s))/SR
hz = lambda m: 440*2**((m-69)/12)
db = lambda d: 10**(d/20)
ruido = lambda s: azar.standard_normal(seg(s))

# ------------------------------------------------------------ herramientas
def filtro(x, tipo, f, orden=2):
    return signal.sosfilt(signal.butter(orden, np.asarray(f)/(SR/2), tipo, output='sos'), x)

def resuena(x, f, q, g=1.0):
    b, a = signal.iirpeak(f/(SR/2), q); return signal.lfilter(b, a, x)*g

def onda(f):
    """Seno que sigue una frecuencia que cambia."""
    return np.sin(2*np.pi*np.cumsum(f)/SR)

def modos(s, F, A, T):
    """Golpe a un cuerpo: suma de modos que se apagan, cada uno a su paso (T = segundos hasta −60 dB)."""
    t = eje(s); return sum(a*np.sin(2*np.pi*f*t+.3*i)*np.exp(-6.9*t/T_) for i, (f, a, T_) in enumerate(zip(F, A, T)) if f < SR*.45)

def sube(n, s): e = np.ones(n); k = min(n, seg(s)); e[:k] = .5-.5*np.cos(np.pi*np.arange(k)/k); return e
def baja(n, s): return sube(n, s)[::-1]
def forma(x, a=.002, r=.02): return x*sube(len(x), a)*baja(len(x), r)
def apaga(n, T): return np.exp(-6.9*np.arange(n)/SR/T)
def satura(x, k): return np.tanh(x*k)/np.tanh(k)

def junta(s, *partes):
    """Mezcla partes (inicio en segundos, sonido, volumen)."""
    y = np.zeros(seg(s))
    for t, x, g in partes:
        i = seg(t); m = min(len(x), len(y)-i)
        if m > 0: y[i:i+m] += x[:m]*g
    return y

def cuarto(x, T=.45, g=.16, cola=.35):
    """Un patio chico: primeros rebotes y una cola corta."""
    n = seg(T); r = np.random.default_rng(3); ir = r.standard_normal(n)*np.exp(-6.9*np.arange(n)/n); ir = filtro(filtro(ir, 'low', 4200), 'high', 260); ir[:seg(.008)] = 0
    for t, a in ((.011, .9), (.019, -.7), (.031, .55), (.043, -.4)): ir[seg(t)] += a*6
    ir /= np.sqrt((ir**2).sum()); y = np.concatenate([x, np.zeros(seg(cola))]); return y+signal.fftconvolve(y, ir)[:len(y)]*g

def grano(n, s, f=(500, 4000), T=(.01, .05), caida=1.5):
    """Pedacitos que caen: golpes breves al azar, cada vez más escasos."""
    y = np.zeros(seg(s))
    for _ in range(n):
        t = s*.92*azar.random()**caida; F = np.exp(azar.uniform(*np.log(f))); d = azar.uniform(*T); c = modos(d*1.4, [F, F*1.71, F*2.63], [1, .6, .3], [d, d*.7, d*.5]); i = seg(t); m = min(len(c), len(y)-i); y[i:i+m] += c[:m]*azar.uniform(.25, 1)*(1-t/s*.6)
    return y

def soplido(s, f0, f1, q=1.2, pico=.4):
    """Aire que pasa: ruido por un filtro que se mueve."""
    n = seg(s); x = ruido(s); f = np.geomspace(f0, f1, 24); y = np.zeros(n); w = n/len(f)
    for i, c in enumerate(f):
        v = np.clip(1-np.abs(np.arange(n)-(i+.5)*w)/w, 0, 1); y += filtro(x, 'band', (c/(1+.5/q), min(c*(1+.5/q), 20000)), 1)*v
    t = np.linspace(0, 1, n); e = np.where(t < pico, (t/pico)**1.6, ((1-t)/(1-pico))**1.8); return y*e

# ------------------------------------------------------------ instrumentos de barro
def ocarina(m, s=2.3):
    f, t = hz(m), eje(s); vib = np.clip((t-.32)/.5, 0, 1)*np.sin(2*np.pi*5.1*t)*.0062
    F = f*(1-.028*np.exp(-t/.022)+vib); fase = 2*np.pi*np.cumsum(F)/SR
    y = sum(a*np.sin(n*fase+n) for n, a in ((1, 1), (2, .17), (3, .115), (4, .035), (5, .022)))
    x = ruido(s); aire = filtro(x, 'band', (f*.8, f*1.28))*.15+filtro(x, 'band', (2400, 6500))*.034; golpe = filtro(ruido(s), 'band', (f*1.4, f*3.4))*np.exp(-t/.018)*.16
    e = 1-np.exp(-t/.026); return forma((y*e*(1+.05*np.sin(2*np.pi*4.6*t+1)*np.clip((t-.3)/.5, 0, 1))+aire*e+golpe), .003, .08)

def marimba(m, s=1.15):
    f = hz(m); T = .95*(330/f)**.45; t = eje(s)
    y = modos(s, [f, f*3.93, f*9.2, f*15.4], [1, .34, .17, .06], [T, T*.30, T*.14, .04])
    tubo = np.sin(2*np.pi*f*t+.6)*(1-np.exp(-t/.010))*np.exp(-6.9*t/(T*1.15))*.45; palo = filtro(ruido(s), 'low', 2600)*np.exp(-t/.0022)*.55
    return forma(y+tubo+palo, .0008, .05)

def cuerda(m, s=1.7):
    f, t = hz(m), eje(s); y = np.zeros(len(t)); T1 = 2.0*(220/f)**.35
    for n in range(1, 26):
        g = f*n*np.sqrt(1+.00012*n*n)
        if g > 11000: break
        y += np.sin(np.pi*n*.17)/n**.92*np.sin(2*np.pi*g*t+.2*n)*np.exp(-6.9*t/(T1/(1+.10*n**1.35)))
    una = filtro(ruido(s), 'band', (1400, 6200))*np.exp(-t/.0035)*.30; y = y*(1-np.exp(-t/.0012))+una
    return forma(y+resuena(y, 410, 2.2, .35)+resuena(y, 950, 3, .22), .0006, .10)

def tinaja(m, s=1.1):
    """Soplar la boca de una tinaja: el bajo de la aldea. Lleva armónicos para oírse en un parlante chico."""
    f, t = hz(m), eje(s); F = f*(1-.05*np.exp(-t/.03)); fase = 2*np.pi*np.cumsum(F)/SR; e = (1-np.exp(-t/.030))*np.exp(-t/.52)
    y = sum(a*np.sin(n*fase+.7*n) for n, a in ((1, 1), (2, .55), (3, .34), (4, .15), (5, .08), (6, .04)))
    x = ruido(s); return forma(satura(y*e*.55, 1.5)+filtro(x, 'band', (f*1.6, f*4.5))*e*.13+filtro(x, 'band', (1800, 4200))*e*.012, .004, .12)

def cuerno(m, s=1.6):
    f, t = hz(m), eje(s); y = np.zeros(len(t)); abre = (1-np.exp(-t/.07))*(.62+.38*np.exp(-t/.5))
    for d, v in ((0, 1), (.0024, .28)):      # la segunda voz engorda sin llegar a apagar la primera
        fase = 2*np.pi*np.cumsum(f*(1+d-.035*np.exp(-t/.030)+.004*np.sin(2*np.pi*5.4*t)*np.clip((t-.4)/.5, 0, 1)))/SR
        for n in range(1, 15):
            if f*n < 9000: y += v*np.sin(n*fase+.4*n*(1+d*90))*np.exp(-n/(1.1+4.4*abre))
    return forma(resuena(y, 760, 1.6, .5)+y*.7, .014, .12)*(1-np.exp(-t/.030))

def campanita(m, s=1.5):
    f = hz(m); return forma(modos(s, [f, f*2.32, f*4.25, f*6.63], [1, .42, .20, .08], [1.15, .55, .24, .10]), .0006, .2)

def udu(tipo):
    if tipo == 'hondo': t = eje(.55); f = 118+58*np.exp(-t/.05)-22*np.exp(-t/.012); return forma(satura(onda(f)*np.exp(-t/.13), 1.9)+modos(.55, [402, 655], [.30, .10], [.10, .06]), .001, .05)
    if tipo == 'tapa': return forma(modos(.22, [418, 690, 1130, 1720], [1, .55, .32, .15], [.13, .09, .05, .03])+filtro(ruido(.22), 'band', (900, 4000))*apaga(seg(.22), .022)*.5, .0006, .03)
    return forma(modos(.10, [980, 1620, 2700], [1, .6, .35], [.045, .03, .02])+filtro(ruido(.10), 'high', 2500)*apaga(seg(.10), .010)*.4, .0005, .02)

def semillas(fuerte):
    t = eje(.16); e = np.exp(-((t-.022)/.011)**2)*.55+np.where(t > .034, np.exp(-(t-.034)/(.030 if fuerte else .018)), 0); return forma(filtro(filtro(ruido(.16), 'high', 4200), 'low', 11500)*e, .002, .03)

def tambor(tipo):
    if tipo == 'grande': t = eje(.75); f = 84+92*np.exp(-t/.030); return forma(satura(onda(f)*np.exp(-t/.13)*1.2, 2.2)*.62+modos(.75, [168, 262, 377, 512, 742], [.6, .5, .36, .24, .14], [.34, .24, .17, .12, .08])+filtro(ruido(.75), 'low', 2600)*np.exp(-t/.012)*.95, .0008, .08)
    if tipo == 'medio': t = eje(.42); f = 176+70*np.exp(-t/.018); return forma(satura(onda(f)*np.exp(-t/.075), 1.6)+modos(.42, [318, 498, 690], [.4, .25, .15], [.16, .11, .08])+filtro(ruido(.42), 'band', (600, 3600))*np.exp(-t/.007)*.7, .0006, .04)
    return forma(modos(.16, [610, 1040, 1580, 2450], [1, .7, .45, .25], [.07, .05, .035, .025])+filtro(ruido(.16), 'band', (1500, 7000))*apaga(seg(.16), .030)*.7, .0005, .02)

# timbre -> notas MIDI que se graban; el juego afina las de en medio
TIMBRES = {
    'ocarina': (ocarina, range(66, 91, 3)), 'marimba': (marimba, range(57, 91, 4)), 'cuerda': (cuerda, range(45, 82, 4)),
    'tinaja': (tinaja, range(38, 59, 4)), 'cuerno': (cuerno, range(52, 80, 4)), 'campanita': (campanita, (86, 91, 96)),
}
GOLPES = {'udu_hondo': lambda: udu('hondo'), 'udu_tapa': lambda: udu('tapa'), 'udu_dedo': lambda: udu('dedo'), 'semilla': lambda: semillas(False), 'semilla_f': lambda: semillas(True), 'tambor_g': lambda: tambor('grande'), 'tambor_m': lambda: tambor('medio'), 'tambor_a': lambda: tambor('aro')}

# ------------------------------------------------------------ efectos
def frase(notas, fn, paso, s, g=1.0):
    """Varias notas de un instrumento: (tiempo en pasos, nota, volumen)."""
    return junta(s, *[(t*paso, fn(m), v*g) for t, m, v in notas])

def moneda(k=1.0): return modos(.55, np.array([2310, 3480, 5270, 7120])*k, [.8, 1, .55, .3], [.42, .36, .20, .12])
def terron(f=170, s=.32): t = eje(s); return satura(onda(f*(.55+.45*np.exp(-t/.035)))*np.exp(-t/.060), 1.7)+filtro(ruido(s), 'low', 1300)*np.exp(-t/.014)*.55
def quiebre(s=.22, f=1500): return modos(s, np.array([1, 1.47, 2.19, 3.05, 4.4])*f, [1, .8, .7, .5, .3], [.07, .06, .045, .035, .02])+filtro(ruido(s), 'band', (f*.8, min(f*5, 14000)))*apaga(seg(s), .05)*.7
def chispas(s, n, f=(1500, 7000)): return grano(n, s, f, (.003, .010), 1.1)
def bramido(s, f, aspero=.5):
    """Voz de dragón: un cuerno ronco con mucho aire."""
    t = eje(s); n = seg(s); F = f*(1+.32*np.sin(np.pi*np.clip(t/s, 0, 1))-.18*t/s)*(1+.018*filtro(azar.standard_normal(n), 'low', 30)*6); fase = 2*np.pi*np.cumsum(F)/SR
    y = sum(np.sin(k*fase+k*k)*np.exp(-k/5.5) for k in range(1, 18)); y = y*(1+aspero*np.sign(np.sin(fase*.5))*.5); y = resuena(y, 520, 2.0, .9)+resuena(y, 1150, 2.6, .7)+y*.25
    return forma(y*np.sin(np.pi*np.clip(t/s, 0, 1))**.7, .02, .08)
def llama(s, n=26):
    x = filtro(ruido(s), 'low', 900)*.9+filtro(ruido(s), 'band', (900, 3600))*.32; t = eje(s); lame = 1+.5*filtro(azar.standard_normal(len(t)), 'low', 14)*12; return x*np.clip(lame, .25, 2)*np.sin(np.pi*np.clip(t/s, 0, 1))**.6+chispas(s, n)*.5
def escala(notas, paso, s, fn=campanita, g=1.0): return junta(s, *[(i*paso, fn(m), g*(1-.04*i)) for i, m in enumerate(notas)])

RE = 62      # la aldea suena en re mayor
def efectos():
    """id -> (volumen en dB sobre la referencia, [variantes])"""
    E = {}
    def pon(id, d, *v): E[id] = (d, list(v))
    # interfaz
    pon('toque', -9, forma(modos(.09, [760, 1240, 2080], [1, .5, .25], [.05, .03, .02]), .0006, .02))
    pon('cierra', -10, forma(modos(.11, [520, 830, 1400], [1, .5, .2], [.06, .04, .02]), .0006, .02))
    pon('paso', -14, forma(modos(.05, [1150, 1900], [1, .4], [.025, .015]), .0005, .01))
    pon('no', -6, junta(.42, (0, forma(marimba(60, .16), .001, .06), 1), (.115, forma(marimba(59, .28), .001, .12), .9), (0, terron(150, .16), .3)))
    pon('habla', -10, *[junta(.42, *[(i*.085, forma(ocarina(m, .10), .004, .04), .8+.2*(i == 0)) for i, m in enumerate(v)]) for v in ((74, 78, 76), (78, 74, 76, 74), (76, 81, 78))])
    pon('listo', -5, cuarto(frase(((0, RE+16, .8), (1, RE+19, 1)), marimba, .095, .8)))
    pon('moneda', -6, cuarto(junta(.6, (0, moneda(), .8), (.075, moneda(1.12), 1)), cola=.15))
    pon('encargo', -2, cuarto(junta(1.7, (0, frase(((0, 74, .8), (1, 78, .85), (2, 81, 1), (3, 86, 1)), marimba, .10, 1.5), 1), (.30, escala((86, 90, 93), .05, 1.3), .35))))
    pon('nivel', 0, cuarto(junta(2.9, (0, frase(((0, 74, 1), (1, 76, .9), (2, 78, 1), (3, 81, 1), (5, 78, .8), (6, 86, 1)), marimba, .13, 2.8), .9), (0, frase(((0, 50, 1), (3, 57, .9), (6, 50, 1)), tinaja, .13, 2.8), .8), (.39, forma(ocarina(81, .24), .01, .06), .5), (.78, forma(ocarina(86, 1.3), .01, .5), .55), (.78, escala((86, 90, 93, 98), .06, 2), .4), (.78, tambor('grande'), .7))))
    pon('cofre', -2, cuarto(junta(1.9, (0, udu('hondo'), .6), (.02, soplido(.25, 500, 1500), .25), (.16, moneda(.92), .45), (.24, moneda(1.05), .5), (.33, moneda(1.18), .45), (.22, escala((74, 78, 81, 86, 90), .07, 1.6, marimba), .8), (.5, escala((90, 93, 98), .06, 1.3), .35))))
    pon('come', -4, junta(.62, *[(i*.17+azar.uniform(0, .02), forma(filtro(ruido(.11), 'band', (700*k, 3600*k))*apaga(seg(.11), .07)+grano(9, .11, (900, 3200), (.004, .012))*.8, .002, .02), v) for i, (k, v) in enumerate(((1, 1), (.85, .8), (1.1, .65)))]))
    pon('nace', 0, cuarto(junta(2.6, (0, quiebre(.2, 1700), .5), (.22, quiebre(.2, 2000), .55), (.40, quiebre(.3, 1500), .7), (.42, grano(16, .5, (1200, 5000)), .5), (.58, forma(ocarina(86, .13), .004, .04), .6), (.72, forma(ocarina(90, .24), .004, .1), .7), (.95, escala((78, 81, 86, 90), .10, 1.6, marimba), .8), (1.05, escala((86, 90, 93, 98), .09, 1.5), .4))))
    # aldea
    def hojas(s, k=1): t = eje(s); return filtro(ruido(s), 'band', (2200*k, 8500))*np.clip(np.sin(2*np.pi*13*t)**2+.15, 0, 1)*np.exp(-t/.10)
    pon('cosecha', -4, *[cuarto(junta(.5, (0, hojas(.36, k), .55), (.03, marimba(m, .4), .9), (.10, marimba(m+7, .4), .7)), cola=.12) for k, m in ((1, 74), (1.1, 76), (.9, 71))])
    pon('levanta', -8, junta(.3, (0, soplido(.22, 380, 1300), .6), (0, udu('tapa'), .5)))
    pon('pone', -2, cuarto(junta(.6, (0, terron(165, .34), 1), (.03, grano(14, .4, (500, 2400)), .5), (0, udu('hondo'), .5)), cola=.15))
    def martillo(f): return modos(.14, np.array([1, 1.58, 2.41, 3.7])*f, [1, .6, .4, .2], [.07, .05, .035, .02])+filtro(ruido(.14), 'low', 2200)*apaga(seg(.14), .018)*.6
    pon('construye', -4, *[cuarto(junta(.72, (0, martillo(f), 1), (.17, martillo(f*1.05), .75), (.34, martillo(f*.96), 1), (.36, grano(8, .3, (700, 2600)), .35)), cola=.15) for f in (430, 485)])
    pon('quita', -3, *[cuarto(junta(.62, (0, martillo(300), .9), (.05, quiebre(.2, f), .4), (.09, grano(24, .5, (380, 2600)), .8), (.02, terron(130, .3), .7)), cola=.12) for f in (1100, 1350)])
    # batalla
    pon('grieta', -4, junta(.36, (0, quiebre(.2, 1250), 1), (.06, grano(12, .28, (900, 4200)), .6)))
    pon('lanza', -8, soplido(.30, 420, 1500, 1.4, .3))
    pon('flecha', -9, *[junta(.28, (0, cuerda(m, .22)*apaga(seg(.22), .16), .8), (.012, soplido(.22, 5200, 1700, 2, .2), .5)) for m in (69, 71)])
    pon('foco', -5, cuarto(junta(.9, (0, escala((81, 86, 90, 93), .045, .8), .8), (0, soplido(.3, 900, 3800), .18))))
    pon('marcha', 0, cuarto(junta(1.55, *[(i*.11, tambor('medio'), v) for i, v in enumerate((.6, .4, .8, .4, .6, .9))], (.66, tambor('grande'), 1), (.0, forma(cuerno(62, .34), .01, .08), .42), (.36, forma(cuerno(62, .26), .01, .06), .42), (.66, forma(cuerno(69, .75), .01, .25), .55))))
    pon('golpe', -6, *[junta(.26, (0, terron(f, .22), .65), (0, quiebre(.12, c), .42), (.003, modos(.16, [f*2.6, f*4.1, f*6.3], [.6, .4, .2], [.07, .05, .03]), 1.1)) for f, c in ((190, 1500), (215, 1750), (172, 1350), (240, 1900))])
    pon('cae', -5, *[cuarto(junta(.62, (0, grano(26, .5, (450, 3000)), .9), (.0, marimba(m, .2), .4), (.07, marimba(m-3, .2), .35), (.14, marimba(m-7, .24), .35), (.10, terron(120, .3), .5)), cola=.1) for m in (62, 65)])
    pon('pierde', -4, cuarto(junta(.75, (0, forma(ocarina(74, .20), .01, .06), .6), (.17, forma(ocarina(69, .42), .01, .2), .6), (.02, terron(125, .32), .7))))
    pon('derrumbe', 1, cuarto(junta(1.7, (0, filtro(ruido(1.5), 'low', 230)*np.exp(-eje(1.5)/.42), 2.2), (0, terron(105, .5), 1.1), (.16, terron(92, .5), .8), (.05, grano(70, 1.5, (260, 2200), (.012, .07), 1.6), 1.0), (.02, quiebre(.3, 850), .5)), T=.7, g=.22, cola=.3))
    pon('estalla', 1, cuarto(junta(1.25, (0, satura(onda(46+130*np.exp(-eje(.9)/.045))*np.exp(-eje(.9)/.17), 3), 1.1), (0, filtro(ruido(.9), 'low', 1500)*np.exp(-eje(.9)/.10), 1.3), (0, filtro(ruido(.5), 'high', 1800)*np.exp(-eje(.5)/.025), .5), (.07, grano(30, 1.0, (500, 3800)), .6)), T=.7, g=.22))
    pon('fuego', -5, junta(.75, (0, llama(.7, 20), 1), (0, soplido(.35, 260, 900, 1, .25), .6)))
    pon('humo', -6, junta(.8, (0, filtro(ruido(.7), 'low', 620)*np.sin(np.pi*np.clip(eje(.7)/.7, 0, 1)**.45), 1), (0, terron(140, .2), .35)))
    pon('embiste', -2, junta(.75, *[(t, terron(f, .2), v) for t, f, v in ((0, 170, .5), (.09, 190, .55), (.20, 165, .7), (.28, 185, .75))], (.05, soplido(.42, 300, 1100, 1, .8), .5), (.40, terron(130, .32), 1), (.40, quiebre(.16, 1100), .35)))
    pon('animo', -3, cuarto(junta(1.2, (0, forma(cuerno(62, .2), .01, .05), .6), (.16, forma(cuerno(66, .2), .01, .05), .6), (.32, forma(cuerno(69, .6), .01, .25), .75), (.32, tambor('medio'), .6))))
    pon('victoria', 2, cuarto(junta(4.3, *[(t, forma(cuerno(m, d), .012, .10), v) for t, m, d, v in ((0, 62, .20, .7), (.18, 62, .16, .6), (.36, 66, .20, .7), (.54, 69, .34, .8), (.90, 66, .18, .65), (1.08, 74, 1.5, .85), (1.08, 66, 1.5, .5), (1.08, 69, 1.5, .5))], *[(t, tambor(k), v) for t, k, v in ((0, 'grande', .9), (.36, 'medio', .6), (.54, 'grande', .8), (.90, 'medio', .5), (1.08, 'grande', 1), (1.26, 'medio', .4), (1.44, 'medio', .45), (1.62, 'grande', .8))], (1.08, escala((74, 78, 81, 86, 90, 93), .09, 2.4, marimba), .8), (1.62, escala((86, 90, 93, 98), .09, 2.2), .45), (1.08, tinaja(50, 1.1), .9))))
    pon('derrota', -1, cuarto(junta(3.4, (0, forma(ocarina(74, .42), .02, .12), .7), (.40, forma(ocarina(73, .42), .02, .12), .7), (.80, forma(ocarina(71, .42), .02, .12), .7), (1.20, forma(ocarina(66, 1.7), .02, .8), .75), (0, cuerda(50), .7), (.80, cuerda(47), .7), (1.20, cuerda(54), .5), (1.32, cuerda(59), .5), (1.44, cuerda(62), .5), (1.2, tambor('grande'), .5), (2.0, tambor('grande'), .3))))
    # soplidos de dragón
    v = bramido(.75, 128)
    pon('soplo_fuego', 0, junta(1.25, (0, v, .40), (.18, llama(1.0, 40), 1), (.16, soplido(.7, 240, 1000, 1, .3), .8)))
    pon('soplo_cura', -1, cuarto(junta(1.6, (0, bramido(.5, 190, .1), .22), (.12, soplido(.8, 700, 1700, 2, .4), .3), (.16, escala((74, 78, 81, 86, 90), .085, 1.3, marimba), .75), (.3, forma(ocarina(81, .7), .03, .35), .4))))
    pon('soplo_viento', 0, junta(1.35, (0, bramido(.55, 165, .2), .25), (.08, soplido(1.2, 260, 1900, 1.6, .42), 1.1), (.20, soplido(1.0, 900, 3600, 3, .5), .45)))
    pon('soplo_corteza', 0, cuarto(junta(1.3, (0, bramido(.55, 105, .5), .38), (.20, terron(120, .4), .9), (.28, terron(98, .4), .8), (.22, grano(46, .95, (300, 1500), (.02, .06)), .9))))
    pon('soplo_hielo', -1, cuarto(junta(1.5, (0, bramido(.5, 175, .15), .22), (.08, soplido(1.0, 3200, 7600, 2, .3), .55), (.16, grano(44, 1.1, (2300, 7200), (.03, .14), 1.0), .5), (.2, escala((98, 95, 93, 90), .10, 1.2), .4))))
    pon('soplo_destello', -1, cuarto(junta(1.5, (0, bramido(.45, 205, .1), .2), (.10, escala((86, 90, 93, 98, 102), .045, 1.2), .75), (.10, soplido(.6, 1500, 6500, 2, .25), .4), (.36, moneda(1.5), .3))))
    def vidrio(s, n, f=(2400, 8200)): return grano(n, s, f, (.02, .09), 1.4)
    def pava(s): t = eje(s); k = np.clip(t/(s*.4), 0, 1); F = 1500+900*k**.6+26*np.sin(2*np.pi*21*t); return forma((onda(F)+.5*onda(F*1.262))*np.sin(np.pi*np.clip(t/s, 0, 1))**.8, .03, .15)
    pon('soplo_vapor', -1, cuarto(junta(1.5, (0, bramido(.5, 180, .15), .2), (.10, pava(.95), .18), (.10, forma(filtro(ruido(1.2), 'high', 2600)*np.sin(np.pi*np.clip(eje(1.2)/1.2, 0, 1)**.5), .02, .2), .45), (.14, soplido(1.1, 500, 2400, 1.2, .35), .6), (.42, escala((78, 81, 86), .09, .9, marimba), .5))))
    pon('soplo_vidrio', 1, cuarto(junta(1.5, (0, bramido(.7, 112, .6), .42), (.16, llama(1.1, 40), 1), (.14, soplido(.7, 220, 1100, 1, .3), .8), (.40, vidrio(.9, 34), .55), (.34, escala((85, 90, 94), .06, 1.0), .25))))
    pon('soplo_estrellas', -1, cuarto(junta(1.8, (0, bramido(.45, 200, .1), .18), (.06, escala((102, 98, 95, 93, 90, 86), .07, 1.5), .6), *[(.35+i*.11, junta(.2, (0, quiebre(.1, 2100+140*i), .35), (0, marimba(86-2*i, .18), .5)), .8) for i in range(6)], (.1, soplido(.9, 5200, 1400, 2, .3), .35))))
    pon('soplo_alud', 1, cuarto(junta(1.9, (0, bramido(.6, 92, .5), .35), (.1, filtro(ruido(1.6), 'low', 260)*np.sin(np.pi*np.clip(eje(1.6)/1.6, 0, 1)**.6), 2.2), (.18, grano(60, 1.5, (260, 1900), (.015, .06), 1.0), .9), (.3, vidrio(1.2, 30), .45), (.12, soplido(1.3, 2800, 900, 1.5, .35), .45)), T=.7, g=.22))
    pon('soplo_molde', 1, cuarto(junta(2.2, (0, bramido(.9, 74, .35), .4), (.1, forma(cuerno(50, 1.5), .05, .5), .5), (.1, forma(cuerno(57, 1.5), .05, .5), .4), (.30, escala((62, 66, 69, 74, 78, 81, 86), .075, 1.6, marimba), .75), (.34, terron(110, .4), .8), (.52, terron(130, .35), .6), (.72, escala((86, 90, 93, 98), .07, 1.4), .3)), T=.7, g=.2))
    # asaltos y jefes
    pon('baja', -7, *[junta(.42, (0, soplido(.20, 1500, 420, 1.3, .3), .7), (.13, terron(f, .26), .9), (.15, grano(9, .24, (700, 3000)), .4)) for f in (175, 205)])
    pon('quiebra', -4, *[cuarto(junta(.7, (0, quiebre(.16, k), .9), (0, vidrio(.6, 26), .8), (0, modos(.3, np.array([1, 1.43, 2.11, 2.9])*k*1.7, [1, .7, .5, .3], [.16, .12, .08, .05]), .35)), cola=.12) for k in (1900, 2250)])
    pon('aviso', -2, cuarto(junta(1.25, (0, bramido(1.0, 78, .7), .55), *[(i*.13, tambor('medio'), .25+.1*i) for i in range(7)], (0, soplido(1.0, 160, 620, 1, .8), .5)), T=.6, g=.2))
    pon('golpazo', 3, cuarto(junta(1.5, (0, satura(onda(38+120*np.exp(-eje(1.1)/.05))*np.exp(-eje(1.1)/.24), 3), 1.2), (0, terron(96, .5), 1.0), (0, quiebre(.3, 700), .6), (.05, grano(50, 1.2, (240, 2100), (.015, .07), 1.5), .9), (0, filtro(ruido(1.0), 'low', 420)*np.exp(-eje(1.0)/.20), 1.5)), T=.8, g=.25))
    def chasquido(s): t = eje(s); x = ruido(s)*(azar.random(len(t)) < .035+.2*np.exp(-t/.02)); return filtro(x, 'high', 1700)*np.exp(-t/(s*.32))*2.4
    pon('rayo', -6, *[cuarto(junta(.62, (0, chasquido(.34), 1), (0, escala(n, .028, .5), .45), (0, modos(.3, [f, f*1.5, f*2.7], [1, .6, .3], [.10, .07, .04]), .4)), cola=.12) for n, f in (((98, 102, 95), 900), ((95, 102, 98), 1040), ((100, 93, 98), 970))])
    # poderes de los héroes
    pon('poder_llamarada', 1, cuarto(junta(1.4, (0, forma(cuerno(62, .22), .01, .06), .5), (.12, forma(cuerno(69, .5), .01, .2), .6), (.10, llama(1.1, 44), 1.1), (.10, soplido(.6, 220, 1300, 1, .25), .8), (.10, terron(120, .35), .8))))
    pon('poder_muralla', 1, cuarto(junta(1.5, *[(i*.11, terron(150-14*i, .4), .8+.1*i) for i in range(4)], (0, grano(40, 1.0, (280, 1500), (.02, .06)), .7), (.36, tambor('grande'), 1), (.36, forma(cuerno(50, .8), .02, .3), .6), (.36, forma(cuerno(57, .8), .02, .3), .5))))
    pon('poder_flechas', 0, cuarto(junta(1.2, *[(i*.055, cuerda(69+(i*5) % 12, .22)*apaga(seg(.22), .16), .55) for i in range(10)], *[(.05+i*.055, soplido(.24, 5400, 1700, 2, .2), .35) for i in range(10)], (0, forma(ocarina(81, .35), .01, .12), .35), (.5, forma(ocarina(86, .5), .01, .25), .4))))
    pon('poder_abrazo', 0, cuarto(junta(1.9, (0, forma(ocarina(69, .4), .03, .12), .45), (.22, forma(ocarina(74, .4), .03, .12), .5), (.44, forma(ocarina(78, 1.0), .03, .5), .55), (0, escala((62, 66, 69, 74, 78, 81), .085, 1.5, marimba), .75), (.1, tinaja(50, 1.1), .6), (.5, escala((86, 90, 93), .08, 1.2), .25))))
    # metas
    pon('logro', 0, cuarto(junta(2.2, (0, frase(((0, 69, .8), (1, 74, .9), (2, 78, 1), (4, 81, 1), (5, 78, .7), (6, 86, 1)), marimba, .085, 2.0), 1), (.17, forma(cuerno(66, .22), .01, .07), .3), (.34, forma(cuerno(69, .16), .01, .05), .3), (.51, forma(cuerno(74, .8), .01, .35), .42), (.51, escala((86, 90, 93, 98), .055, 1.5), .38), (.51, tambor('medio'), .5))))
    pon('estrella', 0, cuarto(junta(1.5, (0, escala((81, 86, 93), .06, 1.3), .9), (0, marimba(74, .8), .6), (.12, marimba(81, .8), .7), (0, tambor('medio'), .5), (.10, soplido(.35, 1200, 5200, 2, .5), .2))))
    pon('vuela', -2, cuarto(junta(1.7, *[(i*.27, soplido(.24, 900, 260, 1, .3), .9-.12*i) for i in range(5)], (0, bramido(.5, 165, .15), .22), (.2, soplido(1.3, 320, 1500, 1.5, .6), .4))))
    # animales de la aldea, cuando se los toca
    def voz(F, boca, aspero=0.0):
        """Voz de animal: una garganta que zumba y una boca que se abre. boca: (frecuencia, q, volumen, curva de apertura)."""
        t = np.arange(len(F))/SR; fase = 2*np.pi*np.cumsum(F)/SR; y = sum(np.sin(k*fase+.3*k*k)/k**.6 for k in range(1, 20) if k*F.max() < 11000)*(1+aspero*np.sin(2*np.pi*41*t)); u = np.linspace(0, 1, len(F))
        return forma(sum(resuena(y, f, q, g)*c(u) for f, q, g, c in boca)*np.sin(np.pi*u)**.45, .008, .03)
    abre, junto = lambda u: np.sin(np.pi*u)**1.4, lambda u: 1-.75*np.sin(np.pi*u)**1.4
    curva = lambda s, *p: np.interp(np.linspace(0, 1, seg(s)), np.linspace(0, 1, len(p)), p)
    pon('cuac', -9, *[junta(.62, *[(i*.19, voz(curva(.14, 360*k, 330*k, 240*k), ((1150, 4, 1, abre), (2500, 6, .7, abre)), .3), .95-.18*i) for i in range(n)]) for n, k in ((2, 1), (3, 1.09))])
    pon('miau', -10, *[junta(.8, (0, voz(curva(d, 470*k, 690*k, 640*k, 430*k), ((520, 3, .8, junto), (2500, 5, .5, junto), (980, 3, 1, abre), (1750, 4, .7, abre))), 1)) for d, k in ((.62, 1), (.46, 1.13))])
    pon('coc', -10, *[junta(.8, *[(t, voz(curva(d, 420*k, 760*k, 520*k), ((900, 3, 1, abre), (1900, 4, .7, abre)), .5), v) for t, d, v in ((0, .06, .6), (.13, .06, .7), (.25, .07, .7), (.40, e, 1))]) for k, e in ((1, .22), (1.1, .16))])
    pon('oinc', -9, *[junta(.6, *[(i*.21, voz(curva(.15, 190*k, 300*k, 210*k), ((620, 3, 1, abre), (1500, 4, .8, abre)), .9)+filtro(ruido(.15), 'band', (700, 2600))*np.sin(np.pi*np.linspace(0, 1, seg(.15)))*.5, .9) for i in range(n)]) for n, k in ((2, 1), (1, 1.15))])
    # por ahí
    pon('pajarito', -15, trino((0, 3300, 4300, .09, .8), (.14, 4300, 3500, .10, 1), (.29, 3600, 4700, .08, .9), (.42, 4600, 3300, .16, .8)), trino((0, 2700, 3100, .16, .9), (.24, 3100, 2500, .22, 1)), trino(*[(i*.085, 4000+90*i, 3500+60*i, .055, .6+.05*i) for i in range(7)]), trino((0, 2300, 2350, .22, .8), (.30, 2900, 2750, .26, 1), (.62, 2350, 2200, .20, .7)))
    pon('gaviota', -16, trino((0, 1500, 1150, .26, .8), (.34, 1650, 1100, .34, 1), (.76, 1500, 1050, .30, .7)), trino((0, 1300, 1700, .18, .7), (.20, 1700, 1050, .46, 1)))
    pon('buho', -15, cuarto(junta(1.5, (0, forma(ocarina(57, .30), .03, .12), .8), (.42, forma(ocarina(57, .20), .03, .08), .6), (.66, forma(ocarina(55, .62), .04, .3), 1)), T=.7, g=.3))
    pon('rana', -17, *[junta(.5, *[(i*.15, modos(.09, np.array([1, 2.1, 3.2])*f, [1, .6, .3], [.05, .035, .02])*np.clip(np.sin(2*np.pi*70*eje(.09)), 0, 1), .8) for i in range(k)]) for f, k in ((620, 2), (540, 3))])
    pon('trueno', -5, trueno(), trueno(4.2))
    pon('pez', -14, junta(.35, (0, filtro(ruido(.2), 'band', (500, 3000))*np.exp(-eje(.2)/.04), .8), (.06, modos(.12, [720], [1], [.05]), .5), (.12, modos(.12, [980], [1], [.04]), .4)))
    return E

# ------------------------------------------------------------ ambiente
def vuelta(s, forma_):
    """Ruido que empalma consigo mismo: se da forma a su espectro, que es circular. forma_: ganancia según la frecuencia."""
    n = seg(s); X = np.fft.rfft(azar.standard_normal(n)); f = np.fft.rfftfreq(n, 1/SR); return np.fft.irfft(X*forma_(f), n)
banda = lambda a, b, k=2: (lambda f: 1/np.sqrt((1+(a/np.maximum(f, 1))**(2*k))*(1+(f/b)**(2*k))))
def ambientes():
    """id -> (volumen, sonido que da vueltas sin costura)"""
    A = {}
    ciclo = lambda s, k, fase=0: np.sin(2*np.pi*k*eje(s)/s+fase)
    s = 4.0; x = vuelta(s, banda(900, 7500, 1))+vuelta(s, banda(180, 700))*.8; n = len(x)
    for _ in range(420):      # gotas sueltas, unas más cerca que otras
        c = modos(.03, [azar.uniform(1400, 5200)], [1], [azar.uniform(.008, .022)])*azar.uniform(.5, 3.2); i = azar.integers(n); x[np.arange(i, i+len(c)) % n] += c
    A['lluvia'] = (-27, x)
    s = 6.0; A['viento'] = (-29, vuelta(s, banda(180, 520))*(1+.55*ciclo(s, 1)+.25*ciclo(s, 3, 1))+vuelta(s, banda(700, 1200, 3))*.32*(1+.8*ciclo(s, 2, 2)))
    s = 7.0; w = np.clip(ciclo(s, 1, -1.2), 0, 1)**1.4; v = np.clip(ciclo(s, 1, 1.9), 0, 1)**1.6; A['olas'] = (-32, vuelta(s, banda(240, 1100, 1))*(.16+w)+vuelta(s, banda(1500, 6500, 1))*(.05+v)*.55)
    s = 4.0; t = eje(s); y = np.zeros(len(t))
    for f, g, veces, corre, vol in ((4150, 34, 5, 0, 1), (4480, 31, 4, .45, .6), (3860, 28, 3, .9, .45)):      # tres grillos que no se ponen de acuerdo
        fase = ((t/s*veces+corre) % 1); chirr = np.clip(np.sin(np.pi*np.clip(fase/.42, 0, 1)), 0, 1)**.5; y += vol*np.sin(2*np.pi*round(f*s)/s*t)*chirr*np.clip(np.sin(2*np.pi*round(g*s)/s*t), 0, 1)
    A['grillos'] = (-36, y)
    return A
def trino(*n):
    """Pajarito: silbidos cortos que suben o bajan (inicio, de, a, duración, volumen)."""
    p = []
    for t, a, b, d, v in n:
        k = np.linspace(0, 1, seg(d)); F = a*(b/a)**k*(1+.012*np.sin(2*np.pi*38*k*d)); f = 2*np.pi*np.cumsum(F)/SR; p.append((t, (np.sin(f)+.12*np.sin(2*f))*np.sin(np.pi*k)**.8, v))
    return cuarto(junta(max(t+d for t, _, _, d, _ in n)+.08, *p), T=.6, g=.3, cola=.4)
def trueno(s=3.6):
    t = eje(s); x = filtro(ruido(s), 'low', 150)*2.4+filtro(ruido(s), 'low', 480)*.7; e = sum(a*np.exp(-np.clip(t-i, 0, None)/d)*(t >= i) for i, a, d in ((0, .8, .22), (.18, 1, .5), (.62, .7, .7), (1.2, .4, 1.0))); return forma(satura(x*e, 1.6), .02, .6)

# ------------------------------------------------------------ volumen parejo
def sonoridad(x, v=.18):
    """Qué tan fuerte se oye: filtro K de la norma BS.1770 y la ventana más fuerte. Lo grave cuenta menos, como en el parlante de un teléfono."""
    b, a = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]; c, d = [1, -2, 1], [1, -1.99004745483398, .99007225036621]
    y = signal.lfilter(c, d, signal.lfilter(b, a, x)); y = filtro(np.concatenate([y, np.zeros(seg(v))]), 'high', 180, 1); p = np.convolve(y**2, np.ones(seg(v))/seg(v))[:len(y)]; return 10*np.log10(p.max()+1e-12)

def ajusta(x, meta, tope=.89):
    x = x-x.mean(); x = x*db(meta-sonoridad(x)); m = np.abs(x).max(); return x if m <= tope else satura(x/m, 1.15)*tope if m < tope*1.6 else x/m*tope

def recorta(x, piso=-54):
    """Quita del final lo que ya no se oye."""
    e = np.sqrt(np.convolve(x**2, np.ones(480)/480, 'same')); k = np.nonzero(e > e.max()*db(piso))[0]; n = min(len(x), k[-1]+480) if len(k) else len(x); return x[:n]*baja(n, .012)

def main(proy, wav=None):
    tabla, cinta, t = {'timbres': {}, 'golpes': {}, 'efectos': {}}, [np.zeros(seg(.05))], .05
    def graba(x):
        nonlocal t
        x = recorta(x.astype(np.float64)); i, d = t, len(x)/SR; cinta.extend([x, np.zeros(seg(.05))]); t += (len(x)+seg(.05))/SR; return [round(i, 5), round(d, 4)]
    for n, (fn, notas) in TIMBRES.items(): tabla['timbres'][n] = [[m, *graba(ajusta(fn(m), -20))] for m in notas]
    for n, fn in GOLPES.items(): tabla['golpes'][n] = graba(ajusta(fn(), -21))
    E = efectos()
    for n, (d, v) in E.items(): tabla['efectos'][n] = [graba(ajusta(x, -17+d)) for x in v]
    tabla['ambientes'] = {}
    for n, (d, x) in ambientes().items():      # se graba un poco de más en las dos puntas, para que el corte caiga donde empalma
        x = x-x.mean(); x = x*db(d-sonoridad(x)); m = seg(.06); i = t+.06; cinta.extend([x[-m:], x, x[:m], np.zeros(seg(.05))]); t += (len(x)+2*m+seg(.05))/SR; tabla['ambientes'][n] = [round(i, 5), round(len(x)/SR, 5)]
    y = np.concatenate(cinta); print(f'{len(E)} efectos, {t:.1f} s, pico {np.abs(y).max():.2f}')
    os.makedirs(f'{proy}/public/recursos', exist_ok=True); ruta = f'{proy}/public/recursos/sonido.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '2', '-compression_level', '0', ruta], input=y.astype('<f4').tobytes(), check=True)
    json.dump(tabla, open(f'{proy}/src/datos/sonidos.json', 'w'), separators=(',', ':')); print(os.path.getsize(ruta)//1024, 'kB')
    if wav: np.save(f'{wav}/cinta.npy', y.astype('f4'))

if __name__ == '__main__': main(*sys.argv[1:])
