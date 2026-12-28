// pas-a-traduire: tout le fichier (les mots des magasins, pas les nôtres)
// Les mots de Riot et de Battle.net, dans toutes leurs langues, relevés dans leurs propres fichiers. Ils servent à reconnaître LEURS
// boutons avant d'appuyer dessus : chez eux, le même bouton dit « Installer », puis « Jouer », puis « Mettre à jour ». Un mot changé
// par une mise à jour du magasin ? Gamer Room ne le reconnaît plus, n'appuie sur rien, et montre la vraie fenêtre.

/** Sans les majuscules, ni la forme de l'apostrophe : « Commencer l’installation » = « commencer l'installation » */
function plain(text: string): string {
  return text.trim().toLowerCase().replace(/’/g, "'").normalize('NFC')
}

/** « Installer » : le bouton de la page d'un jeu (Riot et Battle.net), et celui de la boîte de Riot */
const INSTALL = [
  'Install', 'Installer', 'Installieren', 'Installa', 'Instalar', 'Instal', 'Instaluj', 'Instalovat', 'Instalează', 'Zainstaluj', 'Telepítés', 'Εγκατάσταση',
  'Установить', 'Kur', 'Pasang', 'Cài đặt', 'ติดตั้ง', 'تثبيت', '安装', '安裝', 'インストール', '설치'
].map(plain)

/**
 * « Jouez gratuitement », « Essai gratuit », « Jouer maintenant » : chez Battle.net, le bouton d'un jeu gratuit jamais installé. Il ouvre
 * la même boîte « Installer ». Dans son catalogue, aucun de ces mots ne sert à un bouton qui achète, ou qui ouvre un site.
 */
const START_FREE = [
  'Play For Free', 'Jouez gratuitement', 'Kostenlos spielen', 'Juega gratis', 'Juégalo Gratis', 'Inizia a giocare ora', 'Graj za darmo',
  'Jogue grátis', 'Играть бесплатно', 'เล่นฟรี', '免费游戏', '免費暢玩', '無料でプレイ', '무료로 플레이하기',
  'Try For Free', 'Essai gratuit', 'Kostenlos testen', 'Probar gratis', 'Pruébalo gratis', 'Wypróbuj za darmo', 'Experimente de Graça',
  'Бесплатная версия', 'ลองฟรี', '免费试玩', '免費試玩', '無料体験に参加', '무료 체험하기',
  'Play Now', 'Jouer maintenant', 'Jetzt spielen', 'Jugar ahora', 'Gioca', 'Zagraj teraz', 'Jogar agora', 'Играть', 'เล่นตอนนี้', '立即体验',
  '開始遊戲', '今すぐプレイ', '게임 실행'
].map(plain)

/** « Commencer l'installation » (fenêtre de Battle.net), ou « Continuer » s'il lui reste une page (les langues, le contenu) */
const START = [
  'Start Install', "Commencer l'installation", 'Installation starten', 'Iniciar instalación', 'Iniciar instalação', 'Avvia installazione',
  'Rozpocznij instalację', 'Начать установку', 'เริ่มต้นลงโปรแกรม', '开始安装', '開始安裝', 'インストール開始', '설치 시작',
  'Continue', 'Continuer', 'Weiter', 'Continuar', 'Continua', 'Kontynuuj', 'Продолжить', 'ดำเนินการต่อ', '继续', '繼續', '続ける', '계속'
].map(plain)

/** « Changer de répertoire » (fenêtre de Battle.net) */
const CHANGE_FOLDER = [
  'Change Folder', 'Changer de répertoire', 'Ordner ändern', 'Cambiar carpeta', 'Mudar pasta', 'Cambia cartella', 'Zmień folder', 'Изменить папку',
  'เปลี่ยนโฟลเดอร์', '更改路径', '變更資料夾', 'フォルダを変更', '폴더 변경'
].map(plain)

export const isInstallWord = (text: string): boolean => INSTALL.includes(plain(text))
export const isStartFreeWord = (text: string): boolean => START_FREE.includes(plain(text))
export const isStartWord = (text: string): boolean => START.includes(plain(text))
export const isChangeFolderWord = (text: string): boolean => CHANGE_FOLDER.includes(plain(text))
