/** Sombreador del suelo: un solo rectángulo del tamaño de la pantalla que pinta tierra, agua y costas. */
export const PISO = /* glsl */ `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform sampler2D uDatos, uCosta, uRuido, uPasto, uFlorido, uTierra, uArena, uNieve, uSeco, uDuro;
uniform vec4 uVista;    // x, y, ancho y alto de lo que se ve, en píxeles del mundo
uniform vec4 uMapa;     // x0, y0, ancho y alto de los datos, en casillas
uniform vec4 uAjuste;   // tiempo, rejilla, velo, casillas por píxel de pantalla
uniform vec3 uTinte;    // color de lo que todavía no se abrió
uniform float uBrasa;   // cuánto laten las grietas encendidas del suelo
uniform vec3 uHierba;   // cuánto cambia el color del pasto: otoño, sequía

#define T uAjuste.x

vec2 celda(vec2 s) { return vec2(s.x / 64.0 + s.y / 32.0, s.x / 64.0 - s.y / 32.0) * 0.5; }
vec2 enDatos(vec2 c) { return vec2((c.x - uMapa.x) / uMapa.z, 1.0 - (c.y - uMapa.y) / uMapa.w); }
vec2 dato(vec2 c) { vec4 v = texture2D(uDatos, enDatos(floor(c) + 0.5)); return vec2(floor(v.r * 255.0 / 16.0), v.g); }
vec3 costa(vec2 c) { vec3 v = texture2D(uCosta, enDatos(c)).rgb; return vec3((v.r - 0.50196) * 5.0, v.g * 12.0, v.b); }
vec3 ruido(vec2 p) { return texture2D(uRuido, p).rgb; }

// tierra blanda: 0 pasto, 1 pasto tupido, 2 florido, 3 tierra, 4 arena, 5 nieve, 6 seco. Agua: 7 y 8. Duro: 9 en adelante
vec3 muestra(float t, vec2 p) {
  vec2 uv = vec2(p.x, -p.y) / 4.0;
  if (t < 1.5) return texture2D(uPasto, uv).rgb;
  if (t < 2.5) return texture2D(uFlorido, uv).rgb;
  if (t < 3.5) return texture2D(uTierra, uv).rgb;
  if (t < 4.5) return texture2D(uArena, uv).rgb;
  if (t < 5.5) return texture2D(uNieve, uv).rgb;
  return texture2D(uSeco, uv).rgb;
}
vec3 blando(float t, vec2 p, vec3 grande) {
  // dos copias corridas de la misma textura, para que no se note que se repite
  float m = smoothstep(0.46, 0.54, grande.r);
  vec3 c = m < 0.01 ? muestra(t, p) : m > 0.99 ? muestra(t, p + vec2(1.37, 2.71)) : mix(muestra(t, p), muestra(t, p + vec2(1.37, 2.71)), m);
  float v = grande.g;
  if (t < 2.5) {
    c *= mix(vec3(0.80, 0.90, 0.84), vec3(1.10, 1.06, 0.92), v);
    if (t > 0.5 && t < 1.5) c *= vec3(0.93, 0.98, 0.90);
    c = min(c * uHierba, vec3(1.0));
  } else c *= mix(0.92, 1.06, v);
  return c;
}

vec3 pisar(vec2 p, vec3 grande, vec3 fino) {
  // qué hay en las cuatro casillas más cercanas; el ruido tuerce el límite entre una tierra y otra
  vec2 q = p + (vec2(fino.r, fino.g) - 0.5) * 0.62 - 0.5;
  vec2 i = floor(q), f = q - i;
  f = f * f * (3.0 - 2.0 * f);
  vec4 b = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  vec2 a0 = dato(i + 0.5), a1 = dato(i + vec2(1.5, 0.5)), a2 = dato(i + vec2(0.5, 1.5)), a3 = dato(i + 1.5);
  vec4 t = vec4(a0.x, a1.x, a2.x, a3.x);
  float t1 = 0.0, w1 = -1.0, t2 = 0.0, w2 = -1.0;
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    float w = dot(b, 1.0 - step(0.5, abs(t - fk)));
    w += w > 0.0 ? 0.01 * fk : -1.0;
    if (w > w1) { t2 = t1; w2 = w1; t1 = fk; w1 = w; } else if (w > w2) { t2 = fk; w2 = w; }
  }
  vec3 c = blando(t1, p, grande);
  if (w2 > 0.0) {
    float k = smoothstep(0.0, 0.16, w1 - w2);
    if (k < 1.0) c = mix(blando(t2, p, grande), c, 0.5 + 0.5 * k);
    // un borde apenas más oscuro da espesor al pasto y a la nieve
    if (t1 < 2.5 || t1 > 4.5 && t1 < 5.5) c *= mix(0.90, 1.0, smoothstep(0.02, 0.22, w1 - w2));
  }
  return c;
}

vec3 una(vec2 p, vec2 k) { vec2 r = clamp(fract(p), 0.004, 0.996); return texture2D(uDuro, vec2((r.x + k.x) * 0.5, 1.0 - (r.y + k.y) * 0.5)).rgb; }
vec3 dura(float t, vec2 p) {
  // cuatro muestras por píxel: esta textura no lleva versiones reducidas, porque se cortarían en el borde de cada casilla
  vec2 k = t < 9.5 ? vec2(0.0, 0.0) : t < 10.5 ? vec2(1.0, 0.0) : t < 11.5 ? vec2(0.0, 1.0) : vec2(1.0, 1.0);
  float w = uAjuste.w * 0.38;
  return (una(p + vec2(w, 0.4 * w), k) + una(p + vec2(-0.4 * w, w), k) + una(p - vec2(w, 0.4 * w), k) + una(p - vec2(-0.4 * w, w), k)) * 0.25;
}
bool blanda(float t) { return t < 6.5; }

vec3 agua(vec2 p, float dist, float lejos, float playa) {
  vec3 n1 = ruido(p * 0.045 + vec2(T * 0.0035, T * 0.0022)), n2 = ruido(p * 0.11 - vec2(T * 0.006, -T * 0.004));
  float hondo = smoothstep(0.2, 5.5, lejos + (n1.r - 0.5) * 3.2);
  vec3 c = mix(vec3(0.40, 0.83, 0.84), vec3(0.17, 0.63, 0.80), smoothstep(0.0, 0.34, hondo));
  c = mix(c, vec3(0.09, 0.42, 0.68), smoothstep(0.25, 1.0, hondo));
  // red de luz en lo bajo y lomos de ola en lo hondo
  vec2 v = p * 0.17 + (n2.rg - 0.5) * 0.10;
  float red = min(ruido(v + vec2(T * 0.008, T * 0.005)).b, ruido(v * 1.13 + vec2(0.37 - T * 0.007, 0.11 + T * 0.006)).b);
  c += vec3(0.55, 0.62, 0.50) * red * mix(0.80, 0.14, smoothstep(0.0, 0.5, hondo));
  float lomo = ruido(vec2(p.x * 0.05 + p.y * 0.14 + T * 0.006, p.x * 0.15 - p.y * 0.05) + n1.rg * 0.06).g;
  c += vec3(0.16, 0.20, 0.20) * smoothstep(0.60, 0.78, lomo) - vec3(0.02, 0.045, 0.04) * smoothstep(0.42, 0.25, lomo);
  // espuma: una línea pegada a la orilla y olas que llegan
  float orilla = dist + (n2.g - 0.5) * 0.16;
  float espuma = 1.0 - smoothstep(0.045, 0.10, orilla);
  float ola = fract(dist * 0.62 + T * 0.055 + n1.r * 0.9);
  float cresta = smoothstep(0.84, 0.93, ola) * (1.0 - smoothstep(0.95, 1.0, ola));
  espuma = max(espuma, cresta * smoothstep(1.9, 0.25, dist) * smoothstep(0.36, 0.60, ruido(p * 0.13 + T * 0.002).g + playa * 0.18));
  return mix(c, vec3(0.93, 0.985, 0.98), clamp(espuma, 0.0, 1.0) * 0.92);
}

vec3 pared(float baja, float t, vec2 p, float luz) {
  // capas del corte: pasto que cuelga, tierra, piedra mojada
  float n = ruido(vec2((p.x - p.y) * 0.16, baja * 0.10 + (p.x - p.y) * 0.01)).g, m = ruido(vec2((p.x - p.y) * 0.45, baja * 0.22)).r;
  vec3 tierra = t > 4.5 && t < 5.5 ? vec3(0.62, 0.75, 0.86) : t > 3.5 && t < 6.5 ? vec3(0.80, 0.62, 0.40) : vec3(0.56, 0.36, 0.23);
  vec3 c = tierra * mix(0.74, 1.12, n) * mix(0.92, 1.05, step(0.52, m));
  c *= mix(1.0, 0.62, baja);
  vec3 labio = t < 2.5 ? vec3(0.44, 0.66, 0.24) : t > 4.5 && t < 5.5 ? vec3(0.90, 0.95, 1.0) : tierra * 1.12;
  c = mix(labio, c, smoothstep(0.13, 0.20, baja - (m - 0.5) * 0.34));
  c *= mix(0.70, 1.10, luz);
  return mix(c, vec3(0.86, 0.95, 0.95), smoothstep(0.90, 0.97, baja + (m - 0.5) * 0.10) * 0.75);
}

void main() {
  vec2 s = vec2(uVista.x + outTexCoord.x * uVista.z, uVista.y + (1.0 - outTexCoord.y) * uVista.w);
  vec2 p = celda(s);
  vec3 grande = vec3(ruido(p * 0.021).r, ruido(p * 0.047 + 0.31).r, 0.0), fino = ruido(p * 0.23);
  grande.r = mix(grande.r, fino.g, 0.12);
  vec3 k0 = costa(p);
  float playa = smoothstep(0.35, 0.65, k0.z);
  float mueve = (fino.r - 0.5) * 0.20 + (ruido(p * 0.62).g - 0.5) * 0.06 * (1.0 - playa);
  float marea = playa * 0.055 * sin(T * 0.9 + (p.x + p.y) * 0.8 + fino.r * 5.0);
  float d0 = k0.x + mueve + marea;
  float alto = mix(26.0, 2.0, playa);
  float filo = uAjuste.w * 1.1, seca = smoothstep(-filo, filo, d0);
  vec3 c = vec3(0.0), tierra = vec3(0.0);
  if (seca > 0.0) {
    c = pisar(p, grande, fino);
    vec2 d = dato(p);
    if (d.x > 8.5) {
      // de este lado de la casilla hay tierra blanda: el pasto se mete entre las piedras
      vec2 f = fract(p);
      float e = 1.0;
      if (blanda(dato(p + vec2(1.0, 0.0)).x)) e = min(e, 1.0 - f.x);
      if (blanda(dato(p - vec2(1.0, 0.0)).x)) e = min(e, f.x);
      if (blanda(dato(p + vec2(0.0, 1.0)).x)) e = min(e, 1.0 - f.y);
      if (blanda(dato(p - vec2(0.0, 1.0)).x)) e = min(e, f.y);
      vec3 q = dura(d.x, p) * mix(0.93, 1.05, grande.g);
      bool prolija = d.x < 9.5 || d.x > 11.5;
      if (prolija) {
        q = mix(vec3(0.66, 0.60, 0.53) * mix(0.9, 1.1, fino.g), q, smoothstep(0.050, 0.062, e));
        q *= mix(0.72, 1.0, smoothstep(0.0, 0.016, e)) * mix(0.84, 1.0, smoothstep(0.060, 0.092, e));
        c = q;
      } else {
        float b = e - 0.035 - 0.20 * max(0.0, ruido(p * 0.55).g - 0.42);
        c = mix(c * mix(1.0, 0.80, smoothstep(-0.05, 0.0, b)), q, smoothstep(-0.006, 0.012, b));
      }
    }
    // arena mojada, y sombra en el borde de los cortes
    c *= mix(1.0, mix(0.76, 1.0, smoothstep(0.02, 0.42, d0)), playa);
    c = mix(c, c * 1.10 + 0.03, (1.0 - playa) * (1.0 - smoothstep(0.015, 0.045, d0)));
    // niebla de las parcelas cerradas
    vec2 q = p - 0.5 + (fino.rg - 0.5) * 0.9, i = floor(q), f = q - i;
    float cerca = mix(mix(dato(i + 0.5).y, dato(i + vec2(1.5, 0.5)).y, f.x), mix(dato(i + vec2(0.5, 1.5)).y, dato(i + 1.5).y, f.x), f.y);
    if (cerca > 0.0) {
      float bruma = ruido(p * 0.05 + vec2(T * 0.004, -T * 0.003)).r;
      c = mix(c, c * uTinte, cerca);
      c = mix(c, vec3(0.70, 0.77, 0.82), cerca * smoothstep(0.42, 0.75, bruma) * 0.42);
    }
    if (uAjuste.y > 0.0) {
      vec2 g = abs(fract(p + 0.5) - 0.5);
      float l = 1.0 - smoothstep(uAjuste.w * 0.8, uAjuste.w * 2.0, min(g.x, g.y));
      c = mix(c, vec3(1.0, 0.98, 0.90), l * uAjuste.y * (1.0 - cerca));
    }
    tierra = c;
  }
  if (seca < 1.0) {
    vec2 pw = celda(vec2(s.x, s.y - alto));
    vec3 k1 = costa(pw);
    float m1 = (ruido(pw * 0.23).r - 0.5) * 0.20 + (ruido(pw * 0.62).g - 0.5) * 0.06 * (1.0 - playa);
    float d1 = k1.x + m1 + marea;
    float corte = smoothstep(-filo, filo, d1);
    vec3 muro = vec3(0.0);
    if (corte > 0.0) {
      float baja = clamp(-d0 / max(0.0001, max(d1, 0.0) - d0), 0.0, 1.0);
      vec2 borde = mix(p, pw, baja);
      float gx = costa(borde + vec2(0.2, 0.0)).x - costa(borde - vec2(0.2, 0.0)).x, gy = costa(borde + vec2(0.0, 0.2)).x - costa(borde - vec2(0.0, 0.2)).x;
      vec2 n = -vec2(gx, gy) / max(0.0001, length(vec2(gx, gy)));
      vec2 h = dato(pw);
      if (h.x > 6.5 && h.x < 8.5) h = dato(pw - n * 0.45);
      muro = pared(baja, h.x, borde, clamp(0.5 + 0.55 * dot(n, vec2(-0.62, -0.79)), 0.0, 1.0));
      muro = mix(muro, muro * uTinte, h.y);
      if (playa > 0.5) muro = agua(pw, 0.0, 0.0, playa);
    }
    if (corte < 1.0) {
      float dist = max(0.0, -d1);
      c = agua(pw, dist, k1.y, playa);
      // fondo de arena que se trasluce en la playa, y sombra del corte
      c = mix(c, vec3(0.90, 0.83, 0.60), playa * 0.62 * (1.0 - smoothstep(0.10, 0.95, dist)) * (1.0 - smoothstep(0.75, 0.95, c.r)));
      c *= mix(1.0, mix(0.78, 1.0, smoothstep(0.0, 0.55, dist)), 1.0 - playa);
    }
    c = mix(mix(c, muro, corte), tierra, seca);
  }
  if (uBrasa > 0.0) {
    // solo late lo que ya es naranja: la roca gris no cambia
    float q = max(0.0, c.r - max(c.g, c.b) * 1.2 - 0.06);
    c += vec3(1.0, 0.45, 0.12) * q * uBrasa * (0.55 + 0.9 * ruido(p * 0.06 + vec2(T * 0.012, -T * 0.009)).r) * (0.8 + 0.35 * sin(T * 1.6 + p.x * 0.8 - p.y * 0.6));
  }
  if (uAjuste.z > 0.0) c = mix(c, c * vec3(0.92, 0.86, 0.78), uAjuste.z);
  gl_FragColor = vec4(c, 1.0);
}
`;
