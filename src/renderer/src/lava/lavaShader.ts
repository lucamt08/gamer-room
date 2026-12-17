// Le dessin de la lampe à lave, exécuté par la carte graphique pour chaque pixel (« shader » GLSL, WebGL2).
//
// Comment ça marche (« raymarching ») : pour chaque pixel, on lance un rayon depuis la caméra et on avance
// pas à pas jusqu'à toucher une goutte. Chaque goutte est décrite par une formule de distance :
//  - une goutte = un amas de 3 boules de cire (« lobes ») qui bougent, gonflent et s'écartent : forme molle et
//    irrégulière qui se déforme sans arrêt ;
//  - un amas de lave au fond (au-dessus de l'ampoule) et un autre collé en haut ; les gouttes naissent de l'amas du
//    bas, MONTENT lentement et vont se fondre dans celui du haut, à l'infini ;
//  - les formes proches fusionnent en douceur (« smooth min ») : quand deux lobes s'éloignent, un pont de cire
//    les relie un moment ;
//  - l'espace est tordu (warp) : la surface ondule et se tord lentement.
//
// La lumière, comme dans une vraie lampe à lave : toute la cire est la même matière. C'est l'AMPOULE, fixe, en bas
// au centre, qui la chauffe et l'éclaire. Une goutte près de l'ampoule est incandescente (la couleur la plus chaude
// de la palette, très lumineuse) ; en montant elle se refroidit (couleurs plus froides, plus sombres).
// La couleur dépend donc de la POSITION de la goutte par rapport à l'ampoule, jamais de « quelle goutte c'est ».
// En plus : le côté tourné vers l'ampoule est plus éclairé, le centre de la goutte (cire épaisse) plus lumineux,
// une fine lueur autour des gouttes, et la lueur du verre de la lampe (LG) sur les bords.
//
// La lueur du jeu choisi (hub seulement, voir lavaLink.ts) : derrière la carte du centre de l'étagère, le liquide
// s'éclaire aux couleurs de la jaquette, et les gouttes qui passent par là prennent cette couleur. C'est la lave qui
// fait la lueur (avant : une image floue collée derrière la carte) : la carte a l'air d'être DANS la lampe.

export const LAVA_VERTEX = /* glsl */ `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`

/**
 * Le dessin existe en deux versions (voir backgroundStyles.ts) :
 *  - « Lampe à lave » (`pools` = true) : les deux amas, en bas et en haut, d'où naissent et où finissent les gouttes ;
 *  - « Bulles » (`pools` = false) : PAS d'amas. Les gouttes, plus nombreuses, entrent par le bas de l'écran et
 *    sortent par le haut : rien ne reste collé en haut et en bas de l'écran.
 */
const lavaFragment = (pools: boolean): string => /* glsl */ `#version 300 es
precision highp float;
#define POOLS ${pools ? 1 : 0}
#define N ${pools ? 6 : 8}
uniform vec2 R;      // taille du dessin (pixels)
uniform float T;     // temps de la lave (secondes, accéléré ou ralenti)
uniform float E;     // énergie au lancement d'un jeu (0 → 1)
uniform float D;     // dispersion à la fin de l'animation de lancement (0 → 1) : la lave part vers les bords, tout devient noir
uniform float TA;    // force de la teinte du jeu choisi (0 = aucune)
uniform vec3 C0, C1, C2, C3; // couleurs de la cire, de la plus froide (loin de l'ampoule) à la plus chaude
uniform vec3 BG, TINT;
uniform vec3 LG;     // lueur du verre de la lampe (ex. bleu-violet sur une lampe orange)
uniform vec4 HP;     // carte du jeu choisi : centre (x, y) et demi-taille (z, w), dans le repère de l'écran (uv)
uniform vec3 HC;     // couleur de sa jaquette
uniform float HA;    // force de la lueur derrière elle (0 = aucune)
out vec4 o;

// De grosses gouttes (N : 6, ou 8 sans les amas). Chacune est un amas de 3 « lobes » de cire (des boules) qui gonflent, se déplacent
// lentement autour du centre et s'écartent parfois jusqu'à presque se séparer : la forme est molle et irrégulière,
// jamais une simple goutte d'eau.
#define L 3
vec3 LP[N * L]; float LR[N * L]; float LK[N];
const float K = 0.75;                         // fusion entre deux gouttes qui se rencontrent
const vec3 BULB = vec3(0.0, -3.3, 0.6);       // l'ampoule : fixe, juste sous le bas de l'écran, au centre
// Trajet d'une goutte : de y = -3.2 (dans l'amas du bas) à +3.2 (dans celui du haut). Sans les amas, un peu plus
// long : la goutte doit être entièrement sortie de l'écran avant de repartir d'en bas.
const float SPAN = ${pools ? '6.4' : '8.4'};
const float POOL_K = 0.5;                     // fusion goutte ↔ amas : une goutte s'étire puis se détache

float HALO;   // part de « couleur de la jaquette » pour le pixel en cours (calculée dans main)

float h(float n) { return fract(sin(n) * 43758.5453); }
float smin(float a, float b, float k) { float q = max(k - abs(a - b), 0.0) / k; return min(a, b) - q * q * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }

// Centre d'une goutte : elle MONTE seulement, lentement, en dérivant un peu sur les côtés. Elle naît DANS l'amas du
// bas (la surface gonfle, puis la goutte se détache), et finit DANS l'amas du haut où elle se fond. Elle repart
// alors du fond de l'amas du bas : caché dans la masse, on ne la voit jamais sauter.
vec3 center(float fi, float t, float asp) {
  float h1 = h(fi * 3.1 + 1.0), h2 = h(fi * 5.7 + 7.3), h3 = h(fi * 2.3 + 13.1), h4 = h(fi * 7.9 + 21.7);
  float speed = 0.11 + 0.06 * h2;
  float y = mod(t * speed + h3 * SPAN, SPAN) - SPAN * 0.5;
  float x = (h1 * 2.0 - 1.0) * 1.5 * asp + 0.5 * sin(t * 0.045 * (1.0 + h2) + h3 * 9.0);
  float z = (h4 - 0.5) * 1.0 + 0.25 * sin(t * 0.04 + h1 * 7.0);   // reste dans l'épaisseur des amas
  return vec3(x, y, z);
}

// Le liquide déforme la cire : la surface ondule et se tord lentement (formes irrégulières)
vec3 warp(vec3 p) {
  p += 0.14 * sin(p.yzx * 1.9 + vec3(0.0, 1.7, 3.1) + T * 0.23);
  p += 0.05 * sin(p.zxy * 4.1 - T * 0.37);
  return p;
}

// Les deux amas de lave : au fond de la lampe (au-dessus de l'ampoule) et collé en haut. Leur surface ondule
// lentement. Ils ont une épaisseur limitée vers l'avant et l'arrière (|z| < 1.1) : ce sont des masses, pas un sol.
float pools(vec3 p) {
  float waveBottom = 0.1 * sin(p.x * 1.1 + T * 0.17) + 0.06 * sin(p.x * 2.6 - T * 0.23 + p.z * 1.3);
  float waveTop = 0.09 * sin(p.x * 0.9 - T * 0.13 + 2.0) + 0.05 * sin(p.x * 2.2 + T * 0.19 - p.z);
  // (dispersion : l'amas du bas s'enfonce sous l'écran, celui du haut s'en va au-dessus)
  float away = D * D * 4.5;
  float bottom = p.y - (-1.9 - away + waveBottom);
  float top = (1.95 + away + waveTop) - p.y;
  float depth = abs(p.z) - 1.1;
  return min(smax(bottom, depth, 0.4), smax(top, depth, 0.4));
}

// Les gouttes seules (sans les amas) ; p est déjà tordu par warp()
float blobs(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < N; i++) {
    // Les lobes d'une même goutte fusionnent fort entre eux (une seule masse molle)…
    float g = 1e9;
    for (int j = 0; j < L; j++) g = smin(g, length(p - LP[i * L + j]) - LR[i * L + j], LK[i]);
    // …et deux gouttes qui se rencontrent fusionnent aussi
    d = smin(d, g, K);
  }
  return d;
}

float map(vec3 p) {
  p = warp(p);
  // Les gouttes + les amas (formule un peu approximative à cause des vagues : ×0.9 pour avancer prudemment)
#if POOLS == 1
  return smin(blobs(p), pools(p) * 0.9, POOL_K);
#else
  return blobs(p);
#endif
}

// Chaleur reçue de l'ampoule à un endroit (1 = tout près, 0 = loin). La chaleur monte surtout verticalement :
// on compte moins l'écart sur les côtés.
float heatAt(vec3 p) {
  vec3 d = (p - BULB) * vec3(0.35, 1.0, 0.8);
  return exp(-dot(d, d) * 0.12);
}

// Couleur de la cire selon sa chaleur : C0 (froide) → C1 → C2 → C3 (la plus chaude)
vec3 waxColor(float heat) {
  float x = clamp(heat, 0.0, 1.0) * 3.0;
  vec3 c = x < 1.0 ? mix(C0, C1, x) : x < 2.0 ? mix(C1, C2, x - 1.0) : mix(C2, C3, x - 2.0);
  c = mix(c, TINT, TA);
  return mix(c, HC, HALO);   // près de la carte du jeu choisi : la cire prend la couleur de la jaquette
}

// ---------- La paroi de verre de la lampe (on est À L'INTÉRIEUR) ----------
// Un cylindre vertical autour de nous (axe au centre de la lave), un peu plus large en bas qu'en haut, comme le
// vase d'une vraie lampe. On en voit la moitié du fond : sa courbure se lit dans ses reflets.
const float GLASS_R = 6.4;        // rayon de la lampe (la caméra est à 6 du centre : juste à l'intérieur)
const float GLASS_TAPER = 0.045;  // évasement : plus large en bas

// Reflet des gouttes dans le verre : on relance un rayon depuis la paroi et on regarde ce qu'il touche.
// Seulement les gouttes : les amas sont des couches plates qui, vues de derrière, feraient des « murs » étranges
// (leur lueur est déjà dans le reflet général). Version simplifiée : la couleur selon la chaleur, c'est un reflet.
vec3 reflectLava(vec3 p, vec3 r) {
  float t = 0.1;
  for (int s = 0; s < 40; s++) {
    vec3 q = p + r * t;
    float d = blobs(warp(q));
    if (d < 0.02) {
      float hq = heatAt(q);
      return waxColor(hq) * (0.3 + 1.9 * hq);
    }
    t += max(d * 0.8, 0.04);
    if (t > 15.0) break;
  }
  return vec3(0.0);
}

// Couleur de la paroi touchée par le rayon (rd) ; donne aussi le point touché, la direction du reflet et la force
// du reflet (Fresnel), pour y ajouter le reflet de la lave dans main().
vec3 glassWall(vec3 ro, vec3 rd, out vec3 wp, out vec3 rf, out float fres) {
  // Où le rayon touche la paroi (deux passes pour tenir compte de l'évasement)
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), t = 0.0, r = GLASS_R;
  for (int k = 0; k < 2; k++) {
    float c = dot(ro.xz, ro.xz) - r * r;
    t = (-b + sqrt(max(b * b - a * c, 0.0))) / max(a, 1e-4);
    r = GLASS_R * (1.0 - GLASS_TAPER * (ro.y + rd.y * t));
  }
  wp = ro + rd * t;
  float ang = atan(wp.x, -wp.z);                  // angle autour de la lampe (0 = droit devant)
  vec3 n = normalize(vec3(-wp.x, -GLASS_TAPER * r, -wp.z));   // vers l'intérieur
  // Le verre n'est jamais parfait : de très légères ondulations font vivre les reflets
  n.xz += 0.0022 * vec2(sin(wp.y * 2.3 + ang * 7.0), cos(wp.y * 1.7 - ang * 5.0));
  n = normalize(n);
  float ndv = abs(dot(n, -rd));
  // Plus on regarde le verre de biais (sur les côtés), plus il reflète (effet de Fresnel, accentué) :
  // au centre on voit à travers, sur les côtés on voit surtout le reflet
  fres = mix(0.06, 0.75, smoothstep(0.985, 0.72, ndv));
  rf = reflect(rd, n);

  // Lueur générale de l'intérieur reflétée (le reflet précis de la lave est ajouté dans main)
  vec3 inside = waxColor(0.95) * 0.5 * smoothstep(0.1, -0.45, rf.y) + waxColor(0.12) * 0.2 * smoothstep(-0.1, 0.45, rf.y);
  vec3 col = inside * fres * 0.12;

  // La lumière de l'ampoule sur le bas de la paroi
  col += waxColor(0.9) * 0.045 * exp(-pow((wp.y + 2.4) * 1.1, 2.0)) * (0.55 + 0.45 * cos(ang * 1.5));


  // Dehors, à travers le verre : la pièce dans le noir, quelques lumières floues au loin
  vec2 g = vec2(ang * 5.0, wp.y * 1.1 + 0.3);
  vec2 cell = floor(g);
  vec2 spot = vec2(h(dot(cell, vec2(4.1, 9.7))), h(dot(cell, vec2(7.3, 2.9)))) - 0.5;
  float bokeh = smoothstep(0.2, 0.02, length(fract(g) - 0.5 - spot * 0.5));
  bokeh *= step(0.8, h(dot(cell, vec2(1.9, 5.3))));
  vec3 bokehColor = mix(vec3(1.0, 0.7, 0.4), vec3(0.5, 0.6, 1.0), h(dot(cell, vec2(3.7, 1.1))));
  col += bokehColor * bokeh * 0.015 * (1.0 - fres);

  // Le liquide entre nous et la paroi assombrit et teinte ce qu'on voit au loin
  return col * 0.6 + LG * 0.006 * (1.0 - fres);
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

vec3 shade(vec3 p, vec3 rd) {
  vec3 n = normalAt(p), v = -rd;
  float heat = heatAt(p);
  vec3 base = waxColor(heat);
  float facing = max(dot(n, v), 0.0);
  float rim = 1.0 - facing;
  float toBulb = dot(n, normalize(BULB - p)) * 0.5 + 0.5;   // côté tourné vers l'ampoule
  float light = (0.3 + 1.9 * heat) * mix(0.65, 1.25, toBulb) * mix(0.8, 1.25, pow(facing, 1.5));
  light = light * (1.0 + HALO * 0.2) + HALO * 0.1;   // la goutte s'éclaire en passant derrière la carte
  vec3 col = base * light * (1.0 + E * 0.8);
  // Cire la plus chaude, au centre de la goutte : incandescente (jaune très clair)
  col = mix(col, vec3(2.2, 1.9, 1.3), pow(facing, 6.0) * heat * 0.45);
  col += base * pow(rim, 2.2) * 0.5 * (0.4 + heat);  // bord saturé : la lumière traverse la cire
  col += LG * pow(rim, 3.0) * 0.45;                  // reflet du verre de la lampe sur les bords
  vec3 r = reflect(rd, n);
  vec3 lamp = normalize(vec3(-0.5, 0.8, 0.6));
  float spec = pow(max(dot(r, lamp), 0.0), 140.0);
  col += vec3(1.0, 0.95, 0.9) * spec * 0.35;          // surface brillante, reflets discrets
#if POOLS == 0
  // « Bulles » seulement : le reflet large et doux de cette même lumière, la cire a l'air lisse et mouillée
  // (sans lui, elle faisait un peu « plastique mat »). Il glisse sur la goutte quand elle tourne.
  // La « Lampe à lave » n'en a pas : elle reste exactement le fond d'origine.
  float sheen = smoothstep(0.6, 0.95, dot(r, lamp));
  col += mix(base, vec3(1.0), 0.55) * sheen * sheen * 0.13 * (0.35 + 0.65 * facing);
#endif
  return col;
}

void main() {
  float asp = R.x / R.y;
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  // Lueur du jeu choisi : forte derrière la carte, elle s'efface en s'éloignant (ovale, à la forme de la carte)
  vec2 toCard = (uv - HP.xy) / max(HP.zw, vec2(1e-3));
  float cardDist = dot(toCard, toCard);
  HALO = HA * 0.5 * exp(-cardDist * 0.45);   // (douce : plus forte, elle faisait « discothèque »)
  for (int i = 0; i < N; i++) {
    float fi = float(i);
    vec3 c = center(fi, T, asp);
    // Dispersion (fin du lancement) : chaque goutte file tout droit vers le bord le plus proche d'elle, de plus en
    // plus vite, jusqu'à sortir de l'écran
    vec2 dir = normalize(c.xy + (vec2(h(fi * 1.3 + 4.0), h(fi * 2.9 + 8.0)) - 0.5) * 0.6 + vec2(1e-3));
    c.xy += dir * D * D * 9.0;
    // (au lancement d'un jeu, E monte vers 1 : les gouttes grossissent et finissent par envahir tout l'écran)
    float size = (0.55 + 0.3 * h(fi * 7.9 + 21.7)) * (1.0 + 1.3 * E * E);   // taille de la goutte
    LK[i] = size * 0.9;
    for (int j = 0; j < L; j++) {
      float fj = float(j), seed = fi * 7.13 + fj * 3.71;
      // Chaque lobe tourne lentement autour du centre, s'en éloigne et s'en rapproche, gonfle et dégonfle
      float a = T * (0.12 + 0.1 * h(seed)) + fj * 2.094 + h(seed + 1.0) * 6.283;
      float spread = size * (0.3 + 0.45 * (0.5 + 0.5 * sin(T * (0.08 + 0.07 * h(seed + 2.0)) + seed)));
      vec3 offset = vec3(cos(a), sin(a * 0.8 + seed) * 1.3, sin(a * 0.6 + 1.0)) * spread;
      LP[i * L + j] = c + offset;
      LR[i * L + j] = size * (0.45 + 0.17 * sin(T * (0.2 + 0.15 * h(seed + 3.0)) + seed * 2.0));
    }
  }
  vec3 ro = vec3(0.0, 0.0, 6.0), rd = normalize(vec3(uv, -3.0));
  float px = 2.0 / (3.0 * R.y);   // largeur d'un pixel (vue depuis la caméra, à 1 unité de distance)
  float t = 3.0, dmin = 1e9, tmin = 0.0;
  bool hit = false;
  for (int s = 0; s < 110; s++) {
    float d = map(ro + rd * t);
    if (d < dmin) { dmin = d; tmin = t; }
    // « Touché » seulement si le rayon passe à moins d'un quart de pixel de la surface : avant, le seuil faisait
    // plus de 2 pixels, et tout pixel proche du bord devenait d'un coup de la lave (bords en escalier)
    if (d < 0.25 * px * t) { hit = true; break; }
    t += d * 0.7;
    if (t > 10.0) break;
  }
  // Fond : presque noir, avec la lueur du verre de la lampe en bas et une fine lueur autour des gouttes
  vec2 q = gl_FragCoord.xy / R;
  vec3 wallP, wallR;
  float wallF;
  vec3 wall = glassWall(ro, rd, wallP, wallR, wallF);
  // Le reflet de la lave dans le verre (seulement là où le verre reflète assez, et où aucune goutte ne le cache)
  float reflectWeight = smoothstep(0.1, 0.35, wallF);   // le reflet apparaît en douceur vers les côtés
  if (!hit && reflectWeight > 0.0) wall += reflectLava(wallP, wallR) * wallF * 0.45 * reflectWeight;
  vec3 bg = BG + wall + LG * 0.018 * smoothstep(0.45, 0.0, q.y) * exp(-pow((q.x - 0.5) * 1.4, 2.0));
  vec3 near = ro + rd * tmin;
  float heatNear = heatAt(near);
  float dm = max(dmin, 0.0);
  bg += waxColor(heatNear) * (0.3 + 1.6 * heatNear) * (0.2 * exp(-dm * 10.0) + 0.04 * exp(-dm * 2.5)) * (1.0 + E * 0.8);
  // Le liquide de la lampe, éclairé par l'ampoule : une lueur douce qui monte du bas
  float heatLiquid = heatAt(vec3(uv * 2.0, 0.0));
  bg += waxColor(heatLiquid) * heatLiquid * 0.035 + LG * 0.004;
  // Le liquide autour de la carte du jeu choisi : éclairé aux couleurs de sa jaquette (un cœur + un grand voile)
  bg += HC * HA * (0.13 * exp(-cardDist * 0.5) + 0.045 * exp(-cardDist * 0.12));
  // Minuscules particules en suspension (comme dans une vraie lampe), éclairées selon leur hauteur
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    vec2 g = uv * (9.0 + fl * 7.0) + vec2(fl * 3.7, 0.0);
    float column = floor(g.x);
    g.y -= T * (0.5 + 0.5 * h(column * 1.7 + fl * 5.0)) * (1.0 + fl * 0.4);   // chaque colonne monte à sa vitesse
    vec2 cell = floor(g);
    vec2 jitter = vec2(h(dot(cell, vec2(12.1, 7.7)) + fl), h(dot(cell, vec2(3.3, 19.1)) + fl)) - 0.5;
    jitter.x = jitter.x * 0.5 + 0.22 * sin(T * 0.7 + cell.y * 1.9 + column);  // petite ondulation
    float spark = smoothstep(0.06, 0.0, length(fract(g) - 0.5 - jitter * vec2(1.0, 0.7)));
    spark *= step(0.82, h(dot(cell, vec2(5.9, 1.3)) + fl * 9.0));   // seulement quelques cases ont une particule
    float sh = heatAt(vec3(uv * 2.0, 0.0));
    bg += waxColor(sh) * spark * (0.15 + 1.2 * sh) * 0.5;
  }
  vec3 col = bg;
  if (hit) col = shade(ro + rd * t, rd);
  else {
    // Bords lisses ET nets : la part du pixel couverte par la goutte, d'après la distance où le rayon l'a frôlée
    // (en pixels). Le fondu fait 1 pixel de large : pas d'escalier, pas de flou.
    float cover = clamp(1.0 - dmin / (px * tmin), 0.0, 1.0);
    if (cover > 0.0) col = mix(bg, shade(near, rd), cover * cover * (3.0 - 2.0 * cover));
  }
  float vignette = smoothstep(1.4, 0.3, length((q - 0.5) * vec2(asp * 0.7, 1.0)));
  col *= mix(0.35, 1.0, vignette);
  // Les zones très lumineuses s'adoucissent au lieu d'être coupées, SANS changer la teinte (couleurs vives)
  float peak = max(col.r, max(col.g, col.b));
  col *= (1.0 - exp(-peak * 2.4)) / max(peak, 1e-4);
  // Dispersion : la lueur, les particules et le verre s'éteignent aussi (noir absolu à la fin, grain compris)
  float lightsOn = 1.0 - smoothstep(0.45, 1.0, D);
  col *= lightsOn;
  col += (h(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) - 0.5) * 2.0 / 255.0 * lightsOn; // grain : évite les bandes
  col = max(col, 0.0);
  o = vec4(col, 1.0);
}`

export const LAVA_FRAGMENT = lavaFragment(true)
export const BUBBLES_FRAGMENT = lavaFragment(false)
