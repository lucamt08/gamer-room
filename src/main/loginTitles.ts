// pas-a-traduire: tout le fichier (les mots de Battle.net, pas les nôtres)
//
// La fenêtre où l'on se connecte à Battle.net se reconnaît à son titre, sans rien lire dedans.
//
// Il ne faut JAMAIS la lire (windowReader/, windowButtons.ts) : ce qu'on y tape ne regarde personne, et Battle.net s'est FIGÉ pour de
// bon parce qu'il était lu au moment où il la fermait (chez Isaac, le 24/12/2026 ; la suite : frozenStore.ts).

/** Son titre dans toutes les langues de Battle.net, relevé dans ses propres fichiers */
const TITLES = new Set([
  'Battle.net Login', 'Identifiant Battle.net', 'Battle.net-Login', 'Inicio de sesión en Battle.net', 'Iniciar sesión en Battle.net',
  'Accesso a Battle.net', 'Logowanie do Battle.netu', 'Login do Battle.net', 'Вход в учетную запись Battle.net',
  'เข้าสู่ระบบ Battle.net', '战网登录', '登入 Battle.net', 'Battle.netログイン', 'Battle.net 로그인'
].map((title) => title.normalize('NFC')))

export const isLoginTitle = (title: string): boolean => TITLES.has(title.trim().normalize('NFC'))
