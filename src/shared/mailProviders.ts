// Les messageries proposées pour le bouton « Mes mails » du panneau des fenêtres (main/panelMail.ts) : quand un
// launcher envoie un code par mail pendant une connexion, Gamer Room ouvre la boîte mail du joueur dans son
// navigateur, montrée dans le panneau. Gamer Room ne lit JAMAIS les mails : il ouvre seulement cette page.
// Le joueur peut aussi donner une autre adresse (Paramètres › Compte › « Ma boîte mail »).
// (pas-a-traduire: tout le fichier, des noms de messageries)

export interface MailProvider {
  name: string
  /** La page de la boîte de réception (toujours en https) */
  url: string
}

export const MAIL_PROVIDERS: MailProvider[] = [
  { name: 'Gmail', url: 'https://mail.google.com/' },
  { name: 'Outlook', url: 'https://outlook.live.com/mail/' },
  { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/' },
  { name: 'iCloud Mail', url: 'https://www.icloud.com/mail' },
  { name: 'Proton Mail', url: 'https://mail.proton.me/' }
]

/** Une adresse de messagerie acceptable : une vraie adresse de site en https (jamais un programme, un fichier…). */
export function isMailUrl(text: string): boolean {
  try {
    const url = new URL(text.trim())
    return url.protocol === 'https:' && url.hostname.includes('.')
  } catch {
    return false
  }
}

/** Le nom à afficher pour cette adresse : celui de la messagerie connue, sinon le nom du site. */
export function mailName(url: string): string {
  const known = MAIL_PROVIDERS.find((p) => p.url === url.trim())
  if (known) return known.name
  try {
    return new URL(url.trim()).hostname
  } catch {
    return ''
  }
}
