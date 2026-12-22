// Les messages du serveur des comptes (server/comptes/src), dans la langue du joueur. Le serveur les envoie toujours en
// français : l'appli les reconnaît ici et les traduit. Un message pas encore dans la liste (serveur plus récent que
// l'appli) s'affiche tel quel, en français. `npm run langues` vérifie que la liste est complète.
import { later, t, tn } from '@shared/i18n'

/** Tous les messages fixes du serveur (`new Refus(…)`). */
export const ACCOUNT_SERVER_TEXTS: readonly string[] = [
  later('Adresse inconnue.'),
  later('Ce code ne marche plus : demandes-en un nouveau.'),
  later('Cette adresse a déjà un compte : connecte-toi.'),
  later('Cette adresse e-mail ne semble pas valable.'),
  later('E-mail ou mot de passe incorrect.'),
  later('Gamer Room a envoyé trop de mails aujourd’hui. Réessaie demain.'),
  later('La demande doit être en JSON.'),
  later('La demande est illisible.'),
  later('La demande est trop grosse.'),
  later('La photo de profil est mal formée.'),
  later('Le code fait 6 chiffres.'),
  later('Le coffre est mal formé.'),
  later('Le mail n’a pas pu partir. Réessaie dans un moment.'),
  later('Le pseudo doit faire de 2 à 24 caractères.'),
  later('Le serveur des comptes a eu un problème. Réessaie dans un moment.'),
  later('Le serveur des comptes n’est pas encore prêt.'),
  later('Le ticket de reprise est mal formé.'),
  later('Les mails de Gamer Room ne sont pas encore prêts. Réessaie plus tard.'),
  later('Mot de passe incorrect.'),
  later('Méthode refusée.'),
  later('Plusieurs mails viennent de partir vers cette adresse : attends un quart d’heure.'),
  later('Reconnecte-toi à ton compte Gamer Room.'),
  later('Trop d’essais : demande un nouveau code.'),
  later('Trop de demandes d’un coup : réessaie dans une minute.'),
  later('Trop de mots de passe faux : attends un quart d’heure, ou utilise « Mot de passe oublié ».')
]

/** Le message du serveur, traduit. `triesLeft` : les essais qui restent pour un code faux. */
export function accountServerText(french: string, code: string, triesLeft?: number): string {
  if (code === 'code-faux' && triesLeft !== undefined) {
    return tn(triesLeft, 'Ce n’est pas le bon code. Encore {n} essai.', 'Ce n’est pas le bon code. Encore {n} essais.')
  }
  // (« Le champ « email » est mal formé. » : une erreur de l'appli, pas du joueur)
  const field = /^Le champ « (.+) » est mal formé\.$/.exec(french)
  if (field) return t('Le champ « {champ} » est mal formé.', { champ: field[1] })
  return t(french)
}
