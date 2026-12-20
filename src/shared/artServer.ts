// Adresse du serveur des jaquettes de Gamer Room (dossier server/jaquettes : un petit programme chez Cloudflare).
// Un joueur qui n'a pas mis SA clé SteamGridDB demande les images par ce serveur : c'est lui qui ajoute la clé de
// Gamer Room. Cette adresse n'est pas un secret (la clé, elle, ne quitte jamais le serveur).
//
// Vide = pas de serveur : sans clé à lui, le joueur n'a pas de jaquettes. Sans « / » à la fin.
// Mis en ligne depuis server/jaquettes avec « npx wrangler deploy » (compte Cloudflare d'Isaac).
export const ART_SERVER_URL = 'https://gamer-room-jaquettes.gamer-room.workers.dev'
