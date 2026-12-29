// Bouton « Mes mails » du panneau des fenêtres : pendant une connexion, un launcher envoie parfois un code par
// mail. Ce bouton ouvre la boîte mail du joueur dans SON navigateur ; comme toute fenêtre appelée pendant le
// panneau, elle y est montrée (summonedWindows.ts), et B / Échap ramène au launcher pour taper le code.
//
// Gamer Room ne lit JAMAIS les mails et ne se connecte à rien : il ouvre une page, c'est tout. Le navigateur du
// joueur est en général déjà connecté à sa boîte.
//
// La messagerie est choisie une fois (réglage `mailUrl`) : dans Paramètres › Compte, ou au premier appui sur le
// bouton, parmi quelques grosses tuiles sous la fenêtre (startPanelChoice de panelGamepad.ts).

import { shell } from 'electron'
import { isMailUrl, MAIL_PROVIDERS, mailName } from '@shared/mailProviders'
import { t } from '@shared/i18n'
import { getSettings } from './settings'
import { saveAndTell } from './toWindows'
import { expectSummon } from './summonedWindows'
import { isPanelOpen } from './launcherEmbed'
import { startPanelChoice } from './panelGamepad'

/** Comment la page est ouverte : par Windows, dans le navigateur par défaut (remplacé pendant les essais du robot). */
let opener: (url: string) => void = (url) => void shell.openExternal(url)

/** Pour le robot testeur seulement (testBridge.ts) : ouvrir autre chose que le vrai navigateur du joueur. */
export function setMailOpenerForTests(open: ((url: string) => void) | null): void {
  opener = open ?? ((url) => void shell.openExternal(url))
}

function open(url: string): void {
  // (Le nom de la messagerie seulement : une adresse personnelle n'a rien à faire dans le journal)
  console.log(`[mails] Boîte mail ouverte dans le navigateur (${MAIL_PROVIDERS.some((p) => p.url === url) ? mailName(url) : 'adresse personnelle'})`)
  // La fenêtre qui va s'ouvrir est voulue : même si elle ne fait que clignoter, le panneau la prend
  expectSummon(20_000)
  opener(url)
}

/**
 * Le joueur demande ses mails depuis le panneau (bouton Menu de la manette, ou clic sur la tuile). Messagerie
 * pas encore choisie : on la lui demande d'abord, une fois pour toutes.
 */
export function openPanelMail(): void {
  if (!isPanelOpen('hub') && !isPanelOpen('curtain')) return
  const url = getSettings().mailUrl
  if (isMailUrl(url)) return open(url)
  console.log('[mails] Messagerie pas encore choisie : on la demande')
  startPanelChoice(t('Où sont tes mails ?'), MAIL_PROVIDERS.map((p) => p.name), (index) => {
    const provider = MAIL_PROVIDERS[index]
    if (!provider) return
    saveAndTell({ mailUrl: provider.url }) // (retenue : la prochaine fois, la boîte s'ouvre directement)
    open(provider.url)
  })
}
