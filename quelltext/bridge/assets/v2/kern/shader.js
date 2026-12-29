/* Alle Shader der Engine. Die Bildröhre wird hier nachgebildet: Das Bild eines Schirms entsteht als normale Zeichnung
   (Canvas), der Shader macht daraus Leuchtstoff hinter gewölbtem Glas. Geschrieben für WebGL 2 (three.js setzt den Kopf). */

export const VS_VOLL = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/* Nachleuchten: Der Leuchtstoff hält das Bild einen Moment. Neues Bild und abklingendes altes, je Punkt das hellere. */
export const FS_NACHLEUCHTEN = /* glsl */`
uniform sampler2D tNeu; uniform sampler2D tAlt;
uniform vec3 uAbkling; uniform vec3 uAbklingLang; uniform vec4 uLang;
varying vec2 vUv;
void main(){
  vec3 n = texture2D(tNeu, vec2(vUv.x, 1.0 - vUv.y)).rgb;   // die Zeichnung liegt mit der ersten Zeile oben in der Textur (siehe Röhre, Hochladen)
  vec3 a = texture2D(tAlt, vUv).rgb;
  float lang = step(uLang.x, vUv.x) * step(vUv.x, uLang.z) * step(uLang.y, vUv.y) * step(vUv.y, uLang.w);
  vec3 k = mix(uAbkling, uAbklingLang, lang);
  gl_FragColor = vec4(max(n, a * k - 0.0012), 1.0);
}`;

export const VS_SCHIRM = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vP = mv.xyz; vN = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`;

export const FS_SCHIRM = /* glsl */`
uniform sampler2D tBild;
uniform vec2 uAufl;        // Größe des Bildes in Bildpunkten
uniform vec2 uGroesse;     // Größe des Glases in Welt-Einheiten
uniform float uEcke;       // Eckenradius des Glases
uniform float uRand;       // Anteil des Glases, den das Bild frei lässt
uniform float uZeit;
uniform float uHell;       // Helligkeit des Bildes
uniform float uRaster;     // sichtbare Zeilen über die Bildhöhe
uniform float uRasterTiefe;
uniform float uMaske;      // Stärke der Streifenmaske (Farbröhre)
uniform float uMaskeN;     // Farbtripel über die Breite
uniform vec2 uEin;         // Bildbreite und Bildhöhe beim Ein- und Ausschalten (1,1 = an)
uniform float uBlitz;      // Überhöhung beim Zusammenfallen
uniform float uStoer;      // Bildstörung 0..1
uniform float uRollen;     // Bild läuft senkrecht durch
uniform float uRausch;
uniform float uFlimm;      // Flimmern der Helligkeit: 1 = an, 0 = aus (Krisseln in den Optionen)
uniform float uRot;        // Alarm: Bild schlägt nach Rot um
uniform float uGlas;       // Stärke der Spiegelung
uniform float uBrumm;      // wandernder dunkler Streifen
uniform float uSchwarz;    // Restleuchten
uniform vec3 uGrund;       // Farbe des Restleuchtens
uniform float uWoelb;      // 1 = gewölbte Röhre, 0 = Flachschirm
uniform float uStrahl;     // Unschärfe des Strahls in Bildpunkten des Bildes (waagerecht)
uniform float uZittern;    // Zeilenzittern in Ruhe, als Anteil der Bildbreite
uniform sampler2D tHaus;   // das fertige Bild des Gehäuses: Deckung 1, wo Gehäuse vor dem Schirm liegt
uniform vec2 uBildAufl;    // Größe des ganzen Bildes in Bildpunkten
varying vec2 vUv; varying vec3 vN; varying vec3 vP;

float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rr(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }

// Der Raum, der sich im Glas spiegelt: ein weiches Lichtband an der Decke hinter dem Betrachter und ein warmer Fleck seitlich
vec3 raum(vec3 r){
  float band = smoothstep(0.215, 0.245, r.y) * smoothstep(0.315, 0.275, r.y) * smoothstep(0.56, 0.20, abs(r.x + 0.05));
  float fleck = smoothstep(0.13, 0.0, length(r.xy - vec2(-0.42, 0.05)));
  return vec3(0.72, 0.85, 1.0) * band * 1.5 + vec3(1.0, 0.80, 0.58) * fleck * 0.4 + vec3(0.010, 0.013, 0.016);
}

void main(){
  vec2 pw = (vUv - 0.5) * uGroesse;
  float sd = rr(pw, uGroesse * 0.5, uEcke);
  if (sd > 0.0) discard;
  // Wo das Gehäuse den Schirm verdeckt, zeigt er nichts: An einer geglätteten Kante teilen sich beide den Bildpunkt
  float frei = 1.0 - texture2D(tHaus, gl_FragCoord.xy / uBildAufl).a;
  if (frei <= 0.0) discard;
  vec2 p = vUv * 2.0 - 1.0;
  vec2 q = p / (1.0 - uRand);
  q *= 1.0 + 0.016 * uWoelb * dot(q, q);
  vec2 qe = q / max(uEin, vec2(0.0005));
  vec2 uv0 = qe * 0.5 + 0.5;
#ifndef FEIN
  vec2 gx = dFdx(uv0) * 0.72, gy = dFdy(uv0) * 0.72;
#endif
  vec2 uv = uv0;
  float t = uZeit;
  // Störung: Bänder springen waagerecht, einzelne Zeilen zittern
  float tb = floor(t * 20.0);
  float band = floor(uv.y * 24.0 + t * 7.0);
  float wurf = h11(band * 1.7 + tb * 13.3);
  float versatz = step(1.0 - uStoer * 0.55, wurf) * (h11(band * 3.1 + tb) - 0.5) * 0.16 * uStoer;
  versatz += (h11(floor(uv.y * uRaster) * 0.37 + floor(t * 60.0) * 1.9) - 0.5) * (uZittern + 0.012 * uStoer);
  uv.x += versatz;
  if (uRollen != 0.0) uv.y = fract(uv.y + uRollen);
  vec2 e = 1.5 / uAufl;
  float innen = smoothstep(0.0, e.x, uv.x) * smoothstep(1.0, 1.0 - e.x, uv.x) * smoothstep(0.0, e.y, uv.y) * smoothstep(1.0, 1.0 - e.y, uv.y);
  // Der Strahl ist waagerecht etwas unscharf
  vec2 dx = vec2(uStrahl / uAufl.x, 0.0);
#ifdef FEIN
  // Das Bild liegt Punkt auf Punkt: gleich die volle Größe lesen. Der Weg darunter käme zum selben Ergebnis, sucht aber erst die Stufe.
  vec3 c = textureLod(tBild, uv, 0.0).rgb * 0.56 + textureLod(tBild, uv + dx, 0.0).rgb * 0.22 + textureLod(tBild, uv - dx, 0.0).rgb * 0.22;
#else
  vec3 c = textureGrad(tBild, uv, gx, gy).rgb * 0.56 + textureGrad(tBild, uv + dx, gx, gy).rgb * 0.22 + textureGrad(tBild, uv - dx, gx, gy).rgb * 0.22;
#endif
  c = pow(max(c, 0.0), vec3(2.2));
  // Zusammengefallenes Bild: nur noch ein heller Strich oder Punkt
  float koll = smoothstep(0.55, 0.04, min(uEin.x, uEin.y));
  if (koll > 0.0) {
    vec3 grob = pow(max(textureLod(tBild, vec2(clamp(uv.x, 0.0, 1.0), 0.5), 7.0).rgb, 0.0), vec3(2.2));
    c = mix(c, grob * 5.0 + uGrund * 0.8, koll);
  }
  c *= innen;
  float lum = max(c.r, max(c.g, c.b));
  // Zeilenraster: helle Stellen überstrahlen die Lücken
  float dz = length(vec2(dFdx(vUv.y), dFdy(vUv.y))) * uRaster / (1.0 - uRand);
  float prof = 0.5 + 0.5 * cos(6.2831853 * uv.y * uRaster);
  float tiefe = uRasterTiefe * (1.0 - 0.6 * clamp(lum, 0.0, 1.0)) * (1.0 - smoothstep(0.28, 0.5, dz));
  c *= (1.0 - tiefe * (1.0 - prof)) * (1.0 + tiefe * 0.45);
  // Streifenmaske der Farbröhre
  float dm = length(vec2(dFdx(vUv.x), dFdy(vUv.x))) * uMaskeN;
  vec3 mk = 0.5 + 0.5 * cos(6.2831853 * (vUv.x * uMaskeN + vec3(0.0, 0.3333, 0.6667)));
  c *= mix(vec3(1.0), mk * 1.35 + 0.3, uMaske * (1.0 - smoothstep(0.22, 0.42, dm)));
  // Brummstreifen und Flimmern
  float brumm = 1.0 - uBrumm * pow(0.5 + 0.5 * sin(6.2831853 * (uv.y * 1.1 - t * 0.17)), 6.0);
  float flimm = 1.0 + uFlimm * (0.010 * sin(t * 314.0) + 0.016 * (h11(floor(t * 50.0)) - 0.5));
  c *= brumm * flimm * uHell * uBlitz;
  // Rauschen und Schnee
  float n = h21(floor(uv * uAufl * 0.75) + floor(t * 30.0) * 17.0);
  c += (n - 0.5) * uRausch * (0.2 + lum) * innen * uHell;
  c += vec3(n) * uStoer * uStoer * 0.35 * innen * uHell;
  c = max(c, 0.0);
  // Alarm: das Bild schlägt nach Rot um
  float l2 = dot(c, vec3(0.30, 0.59, 0.11));
  c = mix(c, vec3(l2 * 2.4, l2 * 0.10, l2 * 0.05), uRot);
  // Restleuchten des Schirms
  c += uGrund * uSchwarz * (0.55 + 0.45 * innen) * uHell * min(1.0, min(uEin.x, uEin.y) * 4.0);
  // Das Bild liegt hinter dickem Glas: zum Rand hin wird es dunkler
  float kante = smoothstep(0.0, -30.0, sd);
  c *= mix(0.3, 1.0, kante) * (1.0 - 0.20 * uWoelb * dot(p, p));
  // Spiegelung im Glas
  vec3 N = normalize(vN), V = normalize(-vP);
  vec3 R = reflect(-V, N);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 sp = raum(R) * fres * uGlas * (0.8 + 0.4 * h21(floor(pw * 0.7)));
  gl_FragColor = vec4((c + sp) * frei, 1.0);
}`;

/* Platzhalter des Schirms im Bild des Gehäuses: Er hat die Form des Glases und schreibt Schwarz ohne Deckung. So weiß das
   Schlussbild für jeden Bildpunkt, wie viel davon dem Schirm gehört (siehe „Gehäuse“ in engine.js). */
export const FS_LOCH = /* glsl */`
uniform vec2 uGroesse; uniform float uEcke;
varying vec2 vUv;
float rr(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
void main(){
  if (rr((vUv - 0.5) * uGroesse, uGroesse * 0.5, uEcke) > 0.0) discard;
  gl_FragColor = vec4(0.0);
}`;

// Ein Bild unverändert übernehmen
export const FS_KOPIE = /* glsl */`
uniform sampler2D tBild;
varying vec2 vUv;
void main(){ gl_FragColor = vec4(texture2D(tBild, vUv).rgb, 1.0); }`;

/* Überstrahlen (Bloom): helle Stellen ausfiltern, in Stufen verkleinern und wieder vergrößern. Die erste Stufe hat ein Viertel
   der Bildgröße: uHalb ist dort ein Punkt des großen Bildes, die fünf Abgriffe decken so das ganze Feld von 4 × 4 Punkten. */
export const FS_HELL = /* glsl */`
uniform sampler2D tBild; uniform vec2 uHalb; uniform float uSchwelle; uniform float uKnie;
varying vec2 vUv;
vec3 hell(vec3 c){
  float br = max(c.r, max(c.g, c.b));
  float weich = clamp(br - uSchwelle + uKnie, 0.0, 2.0 * uKnie);
  weich = weich * weich / (4.0 * uKnie + 1e-4);
  return c * max(weich, br - uSchwelle) / max(br, 1e-4);
}
void main(){
  vec3 s = hell(min(texture2D(tBild, vUv).rgb, vec3(24.0))) * 4.0;
  s += hell(min(texture2D(tBild, vUv - uHalb).rgb, vec3(24.0)));
  s += hell(min(texture2D(tBild, vUv + uHalb).rgb, vec3(24.0)));
  s += hell(min(texture2D(tBild, vUv + vec2(uHalb.x, -uHalb.y)).rgb, vec3(24.0)));
  s += hell(min(texture2D(tBild, vUv - vec2(uHalb.x, -uHalb.y)).rgb, vec3(24.0)));
  gl_FragColor = vec4(s / 8.0, 1.0);
}`;

export const FS_RUNTER = /* glsl */`
uniform sampler2D tBild; uniform vec2 uHalb;
varying vec2 vUv;
void main(){
  vec3 s = texture2D(tBild, vUv).rgb * 4.0;
  s += texture2D(tBild, vUv - uHalb).rgb;
  s += texture2D(tBild, vUv + uHalb).rgb;
  s += texture2D(tBild, vUv + vec2(uHalb.x, -uHalb.y)).rgb;
  s += texture2D(tBild, vUv - vec2(uHalb.x, -uHalb.y)).rgb;
  gl_FragColor = vec4(s / 8.0, 1.0);
}`;

export const FS_HOCH = /* glsl */`
uniform sampler2D tBild; uniform sampler2D tDazu; uniform vec2 uHalb; uniform float uStreu; uniform float uAnteil;
varying vec2 vUv;
void main(){
  vec2 h = uHalb;
  vec3 s = texture2D(tBild, vUv + vec2(-h.x * 2.0, 0.0)).rgb;
  s += texture2D(tBild, vUv + vec2(-h.x, h.y)).rgb * 2.0;
  s += texture2D(tBild, vUv + vec2(0.0, h.y * 2.0)).rgb;
  s += texture2D(tBild, vUv + vec2(h.x, h.y)).rgb * 2.0;
  s += texture2D(tBild, vUv + vec2(h.x * 2.0, 0.0)).rgb;
  s += texture2D(tBild, vUv + vec2(h.x, -h.y)).rgb * 2.0;
  s += texture2D(tBild, vUv + vec2(0.0, -h.y * 2.0)).rgb;
  s += texture2D(tBild, vUv + vec2(-h.x, -h.y)).rgb * 2.0;
  gl_FragColor = vec4(s / 12.0 * uStreu + texture2D(tDazu, vUv).rgb * uAnteil, 1.0);
}`;

/* Schlussbild: wie durch eine Kamera gesehen. Überstrahlen, leichte Farbsäume am Rand, Randabschattung, Filmkorn. */
export const FS_SCHLUSS = /* glsl */`
uniform sampler2D tSzene; uniform sampler2D tBluete;
uniform float uBluete; uniform float uKorn; uniform float uVignette; uniform float uSaum; uniform float uZeit; uniform float uBelichtung;
uniform vec2 uAufl;
varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 d = vUv - 0.5;
  float r2 = dot(d, d);
  vec2 off = d * r2 * uSaum;
  vec3 c;
  c.r = texture2D(tSzene, vUv + off).r;
  c.g = texture2D(tSzene, vUv).g;
  c.b = texture2D(tSzene, vUv - off).b;
  vec3 b;
  b.r = texture2D(tBluete, vUv + off * 1.5).r;
  b.g = texture2D(tBluete, vUv).g;
  b.b = texture2D(tBluete, vUv - off * 1.5).b;
  c += b * uBluete;
  c *= 1.0 - uVignette * smoothstep(0.08, 0.62, r2);
  c = film(c * uBelichtung);
  c = pow(c, vec3(1.0 / 2.2));
  float k = h21(vUv * uAufl + fract(uZeit) * 311.0) + h21(vUv * uAufl * 0.5 + fract(uZeit * 1.7) * 173.0) - 1.0;
  c += k * uKorn * (0.35 + 0.65 * (1.0 - dot(c, vec3(0.33))));
  gl_FragColor = vec4(c, 1.0);
}`;
