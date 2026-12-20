// Le fond « Pénombre » : presque noir, sans aucun motif. Seulement quelques nuances de couleur, très grandes et très
// douces, qui glissent si lentement qu'on les remarque à peine : le fond ne paraît ni tout noir ni monotone.
// (Demandé par Isaac : un fond sobre, presque noir, pour qui trouve les autres trop présents.)
//
// Comment ça marche : sur un fond presque noir (jamais tout à fait : un soupçon de la couleur la plus sombre de la
// palette), trois grandes lueurs rondes, chacune d'une couleur de la palette. Une lueur est une tache floue plus
// grande que la moitié de l'écran : on ne voit jamais son bord, seulement un endroit un peu plus clair et teinté.
// Chacune suit sa propre boucle lente (quelques minutes pour en faire le tour), si bien que les nuances se
// mélangent et changent de place sans jamais se répéter de façon visible.
//
//  - Lancement d'un jeu (E) : les lueurs s'allument fort, grandissent, et l'écran entier s'éclaire de leur couleur.
//  - Dispersion (D) : les lueurs partent vers les bords de l'écran, puis tout s'éteint (noir absolu, finish()).

import { SHADER_HEAD } from './shaderCommon'

export const SHADE_FRAGMENT = /* glsl */ `${SHADER_HEAD}
#define GLOWS 3

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;   // 0 au centre, hauteur de l'écran = 2
  cardGlow(uv);
  float t = T * 0.045;
  float wide = R.x / R.y;                         // demi-largeur de l'écran dans ce repère

  // Le fond : presque noir, jamais tout à fait (un soupçon de la couleur sombre de la palette, et de sa lueur)
  vec3 col = BG + ramp(0.12) * 0.012 + LG * 0.004 + cardVeil();

  for (int i = 0; i < GLOWS; i++) {
    float fi = float(i);
    // Sa boucle : une courbe lente qui reste dans l'écran (chaque lueur à son rythme, partie d'un autre endroit)
    vec2 at = vec2(
      0.7 * wide * sin(t * (0.62 + 0.17 * fi) + fi * 2.1),
      0.6 * sin(t * (0.47 + 0.13 * fi) + fi * 4.3)
    );
    at *= 1.0 + D * D * 2.5;                      // dispersion : elles filent vers les bords
    float radius = (1.05 + 0.25 * fi) * (1.0 + E * 0.8);
    vec2 d = (uv - at) / radius;
    float glow = exp(-dot(d, d));                  // une tache floue : pas de bord, jamais
    // (chaque lueur, sa couleur : des plus sombres aux plus claires de la palette, de moins en moins forte)
    col += ramp(0.22 + 0.22 * fi) * glow * (0.042 - 0.008 * fi) * (1.0 + E * 5.0) * (1.0 + HALO * 0.6);
  }
  // Au lancement, l'écran entier s'éclaire
  col += ramp(0.6) * E * E * 0.22;
  o = finish(col);
}`
