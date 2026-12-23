// Le dessin du passage en plein écran, calculé par la carte graphique (voir zoom.ts).
//
// Deux photos du hub : en fenêtre (uWindow) et en plein écran (`uFull`). Un cadre va de la fenêtre à l'écran entier
// (`uProgress` de 0 à 1) ; dedans, une photo laisse la place à l'autre (`uMix`). Le hub est dessiné d'après la HAUTEUR de
// sa fenêtre (`vh` dans les styles) : les deux photos sont donc mises à la même hauteur, puis calées sur des points
// d'appui (marks.ts : la carte et les infos du jeu). La carte de l'une tombe pile sur celle de l'autre, où que soit le
// carrousel : on voit UN seul hub qui grandit, pas deux images. Le reste (barre du haut, onglets, raccourcis) garde sa
// taille en pixels, donc ne peut pas se superposer : il passe par un flou, jamais deux textes l'un sur l'autre.

export const ZOOM_VERTEX = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`

export const ZOOM_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uWindow;   // l'écran avec le hub en fenêtre (ou seulement cette fenêtre)
uniform sampler2D uFull;     // le hub en plein écran
uniform vec2 uScreen;        // taille de l'écran
uniform vec4 uClient;        // l'intérieur de la fenêtre : x, y, largeur, hauteur
uniform vec4 uEdges;         // épaisseur des bords de la fenêtre : gauche, haut (barre de titre), droite, bas
uniform float uProgress;     // 0 = fenêtre, 1 = plein écran
uniform float uMix;          // 0 = photo de la fenêtre, 1 = photo du plein écran
uniform float uFullSeen;     // la photo du plein écran est là (0 → 1)
uniform float uWindowSeen;   // la photo de la fenêtre est là (0 → 1)
uniform float uBehind;       // 1 = dessiner aussi ce qu'il y a autour (photo du bureau), 0 = transparent
uniform float uAlpha;        // fondu final
uniform vec3 uWindowPoints[6]; // les points d'appui, de haut en bas, dans la photo de la fenêtre : x, y, largeur de référence
uniform vec3 uFullPoints[6];   // les mêmes dans celle du plein écran
uniform vec3 uPoints[6];       // et là où ils sont à l'écran à cet instant
out vec4 color;

// (les photos de Windows sont en bleu, vert, rouge)
vec3 photo(sampler2D image, vec2 at) { return texture(image, at / uScreen).bgr; }

// Distance au bord d'un rectangle aux coins arrondis (négative à l'intérieur)
float roundedBox(vec2 p, vec4 box, float radius) {
  vec2 q = abs(p - box.xy - box.zw * 0.5) - box.zw * 0.5 + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uScreen.y - gl_FragCoord.y);
  // L'intérieur et le cadre, à cet instant. La barre de titre garde sa hauteur : elle glisse hors de l'écran par le haut
  vec4 client = mix(uClient, vec4(0.0, 0.0, uScreen), uProgress);
  vec4 frame = vec4(client.xy - uEdges.xy, client.zw + uEdges.xy + uEdges.zw);
  vec4 frame0 = vec4(uClient.xy - uEdges.xy, uClient.zw + uEdges.xy + uEdges.zw);

  // Le hub : même hauteur pour les deux photos, calées sur les deux points d'appui qui entourent ce pixel
  int above = 0;
  for (int i = 1; i < 5; i++) {
    if (px.y >= uPoints[i].y && uPoints[i + 1].y > uPoints[i].y + 0.01) above = i;
  }
  vec3 here0 = uPoints[above];
  vec3 here1 = uPoints[above + 1];
  float along = (px.y - here0.y) / max(here1.y - here0.y, 0.01);
  vec3 here = mix(here0, here1, along);
  vec3 inFull = mix(uFullPoints[above], uFullPoints[above + 1], along);
  vec3 inWindow = mix(uWindowPoints[above], uWindowPoints[above + 1], along);
  float fromMark = (px.x - here.x) / here.z;
  vec2 fullAt = vec2(inFull.x + fromMark * inFull.z, inFull.y);
  vec2 windowAt = vec2(inWindow.x + fromMark * inWindow.z, inWindow.y);
  // (à côté de la fenêtre, sa photo n'a plus rien : son bord continue, de plus en plus flou, comme une lueur. Lue dans
  // une version réduite de la photo, blur ; sinon, la dernière colonne s'étirait en bandes nettes)
  float beyond = max(uClient.x - windowAt.x, windowAt.x - uClient.x - uClient.z); // (négatif : dans la fenêtre)
  float outside = max(0.0, beyond);
  // Loin de la carte et des infos du jeu, les deux photos ne se superposent pas : flou au milieu du fondu (loose = 1)
  float loose = 1.0;
  for (int i = 1; i < 5; i += 2) {
    if (uPoints[i + 1].y <= uPoints[i].y + 0.01 || uPoints[i].y >= client.y + client.w - 0.5) continue;
    float away = max(uPoints[i].y - px.y, px.y - uPoints[i + 1].y);
    loose = min(loose, smoothstep(0.005, 0.03, away / client.w));
  }
  float leaving = loose * smoothstep(0.0, 0.5, uMix) * 5.0;
  float coming = loose * (1.0 - smoothstep(0.5, 1.0, uMix)) * 5.0;
  float blur = max(leaving, min(5.5, log2(1.0 + outside * 0.25)));
  float margin = 0.5 + min(outside, 2.5) + 1.6 * (exp2(blur) - 1.0); // (jamais un bout de la barre de titre ou du bureau dans le flou)
  vec2 inside = clamp(windowAt, uClient.xy + margin, uClient.xy + uClient.zw - margin);
  vec3 fullColor = coming > 0.01 ? textureLod(uFull, fullAt / uScreen, coming).bgr : photo(uFull, fullAt);
  vec3 windowColor = textureLod(uWindow, inside / uScreen, blur).bgr;
  // Écran plus large que la fenêtre : sur les côtés, seule la photo du plein écran a quelque chose à montrer
  float side = smoothstep(-0.09 * uClient.w, 0.0, beyond) * smoothstep(0.0, 0.12, uProgress);
  float mixed = max(mix(uMix, smoothstep(0.3, 0.7, uMix), loose), side * uFullSeen);
  mixed = max(mixed, 1.0 - uWindowSeen);
  vec3 hub = mix(windowColor, fullColor, mixed);

  // La barre de titre (et la fine bordure) : ses deux moitiés restent accrochées à leur côté
  vec2 fromStart = px - frame.xy;
  vec2 fromEnd = frame.xy + frame.zw - px;
  vec2 edgeAt = vec2(
    fromStart.x < frame.z * 0.5 ? frame0.x + min(fromStart.x, frame0.z * 0.5) : frame0.x + frame0.z - min(fromEnd.x, frame0.z * 0.5),
    fromStart.y < uEdges.y ? frame0.y + fromStart.y : frame0.y + frame0.w - min(fromEnd.y, frame0.w * 0.5));
  bool onEdge = px.x < client.x || px.y < client.y || px.x > client.x + client.z || px.y > client.y + client.w;
  if (onEdge) hub = mix(photo(uFull, vec2(fullAt.x, 1.0)), photo(uWindow, edgeAt), uWindowSeen);

  // Coins arrondis de Windows 11, qui se redressent en arrivant aux bords de l'écran
  float radius = 8.0 * (1.0 - smoothstep(0.75, 1.0, uProgress));
  float shape = clamp(0.5 - roundedBox(px, frame, radius), 0.0, 1.0);
  // Ombre sous le cadre (nulle aux deux bouts : celle de Windows y est déjà)
  float far = max(0.0, roundedBox(px - vec2(0.0, 18.0), frame, 24.0));
  float shadow = 0.5 * exp(-far / 42.0) * smoothstep(0.0, 0.15, uProgress) * (1.0 - smoothstep(0.85, 1.0, uProgress));

  vec4 around = uBehind > 0.5 ? vec4(photo(uWindow, px) * (1.0 - shadow), 1.0) : vec4(0.0, 0.0, 0.0, shadow);
  color = mix(around, vec4(hub, 1.0), shape) * uAlpha;
}`
