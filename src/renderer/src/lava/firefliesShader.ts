// Le fond « Lucioles » : des points de lumière qui flottent et montent lentement, plus ou moins flous selon leur
// distance, comme des lumières lointaines photographiées avec un objectif qui fait le point sur l'étagère (le
// « bokeh » des photographes).
//
// Comment ça marche : 5 couches de lumières, de la plus lointaine (petits points nets, nombreux) à la plus proche
// (grands disques doux et pâles). Chaque couche est une grille : une case sur deux ou trois a sa lumière, posée au
// hasard dans la case et jamais trop près du bord (pour qu'aucun disque ne soit coupé). Comme dans un vrai objectif,
// un disque flou a un bord un peu plus clair que son centre. Chaque lumière respire doucement (elle s'allume et
// s'atténue à son rythme).
//
//  - Lancement d'un jeu (E) : de nouvelles lumières s'allument, toutes brillent plus fort et l'écran s'éclaire.
//  - Dispersion (D) : les lumières filent vers les bords de l'écran, puis tout s'éteint.

import { SHADER_HEAD } from './shaderCommon'

export const FIREFLIES_FRAGMENT = /* glsl */ `${SHADER_HEAD}
#define LAYERS 5

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  float px = 2.0 / R.y;
  cardGlow(uv);
  vec3 col = BG + LG * 0.012 + cardVeil();
  // Une brume très légère, plus claire en bas : la lumière vient de là
  col += ramp(0.45) * 0.03 * smoothstep(1.3, -1.1, uv.y);

  for (int i = 0; i < LAYERS; i++) {
    float fi = float(i);
    float near = fi / float(LAYERS - 1);                  // 0 = au loin, 1 = tout près
    float cells = mix(7.5, 2.1, near);                    // cases par hauteur d'écran
    // Elles montent lentement (les proches plus vite : effet de profondeur) en se balançant
    vec2 drift = vec2(0.25 * sin(T * 0.05 + fi * 1.7), T * mix(0.018, 0.05, near));
    // Dispersion : on fonce dans les lumières (chaque couche grossit depuis le centre, les proches plus vite),
    // si bien qu'elles filent vers les bords de l'écran
    vec2 p = uv / (1.0 + D * D * mix(2.0, 6.0, near));
    vec2 g = (p - drift) * cells + fi * 17.3;
    vec2 cell = floor(g);
    float seed = h2(cell + fi * 7.1);
    // Combien de cases ont une lumière : peu, et en petits groupes (un « nuage » lent décide où il y en a plus),
    // comme de vraies lumières, jamais réparties régulièrement. Au lancement, d'autres s'allument.
    float crowd = noise(cell * 0.22 + fi * 5.0 + T * 0.01);
    float need = mix(0.86, 0.9, near) - 0.3 * (crowd - 0.5) - E * 0.45;
    float lit = smoothstep(need, need + 0.06, seed);
    if (lit <= 0.0) continue;
    // Taille de la lumière, en « tailles de case » (chacune ± 30 %), et sa force : beaucoup de lumières faibles,
    // quelques-unes bien claires
    float radius = mix(0.06, 0.26, near) * (0.7 + 0.6 * h2(cell + 2.9));
    float blur = mix(px * cells * 1.5, radius * 0.55, near * near);   // au loin : net ; tout près : très flou
    float strength = 0.4 + 1.6 * pow(h2(cell + 6.6), 3.0);
    // (place dans la case : jamais trop près du bord, halo compris, sinon il serait coupé net)
    vec2 at = (vec2(h2(cell + 1.7), h2(cell + 9.1)) - 0.5) * (1.0 - 2.0 * max(radius, 0.2) - 0.05);
    float d = length(fract(g) - 0.5 - at);
    float disc = smoothstep(radius, radius - blur, d);
    // Le bord du disque, un peu plus clair (seulement pour les lumières floues, celles de près)
    float rim = smoothstep(radius - blur * 1.2, radius - blur * 0.35, d) * disc * near;
    float breathe = 0.6 + 0.4 * sin(T * (0.25 + 0.35 * seed) + seed * 31.0);
    float heat = mix(0.35, 1.0, h2(cell + 4.4));
    // (les lumières proches, plus grandes, sont plus pâles : la même lumière étalée sur un plus grand disque)
    float light = (disc * 0.55 + rim * 0.35) * mix(0.55, 0.16, near) * breathe * lit * strength;
    col += ramp(heat) * light * (1.0 + E * 1.6) * (1.0 + HALO * 0.6);
    // Un petit halo autour des points lointains (ils scintillent dans l'air)
    col += ramp(heat) * exp(-d * d / (radius * radius * 2.25)) * 0.06 * (1.0 - near) * breathe * lit * strength;
  }
  // Au lancement, l'air lui-même s'illumine
  col += ramp(0.7) * E * E * 0.1;
  o = finish(col);
}`
