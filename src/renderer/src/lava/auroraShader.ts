// Le fond « Aurore » : des rideaux de lumière qui flottent dans un ciel de nuit étoilé, comme une aurore boréale.
//
// Comment ça marche : plusieurs rideaux, du plus loin (petit, pâle) au plus près (grand, net). Chaque rideau a un
// « pied » : une ligne qui serpente lentement en travers de l'écran. Juste au-dessus du pied, la lumière est la plus
// forte (bord net, couleur la plus claire de la palette) ; plus haut, elle s'efface doucement en prenant les couleurs
// plus froides. Des rayons verticaux très fins (un bruit étiré en hauteur) donnent le grain des vraies aurores.
// Derrière : un ciel presque noir et quelques étoiles qui scintillent à peine.
//
//  - Lancement d'un jeu (E) : les rideaux s'illuminent, s'étirent vers le haut et finissent par remplir l'écran.
//  - Dispersion (D) : les rideaux montent et sortent par le haut de l'écran, puis tout s'éteint.

import { SHADER_HEAD } from './shaderCommon'

export const AURORA_FRAGMENT = /* glsl */ `${SHADER_HEAD}
#define CURTAINS 4

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Bruit doux sur une ligne (des valeurs au hasard fondues entre elles)
float noise1(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(h(i), h(i + 1.0), f);
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  float px = 2.0 / R.y;   // taille d'un pixel dans ce repère
  cardGlow(uv);
  float t = T * 0.07;

  // Le ciel : presque noir, un peu plus clair vers le bas (l'horizon), et la lueur de la carte du jeu choisi
  vec3 col = BG + LG * 0.01 + cardVeil();
  col += ramp(0.2) * 0.035 * smoothstep(1.2, -1.0, uv.y);

  // Les étoiles : une sur six cases à peu près, minuscules, qui scintillent lentement
  vec2 g = uv * 30.0;
  vec2 cell = floor(g);
  float seed = h2(cell);
  vec2 spot = vec2(h2(cell + 3.1), h2(cell + 7.7)) - 0.5;
  float dist = length(fract(g) - 0.5 - spot * 0.7) / 30.0;
  float star = smoothstep(px * 1.3, 0.0, dist) * step(0.83, seed);
  float twinkle = 0.55 + 0.45 * sin(T * (0.4 + seed * 1.5) + seed * 40.0);
  vec3 stars = mix(vec3(1.0), ramp(0.8), 0.35) * star * twinkle * (0.25 + 0.5 * h2(cell + 1.3));

  float sky = 1.0;   // part du ciel encore visible (les rideaux cachent un peu les étoiles)
  for (int i = 0; i < CURTAINS; i++) {
    float fi = float(i);
    float near = fi / float(CURTAINS - 1);           // 0 = le plus loin, 1 = le plus près
    float scale = mix(1.7, 0.9, near);               // les rideaux lointains sont plus petits…
    float x = uv.x * scale + fi * 7.31;
    // Le rideau se replie sur lui-même (vu d'en dessous) : on tord la position le long du rideau
    float xf = x + 0.35 * sin(x * 1.3 + t * 0.8 + fi * 3.0);
    // Les plis du rideau : le pied serpente (deux grandes ondulations lentes + une plus fine). Les rideaux sont
    // plutôt dans le haut de l'écran : le bas reste un ciel calme, derrière l'étagère.
    float foot = mix(0.55, 0.05, near)
      + 0.24 * sin(xf * 0.8 + t * (1.0 + 0.4 * fi) + fi * 2.1)
      + 0.1 * sin(xf * 2.1 - t * 1.7 + fi * 5.0)
      + 0.035 * sin(xf * 5.3 + t * 2.3);
    foot += D * D * (2.6 + fi * 0.5);                // dispersion : les rideaux s'envolent vers le haut
    float above = (uv.y - foot) * scale;             // hauteur au-dessus du pied (en « tailles de rideau »)
    // Les rayons : de fines stries verticales (qui penchent un peu avec les plis). Chaque rayon monte plus ou moins
    // haut : le haut du rideau est effiloché, jamais une ligne nette
    float rx = xf * 11.0 + above * 0.5 + t * 0.5;
    float ray = noise1(rx) * 0.6 + noise1(rx * 2.9 + 13.0) * 0.4;
    float reach = (0.12 + 0.55 * ray * ray) * (1.0 + 2.5 * E);       // hauteur du rayon (au lancement : très haut)
    // Le bord du bas : net de près (2 pixels), plus doux au loin ; puis la lumière s'efface en montant
    float edge = smoothstep(-px * mix(8.0, 2.0, near), px * 2.0, above);
    float body = edge * exp(-max(above, 0.0) / reach);
    // Sous le bord : une lueur qui s'efface vite (la lumière se diffuse dans l'air). Sans elle, le dessous du rideau
    // paraissait plus sombre que le ciel, comme la silhouette d'une colline.
    body += (1.0 - edge) * exp(min(above, 0.0) * 14.0) * 0.35;
    // Le rideau n'existe pas partout : il apparaît et disparaît lentement le long de l'écran, par morceaux
    float presence = smoothstep(0.35, 0.85, noise1(x * 0.8 + t * 0.3 + fi * 11.0));
    presence = mix(presence, 1.0, E);
    // Couleur : la plus claire au pied, plus froide en montant
    vec3 c = ramp(mix(0.95, 0.2, clamp(above * 2.2, 0.0, 1.0)) - 0.2 * (1.0 - near));
    float light = body * (0.25 + 0.75 * ray) * presence * mix(0.17, 0.36, near);
    // Liseré très clair au pied, lui aussi strié par les rayons (jamais un trait continu)
    light += edge * exp(-max(above, 0.0) * 40.0) * presence * (0.3 + 0.7 * ray) * 0.16 * near;
    col += c * light * (1.0 + E * 1.4) * (1.0 + HALO * 0.6);
    sky *= 1.0 - clamp(light * 3.0, 0.0, 0.85);
  }
  col += stars * sky * (1.0 - E);
  // Au lancement, le ciel entier s'éclaire de la couleur des rideaux (et s'éteint quand ils s'envolent)
  col += ramp(0.6) * E * E * 0.12 * (1.0 - D);
  o = finish(col);
}`
