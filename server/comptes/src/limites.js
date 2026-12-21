// Limites comptées dans la base (table « limites ») : combien de mails envoyés à une adresse, de mots de passe faux,
// de mails partis aujourd'hui… Les limites par adresse Internet, elles, sont celles de Cloudflare (wrangler.jsonc).

export const MINUTE = 60_000

/**
 * Compte une fois de plus `cle` et dit si c'est encore permis (au plus `max` fois par `fenetre` ms).
 * Le compteur repart à zéro quand sa période est finie. Un seul aller-retour à la base, sans risque de compter
 * de travers si deux demandes arrivent en même temps.
 */
export async function compter(db, cle, max, fenetre) {
  const maintenant = Date.now()
  const ligne = await db
    .prepare(
      `INSERT INTO limites (cle, nombre, depuis) VALUES (?1, 1, ?2)
       ON CONFLICT (cle) DO UPDATE SET
         nombre = CASE WHEN depuis < ?3 THEN 1 ELSE nombre + 1 END,
         depuis = CASE WHEN depuis < ?3 THEN ?2 ELSE depuis END
       RETURNING nombre`
    )
    .bind(cle, maintenant, maintenant - fenetre)
    .first()
  return ligne.nombre <= max
}

/** `cle` a-t-elle déjà atteint sa limite (sans la compter une fois de plus) ? */
export async function atteinte(db, cle, max, fenetre) {
  const ligne = await db.prepare('SELECT nombre, depuis FROM limites WHERE cle = ?1').bind(cle).first()
  return Boolean(ligne && ligne.depuis >= Date.now() - fenetre && ligne.nombre >= max)
}

/** Remet un compteur à zéro (ex. : mots de passe faux, après une connexion réussie). */
export function oublier(db, cle) {
  return db.prepare('DELETE FROM limites WHERE cle = ?1').bind(cle).run()
}
