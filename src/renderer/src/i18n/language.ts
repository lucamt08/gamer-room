// La langue, côté interface. Chargé en TOUT PREMIER par chaque fenêtre (intro/introBoot.ts et main.tsx) : les textes
// sont là avant le premier affichage. Le processus principal les donne (main/appLanguage.ts), puis prévient quand le
// joueur change de langue dans les Paramètres : tout se réécrit alors sur place, sans recharger la fenêtre.
import { useSyncExternalStore } from 'react'
import { setLanguagePack, type LanguagePack } from '@shared/i18n'

const listeners = new Set<() => void>()
/** Augmente à chaque changement de langue. */
let version = 0

function apply(pack: LanguagePack): void {
  setLanguagePack(pack)
  // (la langue de la page : Windows choisit d'après elle la bonne police pour le japonais ou le chinois, et la voix
  // d'un lecteur d'écran)
  document.documentElement.lang = pack.locale
}

apply(window.api.getLanguage())
window.api.onLanguageChanged((pack) => {
  apply(pack)
  version++
  listeners.forEach((listener) => listener())
})

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Redessine le composant quand la langue change, et renvoie un numéro qui change avec elle : à mettre dans la liste
 * d'un `useMemo` / `useEffect` qui prépare des textes. (La racine l'utilise, main.tsx : tout l'écran suit.)
 */
export const useLanguage = (): number => useSyncExternalStore(subscribe, () => version)
