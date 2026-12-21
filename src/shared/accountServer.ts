// Adresse du serveur des comptes de Gamer Room (dossier server/comptes : un petit programme chez Cloudflare, avec sa
// base de données en Europe). Il garde le compte FACULTATIF du joueur : e-mail, pseudo, et le coffre FERMÉ de sa clé
// des amis (main/account/). Cette adresse n'est pas un secret. Sans « / » à la fin.
// Mis en ligne depuis server/comptes avec « npx wrangler deploy » (compte Cloudflare d'Isaac).
export const ACCOUNT_SERVER_URL = 'https://gamer-room-comptes.gamer-room.workers.dev'
