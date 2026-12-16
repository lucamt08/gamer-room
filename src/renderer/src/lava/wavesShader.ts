// Le fond « Ondes » : des rubans de lumière qui ondulent lentement en travers de l'écran, comme de la soie dans
// l'eau. Rien n'est collé en haut ni en bas de l'écran : les rubans passent derrière l'étagère et la traversent.
//
// Comment ça marche : pour chaque pixel, on regarde à quelle distance il est de la ligne de chaque ruban (une
// somme de vagues, donc une courbe qui change sans arrêt). Près de la ligne : le ruban, lumineux ; un peu plus
// loin : son halo. Chaque ruban s'épaissit et s'affine le long de sa longueur, comme un ruban qui se tord.
//
//  - Lancement d'un jeu (E) : les vagues grandissent et les rubans s'épaississent jusqu'à remplir l'écran.
//  - Dispersion (D) : les rubans du haut partent vers le haut, ceux du bas vers le bas, et tout s'éteint.

import { SHADER_HEAD } from './shaderCommon'

export const WAVES_FRAGMENT = /* glsl */ `${SHADER_HEAD}
#define RIBBONS 6

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  cardGlow(uv);
  vec3 col = BG + LG * 0.012 + cardVeil();

  for (int i = 0; i < RIBBONS; i++) {
    float fi = float(i);
    float h1 = h(fi * 3.1 + 1.0), h2 = h(fi * 5.7 + 7.3), h3 = h(fi * 2.3 + 13.1);
    // Hauteur du ruban : répartis du bas vers le haut de l'écran, chacun dérive lentement
    float home = (fi + 0.5) / float(RIBBONS) * 2.0 - 1.0;
    float y = home * 0.72 + 0.14 * sin(T * 0.05 * (1.0 + h2) + h3 * 6.28);
    // La ligne du ruban : deux grandes vagues lentes + un frisson
    float amp = (0.15 + 0.13 * h2) * (1.0 + E * 0.9);
    y += amp * sin(uv.x * (0.7 + 0.5 * h3) + T * (0.10 + 0.08 * h1) + h2 * 6.28);
    y += amp * 0.45 * sin(uv.x * (1.7 + 0.9 * h1) - T * (0.13 + 0.06 * h3) + h1 * 9.0);
    y += 0.025 * sin(uv.x * 4.3 + T * 0.3 + fi);
    // Dispersion : chaque ruban file vers le bord (haut ou bas) le plus proche de lui
    y += sign(home) * D * D * 2.8;

    // Épaisseur : le ruban se tord (fin quand on le voit par la tranche), et gonfle au lancement
    float twist = sin(uv.x * (0.9 + 0.6 * h2) + T * (0.07 + 0.05 * h3) + h3 * 12.0);
    float width = (0.03 + 0.045 * h3) * (0.22 + 0.78 * abs(twist)) * (1.0 + 4.5 * E * E);
    float d = uv.y - y;
    float a = d / width;
    float body = exp(-a * a);                                  // le ruban
    float edge = exp(-pow((abs(a) - 0.85) * 3.2, 2.0));        // son bord, un peu plus clair (tissu fin)
    float glow = exp(-abs(d) * 4.5);                           // son halo dans le liquide

    // Couleur : elle change lentement le long du ruban ; un côté du ruban est plus clair (la soie accroche la lumière)
    float heat = 0.5 + 0.5 * sin(uv.x * 0.55 + T * 0.04 + fi * 1.9);
    heat = mix(heat, 1.0, 0.25 * h1);
    // (twist * 4 et non son signe : le côté clair change de bord EN DOUCEUR quand le ruban se retourne, sans trait net)
    float silk = 0.7 + 0.3 * clamp(a, -1.0, 1.0) * clamp(twist * 4.0, -1.0, 1.0);
    vec3 c = ramp(heat);
    float light = (0.34 * body * silk + 0.16 * edge * abs(twist) + 0.05 * glow) * (0.6 + 0.4 * h2);
    col += c * light * (1.0 + E * 0.9) * (1.0 + HALO * 0.6);
  }
  o = finish(col);
}`
