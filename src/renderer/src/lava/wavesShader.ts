// Le fond « Ondes » : des rubans faits de fils de lumière très fins, qui ondulent lentement en travers de l'écran
// et se tordent comme de la soie. Rien n'est collé en haut ni en bas : les rubans passent derrière l'étagère.
//
// Comment ça marche : pour chaque pixel, on regarde où il tombe en travers de chaque ruban (une ligne qui ondule :
// une somme de vagues). Un ruban est fait de FILS parallèles : là où le ruban se tord (on le voit par la tranche),
// sa largeur diminue et les fils se resserrent jusqu'à se confondre en un trait brillant ; là où il est vu à plat,
// les fils s'écartent et laissent voir le fond. Les fils gardent toujours la même finesse à l'écran (1 à 2 pixels) :
// c'est ce qui donne l'aspect net et soyeux, même en grand écran. Les rubans au loin sont plus pâles et plus flous
// (comme hors de la mise au point), ceux de près plus nets.
//
//  - Lancement d'un jeu (E) : les vagues grandissent, les rubans s'élargissent et s'illuminent jusqu'à remplir l'écran.
//  - Dispersion (D) : les rubans du haut partent vers le haut, ceux du bas vers le bas, et tout s'éteint.

import { SHADER_HEAD } from './shaderCommon'

export const WAVES_FRAGMENT = /* glsl */ `${SHADER_HEAD}
#define RIBBONS 5
uniform vec4 G; // « Le trait » (film/) : rassemblement (0 → 1), hauteur du trait, sa demi-largeur, son milieu
#define THREADS 14.0

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  float px = 2.0 / R.y;
  vec3 col = BG + LG * 0.012;

  for (int i = 0; i < RIBBONS; i++) {
    float fi = float(i);
    float h1 = h(fi * 3.1 + 1.0), h2 = h(fi * 5.7 + 7.3), h3 = h(fi * 2.3 + 13.1);
    float near = 0.35 + 0.65 * h(fi * 9.1 + 3.3);       // 1 = tout près (net, lumineux), plus petit = au loin
    // Hauteur du ruban : répartis du bas vers le haut de l'écran, chacun dérive lentement
    float home = (fi + 0.5) / float(RIBBONS) * 2.0 - 1.0;
    float y = home * 0.62 + 0.12 * sin(T * 0.05 * (1.0 + h2) + h3 * 6.28);
    // La ligne du ruban : deux grandes vagues lentes + un frisson
    float amp = (0.14 + 0.12 * h2) * (1.0 + E * 0.9);
    y += amp * sin(uv.x * (0.6 + 0.45 * h3) + T * (0.09 + 0.07 * h1) + h2 * 6.28);
    y += amp * 0.4 * sin(uv.x * (1.5 + 0.8 * h1) - T * (0.12 + 0.05 * h3) + h1 * 9.0);
    y += 0.02 * sin(uv.x * 3.9 + T * 0.27 + fi);
    // Dispersion : chaque ruban file vers le bord (haut ou bas) le plus proche de lui
    y += sign(home) * D * D * 2.8;
    // Rassemblement : chaque ruban, l'un après l'autre, s'aplatit sur la hauteur du trait
    float g = smoothstep(0.0, 1.0, clamp(G.x * 1.3 - fi * 0.06, 0.0, 1.0));
    y = mix(y, G.y, g);

    // Largeur : le ruban se tord (tout fin vu par la tranche), et s'élargit au lancement
    float twist = sin(uv.x * (0.75 + 0.5 * h2) + T * (0.06 + 0.05 * h3) + h3 * 12.0);
    float face = 0.08 + 0.92 * abs(twist);              // 1 = vu à plat, presque 0 = vu par la tranche
    float width = (0.09 + 0.08 * h3) * near * face * (1.0 + 2.5 * E * E);
    width = mix(width, 0.0035, g * g);
    float a = (uv.y - y) / width;                       // -1 … 1 : d'un bord du ruban à l'autre
    if (abs(uv.y - y) > 0.9) continue;                  // (trop loin de ce ruban : rien à dessiner)

    // Les fils : la distance au fil le plus proche, en pixels ; un fil fait toujours ~1,5 pixel
    float k = (a * 0.5 + 0.5) * THREADS;
    float spacing = 2.0 * width / THREADS / px;         // écart entre deux fils, en pixels
    float toThread = abs(fract(k) - 0.5) * spacing;
    float sharp = mix(2.4, 0.9, near);                  // au loin : fils plus doux (hors de la mise au point)
    float thread = smoothstep(sharp + 0.8, 0.0, toThread);
    // Fils resserrés à moins de 2 pixels : ils se fondent en une seule bande claire (pas de scintillement)
    thread = mix(thread, 0.75, smoothstep(3.5, 1.2, spacing));
    float inside = smoothstep(1.0, 0.82, abs(a));       // seulement dans la largeur du ruban
    float sheen = exp(-a * a * 1.2);                    // la soie accroche la lumière au milieu
    float glow = exp(-abs(uv.y - y) * mix(9.0, 5.0, near)) * 0.05;   // halo dans l'air autour du ruban

    // Couleur : elle glisse lentement le long du ruban et change un peu d'un bord à l'autre (reflet irisé)
    float heat = 0.5 + 0.45 * sin(uv.x * 0.5 + T * 0.035 + fi * 1.9) + a * 0.12;
    heat = mix(heat, 1.0, 0.2 * h1);
    vec3 c = ramp(heat);
    // Vu par la tranche, le ruban concentre sa lumière : un peu plus clair (mais jamais éblouissant)
    float pinch = 1.0 + 0.6 * (1.0 - face);
    float light = (thread * inside * (0.16 + 0.22 * sheen) * pinch + sheen * inside * 0.035 + glow) * mix(0.45, 1.0, near);
    // …puis se resserre sur sa largeur, et s'éteint quand le trait a pris sa lumière
    float reach = mix(2.0 * R.x / R.y, G.z, smoothstep(0.25, 0.95, G.x));
    light *= 1.0 - smoothstep(reach * 0.25, reach * 1.1 + 0.03, abs(uv.x - G.w)) * smoothstep(0.02, 0.4, G.x);
    light *= mix(1.0, 1.5, sin(3.14159 * clamp(G.x, 0.0, 1.0)));
    col += c * light * (1.0 + E * 1.2);
  }
  col *= 1.0 - smoothstep(0.86, 1.0, G.x);
  o = finish(col);
  if (G.x >= 0.999) o = vec4(0.0, 0.0, 0.0, 1.0);
}`
