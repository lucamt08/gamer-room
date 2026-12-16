// Le fond « Encre » : des volutes de couleur qui se mélangent lentement, comme de l'encre versée dans l'eau.
// Pas de formes posées quelque part (ni haut, ni bas) : tout l'écran est un seul fluide qui coule.
//
// Comment ça marche : un « bruit » (des nuages calculés, `fbm`) donne une valeur à chaque endroit. L'astuce qui
// fait le fluide : on ne lit pas ce bruit tout droit, on le lit à un endroit DÉCALÉ par un autre bruit, lui-même
// décalé par un troisième (« domain warping »). Les nuages se tordent alors en volutes et en filaments.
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

// Nuages : 4 couches de bruit, de plus en plus fines (chacune tournée, pour ne pas voir la grille)
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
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
  vec2 p = uv * vec2(0.4, 0.66) * (1.0 - 0.45 * D * D);
  // Le fluide : trois lectures du bruit, chacune décalée par la précédente (décalage modéré : au-delà, le fluide
  // s'enroule en « yeux » et en visages)
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 1.7 * q + vec2(1.7, 9.2) + t * 1.3), fbm(p + 1.7 * q + vec2(8.3, 2.8) - t * 1.1));
  float v = fbm(p + 1.9 * r + vec2(t * 0.6, 0.0));

  // Épaisseur de l'encre : de grandes zones restent noires (le fond ne doit pas prendre toute la place)
  float ink = smoothstep(0.4 - 0.3 * E, 0.7 - 0.25 * E, v);
  // Veines : de fins fils plus clairs qui suivent les plis du fluide, comme l'encre qui s'étire
  float veins = pow(0.5 + 0.5 * sin(v * 34.0 + r.x * 7.0), 5.0) * ink;
  // Couleur : sombre au bord des volutes, claire en leur cœur, et elle varie d'une volute à l'autre
  float heat = clamp(2.6 * (v - 0.4) + 1.1 * (r.y - 0.45), 0.0, 1.0);
  vec3 col = BG + LG * 0.012 + cardVeil();
  col += ramp(heat) * (0.38 * ink + 0.3 * veins) * (1.0 + E * 1.3) * (1.0 + HALO * 0.6);
  // Un voile très léger partout : l'eau est teintée, jamais d'un noir « vide »
  col += ramp(0.3) * 0.025 * v;

  // Dispersion : le noir s'ouvre au centre et grandit jusqu'aux coins
  float hole = smoothstep(D * D * 3.4 - 0.7, D * D * 3.4, length(uv));
  col *= hole;
  o = finish(col);
}`
