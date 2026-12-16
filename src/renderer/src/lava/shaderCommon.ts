// Ce que tous les fonds animés ont en commun (sauf la lampe à lave, plus ancienne, qui a tout dans lavaShader.ts).
//
// Un fond = un « shader » : un petit programme que la carte graphique exécute pour CHAQUE pixel de l'écran.
// Tous les fonds reçoivent exactement les mêmes informations (les « uniforms » ci-dessous), envoyées par
// LavaRenderer.ts : c'est ce qui permet de changer de fond sans rien changer d'autre. Un nouveau fond n'a qu'à
// décider quoi dessiner avec :
//  - T : le temps (il accélère tout seul pendant un lancement) ;
//  - E : l'énergie du lancement (0 → 1) : le fond doit s'illuminer et envahir l'écran ;
//  - D : la dispersion (0 → 1) : tout doit partir vers les bords et finir au NOIR ABSOLU (docs/decisions/0015-…) ;
//  - C0…C3 : les 4 couleurs de la palette (ou de la jaquette du jeu lancé), de la plus sombre à la plus claire ;
//  - HP, HC, HA : où est la carte du jeu choisi, sa couleur et la force de la lueur à faire derrière elle.

/** Début d'un fond : les informations reçues + quelques outils. */
export const SHADER_HEAD = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 R;      // taille du dessin (pixels)
uniform float T;     // temps du fond (secondes, accéléré ou ralenti)
uniform float E;     // énergie au lancement d'un jeu (0 → 1)
uniform float D;     // dispersion à la fin de l'animation de lancement (0 → 1) : tout part vers les bords, noir absolu
uniform float TA;    // force de la teinte du jeu choisi (0 = aucune)
uniform vec3 C0, C1, C2, C3; // couleurs de la palette, de la plus sombre à la plus claire
uniform vec3 BG, TINT;
uniform vec3 LG;     // lueur d'ambiance de la palette
uniform vec4 HP;     // carte du jeu choisi : centre (x, y) et demi-taille (z, w), dans le repère de l'écran (uv)
uniform vec3 HC;     // couleur de sa jaquette
uniform float HA;    // force de la lueur derrière elle (0 = aucune)
out vec4 o;

float HALO;      // part de « couleur de la jaquette » pour le pixel en cours (voir cardGlow)
float CARD_DIST; // distance (au carré) à la carte du jeu choisi, en « tailles de carte »

// Nombre au hasard (toujours le même pour la même entrée)
float h(float n) { return fract(sin(n) * 43758.5453); }

// Couleur de la palette pour une « chaleur » de 0 (C0, sombre) à 1 (C3, claire), teinte du jeu choisi comprise
vec3 ramp(float heat) {
  float x = clamp(heat, 0.0, 1.0) * 3.0;
  vec3 c = x < 1.0 ? mix(C0, C1, x) : x < 2.0 ? mix(C1, C2, x - 1.0) : mix(C2, C3, x - 2.0);
  c = mix(c, TINT, TA);
  return mix(c, HC, HALO);   // près de la carte du jeu choisi : la couleur de la jaquette
}

// À appeler en premier : prépare la lueur du jeu choisi pour ce pixel (uv : 0 au centre, hauteur de l'écran = 2)
void cardGlow(vec2 uv) {
  vec2 toCard = (uv - HP.xy) / max(HP.zw, vec2(1e-3));
  CARD_DIST = dot(toCard, toCard);
  HALO = HA * 0.5 * exp(-CARD_DIST * 0.45);
}

// Le voile de lumière derrière la carte du jeu choisi (un cœur + un grand voile), à ajouter au fond
vec3 cardVeil() {
  return HC * HA * (0.13 * exp(-CARD_DIST * 0.5) + 0.045 * exp(-CARD_DIST * 0.12));
}

// À appeler en dernier : coins assombris, lumières fortes adoucies, extinction pendant la dispersion, grain
vec4 finish(vec3 col) {
  vec2 q = gl_FragCoord.xy / R;
  float vignette = smoothstep(1.4, 0.3, length((q - 0.5) * vec2(R.x / R.y * 0.7, 1.0)));
  col *= mix(0.35, 1.0, vignette);
  // Les zones très lumineuses s'adoucissent au lieu d'être coupées, SANS changer la teinte
  float peak = max(col.r, max(col.g, col.b));
  col *= (1.0 - exp(-peak * 2.4)) / max(peak, 1e-4);
  // Dispersion : tout s'éteint (noir absolu à la fin, grain compris)
  float lightsOn = 1.0 - smoothstep(0.45, 1.0, D);
  col *= lightsOn;
  col += (h(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) - 0.5) * 2.0 / 255.0 * lightsOn; // grain : évite les bandes
  return vec4(max(col, 0.0), 1.0);
}
`
