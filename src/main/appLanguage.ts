// La langue de Gamer Room, côté processus principal : quelle langue est choisie, ses textes, et comment la dire aux
// sites qui donnent les fiches des jeux (Steam, GOG, Epic, Wikipédia).
//
//  - Le réglage (Paramètres › Langue) vaut « auto » au départ : la langue de Windows, si Gamer Room la parle.
//  - Les textes traduits sont dans shared/i18n/locales/ ; ici on lit SEULEMENT le fichier de la langue choisie.
//  - Chaque fenêtre reçoit ces textes dès son chargement (IPC.getLanguage), puis à chaque changement
//    (IPC.languageChanged) : tout change tout de suite, sans redémarrer.
//  - Steam renvoie la fiche d'un jeu DANS LA LANGUE DEMANDÉE : description, genres, avis… et même la bande-annonce,
//    quand l'éditeur en a fait une par langue. Toutes les demandes à Steam passent donc par steamLanguage().

import { app, BrowserWindow, ipcMain } from 'electron'
import { IPC } from '@shared/ipc'
import { isLanguage, languageInfo, matchLanguage, matchLocale, setLanguagePack, type Dictionary, type LanguageId, type LanguagePack, language } from '@shared/i18n'
import { getSettings } from './settings'

/** Le fichier de textes de chaque langue (le français est déjà écrit dans le code). */
const DICTIONARIES: Record<Exclude<LanguageId, 'fr'>, () => Promise<{ default: unknown }>> = {
  en: () => import('@shared/i18n/locales/en.json'),
  es: () => import('@shared/i18n/locales/es.json'),
  de: () => import('@shared/i18n/locales/de.json'),
  it: () => import('@shared/i18n/locales/it.json'),
  pt: () => import('@shared/i18n/locales/pt.json'),
  nl: () => import('@shared/i18n/locales/nl.json'),
  pl: () => import('@shared/i18n/locales/pl.json'),
  tr: () => import('@shared/i18n/locales/tr.json'),
  ru: () => import('@shared/i18n/locales/ru.json'),
  ja: () => import('@shared/i18n/locales/ja.json'),
  zh: () => import('@shared/i18n/locales/zh.json')
}

let pack: LanguagePack = { language: 'fr', locale: 'fr-FR', dictionary: {} }
const listeners: (() => void)[] = []

/** Les langues de Windows, la préférée d'abord (« fr-FR », « en-US »…). */
function systemLanguages(): string[] {
  return [...app.getPreferredSystemLanguages(), app.getLocale()].filter(Boolean)
}

/** La langue de Windows, parmi celles de Gamer Room (affichée à côté de « Automatique »). */
export const systemLanguage = (): LanguageId => matchLanguage(systemLanguages())

/** Les textes d'une langue. Un texte pas encore traduit s'affiche en anglais, plutôt qu'en français. */
async function loadDictionary(id: LanguageId): Promise<Dictionary> {
  if (id === 'fr') return {}
  const english = (await DICTIONARIES.en()).default as Dictionary
  if (id === 'en') return english
  return { ...english, ...((await DICTIONARIES[id]()).default as Dictionary) }
}

let lastAsked = 0

/** Applique la langue choisie dans les Paramètres (au démarrage, puis à chaque changement). */
export async function applyLanguage(): Promise<void> {
  const choice = getSettings().language
  const id = isLanguage(choice) ? choice : systemLanguage()
  const asked = ++lastAsked
  const dictionary = await loadDictionary(id)
  if (asked !== lastAsked) return // (une autre langue a été choisie entre-temps)
  const changed = id !== pack.language
  pack = { language: id, locale: matchLocale(id, systemLanguages()), dictionary }
  setLanguagePack(pack)
  if (!changed) return
  console.log(`[langue] Gamer Room est maintenant en « ${id} »`)
  for (const listener of listeners) listener()
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IPC.languageChanged, pack)
  }
}

/** Prévient quand la langue change : ce qui garde des textes en mémoire (nouveautés, magasin…) les oublie. */
export function onLanguageChange(listener: () => void): void {
  listeners.push(listener)
}

/** Chaque fenêtre demande ses textes avant de s'afficher (réponse immédiate : preload/index.ts). */
export function registerLanguageIpc(): void {
  ipcMain.on(IPC.getLanguage, (event) => (event.returnValue = pack))
  ipcMain.handle(IPC.getSystemLanguage, () => systemLanguage())
}

/** La langue de l'appli (« fr », « en »…). */
export const appLanguage = (): LanguageId => language()

/** La langue de l'appli, comme Steam l'écrit : « french », « english »… */
export const steamLanguage = (): string => languageInfo(language()).steam

/** La langue de l'appli, comme GOG l'écrit : « fr-FR »… */
export const gogLanguage = (): string => languageInfo(language()).gog

/** La langue de l'appli, comme Epic l'écrit : « fr », « en-US »… */
export const epicLanguage = (): string => languageInfo(language()).epic

/**
 * Le pays du joueur, celui de Windows (ex. « FR » ; « US » si inconnu). Steam en a besoin pour la recherche
 * et pour choisir la classification d'âge du pays (PEGI en Europe, ESRB aux États-Unis, USK en Allemagne…).
 * (Il ne dépend pas de la langue choisie : les prix restent ceux du pays du joueur.)
 */
export function playerCountry(): string {
  return app.getLocaleCountryCode() || 'US'
}
