// Le fond « Encre » : des volutes de couleur qui se mélangent lentement, comme de l'encre versée dans l'eau.
// Pas de formes posées quelque part (ni haut, ni bas) : tout l'écran est un seul fluide qui coule.
//
// Comment ça marche : un « bruit » (des nuages calculés, `fbm`) donne une valeur à chaque endroit. L'astuce qui
// fait le fluide : on ne lit pas ce bruit tout droit, on le lit à un endroit DÉCALÉ par un autre bruit, lui-même
// décalé par un troisième (« domain warping »). Les nuages se tordent alors en volutes et en filaments.
// Pour que l'encre ait du VOLUME (et pas l'air d'une tache floue) : on regarde de combien la valeur change d'un
// pixel au suivant (`dFdx` / `dFdy`, donné gratuitement par la carte graphique). Ça donne la pente de la « surface »
// de l'encre : éclairée d'en haut à gauche, elle a des plis clairs et des creux sombres, et de fins reflets.
//
//  - Lancement d'un jeu (E) : l'encre s'épaissit, s'illumine et remplit tout l'écran.
//  - Dispersion (D) : un trou noir s'ouvre au centre et pousse l'encre vers les bords, puis tout s'éteint.

import { SHADER_HEAD } from './shaderCommon'

export const INK_FRAGMENT = /* glsl */ `${SHADER_HEAD}
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Bruit doux : des valeurs au hasard sur une grille, fondues entre elles
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Nuages : des couches de bruit de plus en plus fines (chacune tournée, pour ne pas voir la grille)
float fbm(vec2 p, int octaves) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    v += a * noise(p);
    p = m * p * 2.03 + 17.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  cardGlow(uv);
  float t = T * 0.045;
  // (étiré en largeur : le fluide coule plutôt de côté. Dispersion : on « zoome » vers le centre, donc tout ce qui
  // est dessiné glisse vers les bords)
  vec2 p = uv * vec2(0.42, 0.68) * (1.0 - 0.45 * D * D);
  // Le fluide : trois lectures du bruit, chacune décalée par la précédente. Les deux premières, grossières, donnent
  // le courant ; la dernière, plus fine (6 couches), donne les filaments.
  vec2 q = vec2(fbm(p + vec2(0.0, t), 4), fbm(p + vec2(5.2, 1.3) - t, 4));
  vec2 r = vec2(fbm(p + 1.8 * q + vec2(1.7, 9.2) + t * 1.3, 4), fbm(p + 1.8 * q + vec2(8.3, 2.8) - t * 1.1, 4));
  float v = fbm(p + 2.0 * r + vec2(t * 0.6, 0.0), 6);

  // Épaisseur de l'encre : à peu près la moitié de l'écran reste de l'eau sombre (le fond ne doit pas prendre
  // toute la place derrière l'étagère)
  float ink = smoothstep(0.47 - 0.35 * E, 0.7 - 0.3 * E, v);

  // Le volume : la pente de l'encre (d'un pixel à l'autre, ramenée à la taille de l'écran), transformée en lumière
  vec2 slope = vec2(dFdx(v), dFdy(v)) * R.y * 0.22;
  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 sun = normalize(vec3(-0.5, 0.55, 0.65));
  float lit = clamp(dot(n, sun) * 1.25 - 0.15, 0.0, 1.0);    // plis tournés vers la lumière : plus clairs
  float shine = pow(clamp(dot(reflect(-sun, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 18.0);   // fins reflets

  // Couleur : sombre au bord des volutes, claire en leur cœur, et elle varie d'une volute à l'autre
  float heat = clamp(2.4 * (v - 0.45) + 1.1 * (r.y - 0.4), 0.0, 1.0);
  // Les creux à l'ombre prennent la couleur plus sombre de la palette, au lieu d'assombrir la claire (un jaune
  // assombri devient du brun : l'encre paraissait sale)
  vec3 c = ramp(heat * (0.45 + 0.65 * lit));
  vec3 col = BG + LG * 0.012 + cardVeil();
  col += c * ink * (0.07 + 0.36 * lit * lit) * (1.0 + E * 1.3) * (1.0 + HALO * 0.6);
  col += mix(c, vec3(1.0), 0.4) * shine * ink * 0.12 * (1.0 + E);
  // Le bord de l'encre, là où elle s'étire en voile très fin : la lumière le traverse, il s'éclaire
  col += ramp(min(heat + 0.3, 1.0)) * pow(ink * (1.0 - ink) * 4.0, 3.0) * 0.07;
  // Un voile très léger partout : l'eau est teintée, jamais d'un noir « vide »
  col += ramp(0.3) * 0.022 * v;

  // Dispersion : le noir s'ouvre au centre et grandit jusqu'aux coins
  float hole = smoothstep(D * D * 3.4 - 0.7, D * D * 3.4, length(uv));
  col *= hole;
  o = finish(col);
}`
