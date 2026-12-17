// Écran "Paramètres", en six onglets :
//  - Général         : clé SteamGridDB, raccourci de fermeture, plein écran, son du défilement, temps de jeu,
//                      Flawless Widescreen ;
//  - Comptes         : Spotify (se connecter) et Apple Music, voir AccountsSettings.tsx ;
//  - Apparence       : style du hub, fond de la DA choisie, palette de couleurs, voir AppearanceSettings.tsx ;
//  - Clavier / Souris : vitesse et accélération de la molette, glisser à la souris ;
//  - Manette         : vitesse et accélération quand on maintient une direction ;
//  - Bibliothèques   : les onglets au-dessus de l'étagère (« Joués récemment », « Steam »…), voir LibrarySettings.tsx.
// Un seul bouton "Enregistrer" pour tous les onglets.
import { forwardRef, useEffect, useRef, useState } from 'react'
import { MAIL_PROVIDERS } from '@shared/mailProviders'
import type { FwsStatus, Settings } from '@shared/types'
import Modal from './Modal'
import AppearanceSettings from './AppearanceSettings'
import { applyPalette } from '../theme/theme'
import { lookOf, previewLook } from '../theme/look'
import { previewFilmGrain } from '../lava/FilmGrain'
import SettingSlider from './SettingSlider'
import FlawlessSettings from './FlawlessSettings'
import LibrarySettings from './LibrarySettings'
import AccountsSettings from './AccountsSettings'
import { WHEEL_LEVELS } from '../input/useWheelScroll'
import { playTick } from '../sound'
import { playConfirm, setUiSoundVolume } from '../uiSounds'

interface Props {
  onClose: () => void
  onSaved: (settings: Settings) => void
  /** Onglet ouvert au départ (tuiles « Paramètres » de l'accueil). Absent = Général. */
  initialTab?: SettingsTab
  /** Bouton « Mes manettes » de l'onglet Manette : ouvre la fenêtre de la manette dessinée (ControllerMenu.tsx). */
  onOpenControllers?: () => void
}

export type SettingsTab = 'general' | 'accounts' | 'appearance' | 'mouse' | 'gamepad' | 'libraries'
type Tab = SettingsTab

const TABS: { id: Tab; label: string }[] = [
  { id: 'general', label: 'Général' },
  { id: 'accounts', label: 'Comptes' },
  { id: 'appearance', label: 'Apparence' },
  { id: 'mouse', label: 'Clavier / Souris' },
  { id: 'gamepad', label: 'Manette' },
  { id: 'libraries', label: 'Bibliothèques' }
]

/** Valeur de la liste « Messagerie » pour « Une autre adresse… » (le joueur tape alors l'adresse) */
const OTHER_MAIL = 'autre'

const SettingsPanel = forwardRef<HTMLDivElement, Props>(function SettingsPanel({ onClose, onSaved, initialTab, onOpenControllers }, ref) {
  const [settings, setSettings] = useState<Settings | null>(null)
  /** État de Flawless Widescreen, lu AVANT d'ouvrir la fenêtre : tout son contenu est là dès la première image. */
  const [fws, setFws] = useState<FwsStatus | null>(null)
  const [version, setVersion] = useState('')
  const [tab, setTab] = useState<Tab>(initialTab ?? 'general')
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  // Palette enregistrée : remise en place si on ferme sans enregistrer (l'onglet Apparence montre les palettes en vrai)
  const savedPalette = useRef<string | null>(null)
  // Style du hub enregistré : s'il change, le hub est rechargé pour passer à l'autre DA (voir main.tsx)
  const savedStyle = useRef<Settings['homeStyle'] | null>(null)

  useEffect(() => {
    // (les deux lectures ensemble : la fenêtre ne s'ouvre qu'une fois complète, sinon elle changeait de taille)
    void Promise.all([window.api.getSettings(), window.api.fwsStatus().catch(() => null)]).then(([loaded, flawless]) => {
      savedPalette.current = loaded.palette
      savedStyle.current = loaded.homeStyle
      setFws(flawless)
      setSettings(loaded)
    })
    window.api.getVersion().then(setVersion)
    return () => {
      if (savedPalette.current) applyPalette(savedPalette.current)
      previewLook(null) // (fermé sans enregistrer : le fond retenu revient)
      previewFilmGrain(null) // (pareil pour le grain)
    }
  }, [])

  // Le grain de la DA d'origine se voit tout de suite quand on coche / décoche (gardé seulement avec « Enregistrer »)
  const grain = settings?.filmGrain
  useEffect(() => {
    if (grain !== undefined) previewFilmGrain(grain)
  }, [grain])

  // Le fond de la DA affichée change tout de suite, pour le voir en vrai (comme la palette), et ses versions au choix
  // (la fenêtre Paramètres elle-même passe de volet à plein écran). Seulement si la DA
  // choisie dans la fenêtre est celle qui est à l'écran : une autre DA demande de recharger le hub (« Enregistrer »).
  const background = settings ? lookOf(settings) : null
  useEffect(() => {
    if (!background || !savedStyle.current) return
    previewLook(background.style === savedStyle.current ? background : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [background?.style, background?.background, background?.windowForm, background?.overlayLayout])

  if (!settings) return null

  const update = (patch: Partial<Settings>): void => setSettings({ ...settings, ...patch })

  const save = async (): Promise<void> => {
    try {
      const saved = await window.api.saveSettings(settings)
      savedPalette.current = saved.palette
      if (savedStyle.current && saved.homeStyle !== savedStyle.current) {
        window.location.reload()
        return
      }
      setMessage({ text: 'Paramètres enregistrés ✔' })
      onSaved(saved)
    } catch (e) {
      setMessage({ text: (e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), error: true })
    }
  }

  return (
    <Modal title="Paramètres" onClose={onClose} ref={ref}>
      {/* Les onglets */}
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' tab-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {tab === 'general' && (
          <>
            <label>
              Clé API SteamGridDB
              <input
                type="password"
                value={settings.steamGridDbApiKey}
                onChange={(e) => update({ steamGridDbApiKey: e.target.value })}
                placeholder="Colle ta clé ici"
                autoComplete="off"
              />
              <span className="hint">
                Gratuite : crée un compte sur{' '}
                <a href="https://www.steamgriddb.com/profile/preferences/api" target="_blank" rel="noreferrer">
                  steamgriddb.com → Préférences → API
                </a>
                . Elle est stockée uniquement sur ce PC.
              </span>
            </label>

            <label>
              Messagerie (bouton « Mes mails »)
              <select
                value={MAIL_PROVIDERS.some((p) => p.url === settings.mailUrl) || !settings.mailUrl ? settings.mailUrl : OTHER_MAIL}
                onChange={(e) => update({ mailUrl: e.target.value === OTHER_MAIL ? 'https://' : e.target.value })}
              >
                <option value="">Pas encore choisie (demandée au premier appui)</option>
                {MAIL_PROVIDERS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.name}
                  </option>
                ))}
                <option value={OTHER_MAIL}>Une autre adresse…</option>
              </select>
              {!!settings.mailUrl && !MAIL_PROVIDERS.some((p) => p.url === settings.mailUrl) && (
                <input
                  value={settings.mailUrl}
                  onChange={(e) => update({ mailUrl: e.target.value })}
                  placeholder="https://… (la page de ta boîte mail)"
                  autoComplete="off"
                  data-vk-label="Adresse de ta messagerie"
                />
              )}
              <span className="hint">
                Quand un launcher t'envoie un code par mail pendant une connexion, « Mes mails » (sous sa fenêtre) ouvre
                cette page dans ton navigateur, sans quitter Gamer Room. Gamer Room ne lit jamais tes mails.
              </span>
            </label>

            <label>
              Raccourci pour forcer la fermeture du jeu
              <input value={settings.killShortcut} onChange={(e) => update({ killShortcut: e.target.value })} />
              <span className="hint">Format Electron, ex. Ctrl+Alt+F4, Ctrl+Shift+Q</span>
            </label>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.startFullscreen}
                onChange={(e) => update({ startFullscreen: e.target.checked })}
              />
              Démarrer le hub en plein écran (F11 pour basculer à tout moment)
            </label>

            <h3 className="form-section">Son</h3>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.scrollSound}
                onChange={(e) => update({ scrollSound: e.target.checked })}
              />
              Petit « clic » à chaque jaquette quand je fais défiler
            </label>
            <SettingSlider
              label="Volume du clic"
              min={1}
              max={10}
              value={settings.scrollSoundVolume}
              onChange={(scrollSoundVolume) => {
                update({ scrollSoundVolume })
                playTick(scrollSoundVolume / 10) // on fait écouter le nouveau volume
              }}
              valueText={`${settings.scrollSoundVolume} / 10`}
              minLabel="Doux"
              maxLabel="Fort"
              disabled={!settings.scrollSound}
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.uiSound}
                onChange={(e) => {
                  update({ uiSound: e.target.checked })
                  if (e.target.checked) {
                    setUiSoundVolume(settings.uiSoundVolume / 10) // (le réglage n'est relu qu'après l'enregistrement)
                    playConfirm()
                  }
                }}
              />
              Sons de l'interface (valider, retour, lancement d'un jeu, notifications)
            </label>
            <SettingSlider
              label="Volume des sons de l'interface"
              min={1}
              max={10}
              value={settings.uiSoundVolume}
              onChange={(uiSoundVolume) => {
                update({ uiSoundVolume })
                setUiSoundVolume(uiSoundVolume / 10)
                playConfirm() // on fait écouter le nouveau volume
              }}
              valueText={`${settings.uiSoundVolume} / 10`}
              minLabel="Doux"
              maxLabel="Fort"
              disabled={!settings.uiSound}
            />

            <h3 className="form-section">Temps de jeu</h3>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.trackOutsideApp}
                onChange={(e) => update({ trackOutsideApp: e.target.checked })}
              />
              Compter le temps de jeu même quand le jeu n'est pas lancé depuis Gamer Room
            </label>
            <p className="hint">
              Gamer Room démarre alors avec Windows et reste près de l'horloge : la croix cache le hub sans le
              quitter. Pour la fermer vraiment : clic droit sur son icône → Quitter. Les jeux Steam sont toujours
              à jour (leur temps vient de Steam).
            </p>

            <FlawlessSettings initial={fws} />
          </>
        )}

        {tab === 'appearance' && (
          <AppearanceSettings settings={settings} onChange={update} />
        )}

        {tab === 'mouse' && (
          <>
            <h3 className="form-section">Molette</h3>
            <SettingSlider
              label="Vitesse de la molette"
              min={1}
              max={5}
              value={settings.wheelLevel}
              onChange={(wheelLevel) => update({ wheelLevel })}
              valueText={WHEEL_LEVELS[settings.wheelLevel - 1]?.name ?? ''}
              hint="Chaque cran compte toujours pareil. Moyen = la vitesse d'origine."
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.wheelAcceleration}
                onChange={(e) => update({ wheelAcceleration: e.target.checked })}
              />
              Accélérer quand je tourne la molette vite (pratique avec une molette libre)
            </label>

            <h3 className="form-section">Glisser à la souris</h3>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.dragScroll}
                onChange={(e) => update({ dragScroll: e.target.checked })}
              />
              Faire défiler les jaquettes en cliquant-glissant vers la gauche ou la droite
            </label>
            <SettingSlider
              label="Sensibilité du glisser"
              min={1}
              max={5}
              value={settings.dragSensitivity}
              onChange={(dragSensitivity) => update({ dragSensitivity })}
              valueText={`${settings.dragSensitivity} / 5`}
              disabled={!settings.dragScroll}
            />
          </>
        )}

        {tab === 'gamepad' && (
          <>
            {onOpenControllers && (
              <button type="button" className="btn" onClick={onOpenControllers}>
                🎮 Mes manettes : voir ma manette et changer ses touches
              </button>
            )}
            <SettingSlider
              label="Vitesse de défilement"
              min={1}
              max={9}
              value={settings.gamepadSpeed}
              onChange={(gamepadSpeed) => update({ gamepadSpeed })}
              valueText={settings.gamepadSpeed === 5 ? 'Moyen' : `${settings.gamepadSpeed} / 9`}
              hint="Quand on maintient la croix ou le stick. 5 = moyen (5 jeux par seconde)."
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.gamepadAcceleration}
                onChange={(e) => update({ gamepadAcceleration: e.target.checked })}
              />
              Accélérer quand je maintiens la direction longtemps
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.gyroKeyboard}
                onChange={(e) => update({ gyroKeyboard: e.target.checked })}
              />
              Clavier virtuel : viser les touches en bougeant la manette (gyroscope, manettes PlayStation)
            </label>
            <SettingSlider
              label="Sensibilité du gyroscope"
              min={1}
              max={9}
              value={settings.gyroSensitivity}
              onChange={(gyroSensitivity) => update({ gyroSensitivity })}
              valueText={settings.gyroSensitivity === 5 ? 'Moyen' : `${settings.gyroSensitivity} / 9`}
              hint="5 = moyen : tourner la manette d'environ 30° traverse tout le clavier."
              disabled={!settings.gyroKeyboard}
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.guideButton}
                onChange={(e) => update({ guideButton: e.target.checked })}
              />
              Bouton Xbox / PS : ouvrir Gamer Room en plein écran, et le maintenir en jeu pour le menu
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.guideButtonPriority}
                disabled={!settings.guideButton}
                onChange={(e) => update({ guideButtonPriority: e.target.checked })}
              />
              Priorité à Gamer Room : ce bouton n'ouvre plus la Xbox Game Bar ni Steam
            </label>
            <p className="hint">
              Gamer Room change pour toi les réglages de Windows et de Steam. Game Bar : effet au prochain démarrage du
              PC. Steam : effet dès que Steam a été fermé une fois. Décoche la case pour tout remettre comme avant.
            </p>
          </>
        )}

        {tab === 'accounts' && (
          <AccountsSettings />
        )}

        {tab === 'libraries' && (
          <LibrarySettings enabled={settings.libraries} onChange={(libraries) => update({ libraries })} />
        )}

        {message && <p className={message.error ? 'error' : 'success'}>{message.text}</p>}

        <div className="form-actions">
          <span className="hint">Version {version}</span>
          <span className="spacer" />
          <button type="button" className="btn" onClick={() => window.api.checkUpdate()}>
            Vérifier les mises à jour
          </button>
          <button type="submit" className="btn btn-primary">
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  )
})

export default SettingsPanel
