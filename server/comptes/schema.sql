-- Base de données du serveur des comptes (D1, chez Cloudflare : du SQLite). Ses tables sont créées une fois par :
--   npx wrangler d1 execute gamer-room-comptes --remote --file schema.sql
-- Rien de secret en clair ici : ni mot de passe (il ne quitte jamais le PC du joueur), ni clé des amis (elle est dans
-- un coffre fermé SUR LE PC), ni code reçu par mail, ni jeton de connexion (seulement leurs empreintes).

-- Un compte par adresse e-mail.
CREATE TABLE IF NOT EXISTS comptes (
  id TEXT PRIMARY KEY,                -- numéro tiré au hasard
  email TEXT NOT NULL UNIQUE,         -- en minuscules
  verificateur TEXT NOT NULL,         -- empreinte (SHA-256) de la « preuve » que l'appli tire du mot de passe
  coffre TEXT NOT NULL,               -- coffre fermé par l'appli (clé des amis) : le serveur ne peut pas l'ouvrir
  pseudo TEXT NOT NULL,
  photo TEXT,                         -- recadrage d'une image de jeu, ex. {"jeu":"1245620","x":52,"y":84}
  cree_le INTEGER NOT NULL,           -- dates en millisecondes depuis 1970
  modifie_le INTEGER NOT NULL
);

-- Les appareils connectés : un jeton par PC. Le PC garde le jeton, le serveur seulement son empreinte.
CREATE TABLE IF NOT EXISTS sessions (
  jeton TEXT PRIMARY KEY,             -- empreinte (SHA-256) du jeton
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL,
  vu_le INTEGER NOT NULL              -- dernière utilisation (notée au plus une fois par jour)
);
CREATE INDEX IF NOT EXISTS sessions_par_compte ON sessions (compte);

-- Codes à 6 chiffres envoyés par mail, et tickets de « reprise » (mot de passe oublié). Un seul à la fois par adresse
-- et par but : en redemander un remplace l'ancien.
CREATE TABLE IF NOT EXISTS codes (
  email TEXT NOT NULL,
  but TEXT NOT NULL,                  -- 'inscription', 'oubli' ou 'reprise'
  secret TEXT NOT NULL,               -- empreinte du code ou du ticket (jamais le code lui-même)
  essais INTEGER NOT NULL DEFAULT 0,  -- codes faux déjà tapés
  expire_le INTEGER NOT NULL,
  donnees TEXT,                       -- inscription : le compte en attente (vérificateur, coffre, pseudo, photo)
  PRIMARY KEY (email, but)
);

-- Compteurs des limites : mails envoyés à une adresse, mots de passe faux, mails du jour…
CREATE TABLE IF NOT EXISTS limites (
  cle TEXT PRIMARY KEY,
  nombre INTEGER NOT NULL,
  depuis INTEGER NOT NULL             -- début de la période comptée
);
