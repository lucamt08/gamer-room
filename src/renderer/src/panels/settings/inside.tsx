// Les réglages qui ont besoin de plus qu'une ligne : la langue, la boîte mail, le compte, les copies des sauvegardes, les autres
// styles du hub, Flawless Widescreen. Chacun est une page de plus dans les Paramètres, ouverte par sa ligne (groups.tsx).
import { useEffect, useState, type ReactElement } from 'react'
import type { FwsStatus, Settings } from '@shared/types'
import { LANGUAGES, language, languageInfo, t, tn, type LanguageChoice, type LanguageId } from '@shared/i18n'
import { isMailUrl, MAIL_PROVIDERS, mailName } from '@shared/mailProviders'
import type { SavesInfo } from '@shared/saves'
import GamerRoomAccount from '../../components/GamerRoomAccount'
import SavesHelp from '../../components/saves/SavesHelp'
import { dayText, sizeText } from '../../components/saves/SavesSettings'
import '../../components/saves/savesSettings.css'
import { Icon } from '../../gamemenu/icons'
import { forgetBefore, readBefore, rememberBefore, translatedName } from '../../i18n/languageBefore'
import { richn } from '../../i18n/rich'
import { changeSettings, saveNow, useSettings } from '../../settingsStore'
import { cleanError } from '../../utils'
import { Field, Row, SubTitle } from '../bricks'
import { askHub } from '../openPage'

const Check = (): ReactElement => <Icon name="check" />

// ------------------------------------------------------------------------------------------- La langue
export const languageState = ({ language: choice }: Settings): string => (choice === 'auto' ? t('Automatique') : languageInfo(choice).name)

/** Chaque langue est écrite dans CETTE langue ; après un changement, « Revenir au français » reste en haut, dans la langue d'avant. */
export function LanguagePage(): ReactElement | null {
  const settings = useSettings()
  /** La langue de Windows (celle d'« Automatique »). */
  const [system, setSystem] = useState<LanguageId | null>(null)
  useEffect(() => void window.api.systemLanguage().then(setSystem), [])
  if (!settings) return null
  const choice = settings.language
  const before = readBefore()
  const pick = (next: LanguageChoice): void => {
    if (next === choice) return
    rememberBefore(choice)
    changeSettings({ language: next }, 'now')
  }
  return (
    <div className="gm-list">
      {before && before.language !== language() && (
        <Row
          k="back-to-mine"
          first
          icon="left"
          title={<span lang={languageInfo(before.language).locale}>{languageInfo(before.language).back}</span>}
          onPress={() => {
            changeSettings({ language: before.choice }, 'now')
            forgetBefore()
          }}
        />
      )}
      <Row k="auto" first={choice === 'auto'} title={t('Automatique')} about={system ? t('La langue de Windows : {langue}', { langue: languageInfo(system).name }) : t('La langue de Windows')} lit={choice === 'auto'} end={choice === 'auto' && <Check />} onPress={() => pick('auto')} />
      {LANGUAGES.map((one) => {
        const translated = translatedName(one.id)
        const here = choice === one.id
        return <Row key={one.id} k={one.id} first={here} title={<span lang={one.locale}>{one.name}</span>} about={one.id === language() || translated === one.name ? undefined : translated} lit={here} end={here && <Check />} onPress={() => pick(one.id)} />
      })}
    </div>
  )
}

// ------------------------------------------------------------------------------------------- La boîte mail (« Mes mails »)
export const mailState = ({ mailUrl }: Settings): string => (mailUrl ? mailName(mailUrl) : t('Pas encore choisie'))

export function MailPage(): ReactElement | null {
  const settings = useSettings()
  const [wrong, setWrong] = useState(false)
  if (!settings) return null
  const { mailUrl } = settings
  const known = MAIL_PROVIDERS.some((one) => one.url === mailUrl)
  const pick = (url: string): void => {
    setWrong(false)
    changeSettings({ mailUrl: url })
  }
  return (
    <>
      <p className="gm-say">
        {t("Quand un launcher t'envoie un code par mail pendant une connexion, « Mes mails » (sous sa fenêtre) ouvre cette page dans ton navigateur, sans quitter Gamer Room. Gamer Room ne lit jamais tes mails.")}
      </p>
      <div className="gm-list">
        {MAIL_PROVIDERS.map((one, i) => {
          const here = one.url === mailUrl
          return <Row key={one.url} k={one.name} first={here || (!known && i === 0)} title={one.name} lit={here} end={here && <Check />} onPress={() => pick(one.url)} />
        })}
        <Field
          k="other-mail"
          title={t('Une autre adresse')}
          about={wrong ? t('Il faut l’adresse d’un site, qui commence par https://') : undefined}
          value={known ? '' : mailUrl}
          empty="https://…"
          onDone={(value) => (isMailUrl(value) ? pick(value.trim()) : value.trim() ? setWrong(true) : !known && pick(''))}
        />
      </div>
    </>
  )
}

// ------------------------------------------------------------------------------------------- Le compte Gamer Room
/** (la même page que dans les DA de test et au premier démarrage : ses champs et ses étapes ne changent pas) */
export const AccountPage = (): ReactElement => (
  <div className="pn-account">
    <GamerRoomAccount />
  </div>
)

// ------------------------------------------------------------------------------------------- Les sauvegardes
function useSaves(): SavesInfo | null {
  const [info, setInfo] = useState<SavesInfo | null>(null)
  useEffect(() => void window.api.savesInfo().then(setInfo), [])
  return info
}

/** Où sont rangées les copies, et quels jeux en ont. */
export function SavesFolder(): ReactElement {
  const info = useSaves()
  return (
    <>
      <p className="saves-path">{info?.folder ?? '…'}</p>
      <p className="gm-say">
        {t('Un dossier par jeu, puis un par copie : les fichiers de sauvegarde y sont copiés tels quels. Si OneDrive garde tes Documents, tes copies sont aussi gardées en ligne.')}
      </p>
      {info && info.copied.length > 0 && (
        <>
          <SubTitle end={<small>{info.copied.length}</small>}>{t('Jeux copiés')}</SubTitle>
          <div className="gm-list">
            {info.copied.map((game, i) => (
              <Row key={`${game.name}|${game.lastAt}`} first={i === 0} title={game.name} about={`${tn(game.copies, '{n} copie', '{n} copies')} · ${sizeText(game.sizeBytes)}`} end={dayText(game.lastAt)} />
            ))}
          </div>
        </>
      )}
      {info && info.copied.length === 0 && <p className="gm-say">{t('Aucune copie pour l’instant')}</p>}
    </>
  )
}

/** D'où Gamer Room sait où sont les parties (la liste de Ludusavi). */
export function SavesList(): ReactElement {
  const info = useSaves()
  return (
    <>
      <p className="gm-say">
        {t('Gamer Room sait où chaque jeu range ses parties grâce à la liste du projet Ludusavi, faite à partir de PCGamingWiki et tenue à jour par les joueurs. Elle est relue toute seule une fois par jour.')}
      </p>
      {info && (
        <p className="gm-say">
          {info.knownGames == null
            ? t('La liste n’est pas encore lue.')
            : `${tn(info.totalGames, 'Dans ta bibliothèque : {connus} sur {n} jeu y est.', 'Dans ta bibliothèque : {connus} sur {n} jeux y sont.', { connus: info.knownGames })} ${t('Les autres n’ont pas de copies (le plus souvent : des parties en ligne).')}`}
          {info.manifestCheckedAt ? ` ${t('Regardée le {date}.', { date: dayText(info.manifestCheckedAt) })}` : ''}
        </p>
      )}
    </>
  )
}

export function SavesGuide(): ReactElement | null {
  const settings = useSettings()
  return settings && <SavesHelp kept={settings.savesKept} />
}

// ------------------------------------------------------------------------------------------- Les autres styles du hub
export function StylesPage(): ReactElement | null {
  const settings = useSettings()
  if (!settings) return null
  const styles: { id: Settings['homeStyle']; name: string; about: string }[] = [
    { id: 'classic', name: t('Gamer Room (original)'), about: t("L'étagère en 3D, son fond animé et le menu en dessous.") },
    { id: 'console', name: t('Nouvelle DA (test)'), about: t('Un accueil de console : jaquettes plates, sections, fiche en carte.') },
    { id: 'cinema', name: t('Cinéma (test)'), about: t('Le jeu choisi en plein écran comme une affiche, un bandeau de vignettes, des sons feutrés.') },
    { id: 'pop', name: t('Pop (test)'), about: t('Un fond uni, de grandes tuiles carrées, une barre de boutons ronds, des petits sons clairs.') }
  ]
  return (
    <>
      <p className="gm-say">{t('Le hub se recharge dans le style choisi. Pour revenir ensuite : Paramètres, Apparence, « Style du hub ».')}</p>
      <div className="gm-list">
        {styles.map((one) => {
          const here = one.id === settings.homeStyle
          return (
            <Row
              key={one.id}
              k={one.id}
              first={here}
              title={one.name}
              about={one.about}
              lit={here}
              end={here && <Check />}
              onPress={() => {
                if (here) return
                changeSettings({ homeStyle: one.id })
                // (le hub se recharge en l'apprenant, App.tsx : le menu sur le côté lui laisse la place)
                void saveNow().then(() => askHub({ do: 'home' }))
              }}
            />
          )
        })}
      </div>
    </>
  )
}

// ------------------------------------------------------------------------------------------- Flawless Widescreen
export function WidescreenPage(): ReactElement | null {
  const [status, setStatus] = useState<FwsStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => void window.api.fwsStatus().then(setStatus), [])
  if (!status) return null
  const run = async (action: () => Promise<FwsStatus>): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(null)
    await action().then(setStatus, (e) => setError(cleanError(e)))
    setBusy(false)
  }
  return (
    <>
      <p className="gm-say">
        {status.folder ? (
          <>
            {richn(status.moduleCount, 'Trouvé dans {dossier} — {n} correctif installé.', 'Trouvé dans {dossier} — {n} correctifs installés.', { dossier: <strong>{status.folder}</strong> })}{' '}
            {t("Au lancement d'un jeu qui a un correctif, Gamer Room ouvre Flawless Widescreen avec « Fix Enabled » déjà coché (réglable jeu par jeu dans « {bouton} »).", { bouton: t('Réglages du jeu') })}
          </>
        ) : (
          t("Pas trouvé sur ce PC. S'il est installé, indique son dossier.")
        )}
      </p>
      {status.folder && (
        <p className="gm-say">
          {status.authorized
            ? t('✔ Autorisation administrateur donnée : Flawless Widescreen se lance sans fenêtre de confirmation.')
            : t('Flawless Widescreen a besoin des droits administrateur. Autorise-le une seule fois (sinon ce sera demandé au premier lancement).')}
        </p>
      )}
      <div className="gm-list">
        {status.folder && !status.authorized && <Row k="allow" first icon="check" title={t('Autoriser (une seule fois)')} onPress={() => void run(window.api.fwsAuthorize)} />}
        <Row k="folder" first={!status.folder || status.authorized} title={status.folder ? t('Changer de dossier…') : t('Indiquer son dossier…')} onPress={() => void run(window.api.fwsPickFolder)} />
      </div>
      {error && <p className="gm-say pn-no">{error}</p>}
    </>
  )
}
