// Rubrique « Général » des Paramètres (SettingsPanel.tsx), une ligne par réglage :
// clé SteamGridDB, « Mes mails », son, plein écran au démarrage, temps de jeu, raccourci pour forcer la fermeture
// d'un jeu, Flawless Widescreen, mises à jour. Tout s'enregistre tout seul (les champs de texte : quand on arrête
// d'écrire).
import type { FwsStatus } from '@shared/types'
import { listText, t } from '@shared/i18n'
import { MAIL_PROVIDERS } from '@shared/mailProviders'
import { ART_SERVER_URL } from '@shared/artServer'
import { rich } from '../i18n/rich'
import SettingSlider from './SettingSlider'
import FlawlessSettings from './FlawlessSettings'
import { SettingsSwitch, type SettingsContext, type SettingsItem } from './settingsItems'
import { playTick } from '../sound'
import { playConfirm, setUiSoundVolume } from '../uiSounds'

/** Valeur de la liste « Messagerie » pour « Une autre adresse… » (le joueur tape alors l'adresse) */
const OTHER_MAIL = 'autre'

/** Une adresse de messagerie qu'on peut enregistrer (le processus principal refuse le reste) : vide, ou un vrai site. */
const isSaveableMail = (url: string): boolean => url === '' || /^https:\/\/[^/\s.]+\.[^\s]+/.test(url.trim())

/** Les lignes de la rubrique Général. `fws` : état de Flawless Widescreen, lu avant d'ouvrir la fenêtre. */
export function generalItems(ctx: SettingsContext, extra: { fws: FwsStatus | null; version: string }): SettingsItem[] {
  const { settings, update } = ctx
  const provider = MAIL_PROVIDERS.find((p) => p.url === settings.mailUrl)
  const sounds = listText([settings.scrollSound && t('clic¦le petit son'), settings.uiSound && t('sons de l’interface')].filter((s) => s !== false))
  const setMail = (url: string): void => update({ mailUrl: url }, isSaveableMail(url) ? 'typing' : 'local')

  return [
    {
      kind: 'page',
      id: 'sgdb',
      label: t('Clé SteamGridDB'),
      // (avec le serveur des jaquettes, la clé du joueur n'est plus obligatoire : shared/artServer.ts)
      value: settings.steamGridDbApiKey.trim() ? t('Enregistrée') : ART_SERVER_URL ? t('Facultative') : t('À ajouter'),
      render: () => (
        <label>
          {t('Clé API SteamGridDB')}
          <input
            type="password"
            value={settings.steamGridDbApiKey}
            onChange={(e) => update({ steamGridDbApiKey: e.target.value }, 'typing')}
            placeholder={t('Colle ta clé ici')}
            autoComplete="off"
          />
          <span className="hint">
            {rich('Pour les jaquettes, les grandes images et les images animées des jeux. Gratuite : crée un compte sur <a>steamgriddb.com → Préférences → API</a>. Elle est stockée uniquement sur ce PC.', {
              a: (children) => (
                <a href="https://www.steamgriddb.com/profile/preferences/api" target="_blank" rel="noreferrer">
                  {children}
                </a>
              )
            })}
            {ART_SERVER_URL &&
              ` ${t('Facultative : sans elle, Gamer Room demande les images par son propre serveur. Avec la tienne, tu ne dépends que de toi.')}`}
          </span>
        </label>
      )
    },
    {
      kind: 'page',
      id: 'mail',
      label: t('Mes mails'),
      value: provider?.name ?? (settings.mailUrl ? t('Une autre adresse') : t('Pas encore choisie')),
      render: () => (
        <label>
          {t('Messagerie (bouton « Mes mails »)')}
          <select
            value={provider || !settings.mailUrl ? settings.mailUrl : OTHER_MAIL}
            onChange={(e) => setMail(e.target.value === OTHER_MAIL ? 'https://' : e.target.value)}
          >
            <option value="">{t('Pas encore choisie (demandée au premier appui)')}</option>
            {MAIL_PROVIDERS.map((p) => (
              <option key={p.url} value={p.url}>
                {p.name}
              </option>
            ))}
            <option value={OTHER_MAIL}>{t('Une autre adresse…')}</option>
          </select>
          {!!settings.mailUrl && !provider && (
            <input
              value={settings.mailUrl}
              onChange={(e) => setMail(e.target.value)}
              placeholder={t('https://… (la page de ta boîte mail)')}
              autoComplete="off"
              data-vk-label={t('Adresse de ta messagerie')}
            />
          )}
          <span className="hint">
            {t("Quand un launcher t'envoie un code par mail pendant une connexion, « Mes mails » (sous sa fenêtre) ouvre cette page dans ton navigateur, sans quitter Gamer Room. Gamer Room ne lit jamais tes mails.")}
          </span>
        </label>
      )
    },
    {
      kind: 'page',
      id: 'sound',
      label: t('Son'),
      value: sounds ? sounds[0].toUpperCase() + sounds.slice(1) : t('Coupé'),
      render: () => (
        <>
          <SettingsSwitch
            label={t('Petit « clic » à chaque jaquette quand je fais défiler')}
            on={settings.scrollSound}
            onChange={(scrollSound) => update({ scrollSound })}
          />
          <SettingSlider
            label={t('Volume du clic')}
            min={1}
            max={10}
            value={settings.scrollSoundVolume}
            onChange={(scrollSoundVolume) => {
              update({ scrollSoundVolume })
              playTick(scrollSoundVolume / 10) // on fait écouter le nouveau volume
            }}
            valueText={`${settings.scrollSoundVolume} / 10`}
            minLabel={t('Doux')}
            maxLabel={t('Fort')}
            disabled={!settings.scrollSound}
          />
          <SettingsSwitch
            label={t("Sons de l'interface")}
            hint={t("Valider, retour, lancement d'un jeu, notifications.")}
            on={settings.uiSound}
            onChange={(uiSound) => {
              update({ uiSound })
              if (uiSound) {
                setUiSoundVolume(settings.uiSoundVolume / 10)
                playConfirm()
              }
            }}
          />
          <SettingSlider
            label={t("Volume des sons de l'interface")}
            min={1}
            max={10}
            value={settings.uiSoundVolume}
            onChange={(uiSoundVolume) => {
              update({ uiSoundVolume })
              setUiSoundVolume(uiSoundVolume / 10)
              playConfirm() // on fait écouter le nouveau volume
            }}
            valueText={`${settings.uiSoundVolume} / 10`}
            minLabel={t('Doux')}
            maxLabel={t('Fort')}
            disabled={!settings.uiSound}
          />
        </>
      )
    },
    {
      kind: 'switch',
      id: 'fullscreen',
      label: t('Démarrer le hub en plein écran'),
      hint: t('F11 pour basculer à tout moment.'),
      on: settings.startFullscreen,
      onChange: (startFullscreen) => update({ startFullscreen })
    },
    {
      kind: 'page',
      id: 'playtime',
      label: t('Temps de jeu'),
      value: settings.trackOutsideApp ? t('Compté partout') : t('Compté depuis Gamer Room'),
      render: () => (
        <>
          <SettingsSwitch
            label={t("Compter le temps de jeu même quand le jeu n'est pas lancé depuis Gamer Room")}
            on={settings.trackOutsideApp}
            onChange={(trackOutsideApp) => update({ trackOutsideApp })}
          />
          <p className="hint">
            {t("Gamer Room démarre alors avec Windows et reste près de l'horloge : la croix cache le hub sans le quitter. Pour la fermer vraiment : clic droit sur son icône → Quitter. Les jeux Steam sont toujours à jour (leur temps vient de Steam).")}
          </p>
        </>
      )
    },
    {
      kind: 'switch',
      id: 'clips',
      label: t('Clips des 30 dernières secondes'),
      hint: t('Pendant une partie, Gamer Room filme le jeu et garde la dernière minute en mémoire. Dans le menu en jeu (appui long sur le bouton Xbox / PS) : « Clip des 30 dernières secondes », puis publie-le dans ton carnet. Filmer demande un peu de travail à la carte graphique.'),
      on: settings.clips,
      onChange: (clips) => update({ clips })
    },
    {
      kind: 'page',
      id: 'kill',
      label: t('Forcer la fermeture d’un jeu'),
      value: settings.killShortcut,
      render: () => (
        <label>
          {t('Raccourci clavier')}
          <input value={settings.killShortcut} onChange={(e) => update({ killShortcut: e.target.value }, 'typing')} />
          <span className="hint">{t('Format Electron, ex. Ctrl+Alt+F4, Ctrl+Shift+Q. Pour un jeu qui ne veut plus se fermer.')}</span>
        </label>
      )
    },
    {
      kind: 'page',
      id: 'fws',
      label: 'Flawless Widescreen',
      value: extra.fws?.folder ? t('Trouvé') : t('Pas trouvé'),
      render: () => <FlawlessSettings initial={extra.fws} />
    },
    // Revoir le premier démarrage (firstRun/) : App.tsx l'ouvre dès que firstRunDone redevient faux. Seulement dans la
    // DA principale (il est posé sur son fond animé)
    ...(settings.homeStyle === 'classic'
      ? [
          {
            kind: 'action' as const,
            id: 'first-run',
            label: t('Revoir l’accueil de Gamer Room'),
            value: t('Compte, style, amis'),
            run: () => update({ firstRunDone: false, firstRunStep: '' })
          }
        ]
      : []),
    {
      kind: 'action',
      id: 'update',
      label: t('Vérifier les mises à jour'),
      value: extra.version ? t('Version {version}', { version: extra.version }) : undefined,
      run: () => window.api.checkUpdate()
    }
  ]
}
