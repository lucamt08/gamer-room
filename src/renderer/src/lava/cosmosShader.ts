// Le fond « Cosmos » : une nébuleuse aux couleurs de la palette, traversée de poussières sombres, et des étoiles
// vers lesquelles on avance tout doucement.
//
// Comment ça marche :
//  - la nébuleuse est un « bruit » (des nuages calculés, `fbm`), lu à un endroit décalé par un autre bruit (pour
//    qu'elle se torde en volutes) ; un second bruit y creuse des bandes de poussière sombre ;
//  - les étoiles sont rangées en couches. Chaque couche grossit lentement (on avance vers elle), puis s'efface
//    quand elle est trop près, et une nouvelle couche apparaît au loin : le voyage ne finit jamais.
//
//  - Lancement d'un jeu (E) : on accélère, les étoiles s'étirent en traits de lumière (le « saut » dans l'espace)
//    et la nébuleuse s'illumine.
//  - Dispersion (D) : les traits filent vers les bords, la nébuleuse s'ouvre au centre, puis tout s'éteint.

import { SHADER_HEAD } from './shaderCommon'

export const COSMOS_FRAGMENT = /* glsl */ `${SHADER_HEAD}
#define LAYERS 4

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p * 2.02 + 11.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  float px = 2.0 / R.y;
  cardGlow(uv);
  float t = T * 0.03;
  vec3 col = BG + LG * 0.008 + cardVeil();

  // ---- La nébuleuse (elle tourne très lentement sur elle-même ; dispersion : elle file vers les bords)
  float spin = t * 0.15;
  mat2 turn = mat2(cos(spin), -sin(spin), sin(spin), cos(spin));
  vec2 p = turn * uv * 0.62 * (1.0 - 0.5 * D * D) + vec2(3.1, 1.7);
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(4.7, 2.3) - t * 0.8));
  float cloud = fbm(p + 1.6 * q);
  float dust = fbm(p * 2.1 + q * 0.8 + 7.0);
  float neb = smoothstep(0.42 - 0.2 * E, 0.85, cloud);
  float lanes = smoothstep(0.46, 0.7, dust);                 // les bandes de poussière sombre
  // Le gaz brûlant (couleurs de la palette) au cœur, la lueur froide (lueur d'ambiance de la palette, souvent
  // la couleur opposée) tout autour : deux couleurs qui se répondent, comme sur les photos de nébuleuses
  float heat = clamp(1.8 * (cloud - 0.42) + 0.7 * (q.x - 0.4), 0.0, 1.0);
  vec3 gas = ramp(heat) * neb * neb * 0.32;
  vec3 halo = LG * smoothstep(0.3, 0.75, cloud) * (1.0 - neb) * 0.1;
  col += (gas + halo) * (1.0 - 0.8 * lanes) * (1.0 + E * 1.8) * (1.0 + HALO * 0.6);
  // Ses cœurs les plus denses brillent (lumière d'étoiles naissantes)
  col += mix(ramp(1.0), vec3(1.0), 0.3) * pow(neb, 6.0) * 0.16 * (1.0 - lanes) * (1.0 + E);
  // Un voile très léger partout : l'espace n'est jamais d'un noir « vide »
  col += ramp(0.3) * 0.015 * cloud;

  // ---- Les étoiles : des couches qui approchent
  float speed = 0.018 * (1.0 + E * E * 30.0 + D * 45.0);
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  for (int i = 0; i < LAYERS; i++) {
    float fi = float(i);
    // z : 0 = couche au loin, 1 = couche tout près (elle s'efface alors, une autre est apparue au loin)
    float z = fract(T * speed + fi / float(LAYERS));
    float zoom = mix(14.0, 1.2, z * z);
    float fade = smoothstep(0.0, 0.25, z) * smoothstep(1.0, 0.75, z);
    vec2 g = uv * zoom + fi * 37.1;
    vec2 cell = floor(g);
    float seed = h2(cell + fi * 3.3);
    if (seed < 0.86) continue;                            // une case sur sept a une étoile
    vec2 at = (vec2(h2(cell + 5.1), h2(cell + 9.7)) - 0.5) * 0.4;
    vec2 d = fract(g) - 0.5 - at;
    // Taille : la plupart minuscules, quelques-unes plus grosses (seed proche de 1), qui grandissent en approchant
    float big = smoothstep(0.97, 1.0, seed);
    float size = px * zoom * mix(0.75, 1.6, z) * (1.0 + big);   // (en « tailles de case »)
    // Au lancement, l'étoile s'étire dans la direction du voyage (vers les bords) : un trait de lumière, d'autant
    // plus long qu'elle est proche. (Jamais plus long que la moitié de sa case : il serait coupé à son bord.)
    float stretch = min(1.0 + (E * E * 60.0 + D * 90.0) * z * z, 0.12 / size);
    float along = dot(d, dir) / max(stretch, 1.0), across = dot(d, vec2(-dir.y, dir.x));
    float dd = (along * along + across * across) / (size * size);
    float star = exp(-dd) + big * exp(-sqrt(dd) * 1.6) * 0.12;   // les grosses ont un petit halo
    float twinkle = 0.7 + 0.3 * sin(T * (0.6 + seed * 2.0) + seed * 50.0);
    vec3 tint = mix(vec3(1.0), ramp(h2(cell + 2.2)), 0.4);
    col += tint * star * fade * twinkle * mix(0.45, 0.9, big) * (1.0 + E * 0.8);
  }

  // Dispersion : un grand vide noir s'ouvre au centre et grandit jusqu'aux coins
  col *= smoothstep(D * D * 3.4 - 0.7, D * D * 3.4, r);
  o = finish(col);
}`
