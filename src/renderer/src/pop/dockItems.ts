// La BARRE D'ICÔNES de la DA « Pop » : sous la rangée de jeux, une seule ligne de boutons ronds, sans onglets.
// Chaque bouton ouvre directement une fenêtre (Nouveautés, Musique, Paramètres…) ; le détail (les bibliothèques
// une par une, chaque appli de musique…) est DANS ces fenêtres, pas sur l'accueil.
// Pendant une partie (hub ouvert avec le bouton Xbox / PS), « Reprendre » et « Forcer la fermeture » arrivent en
// premier.
//
// Ce fichier dit QUOI afficher. Il rend une « section » (home/sections.ts) à une seule ligne : la navigation
// d'AppConsole.tsx (← → choisissent, A valide) marche alors telle quelle. L'affichage est dans PopDock.tsx.

import { useMemo, type MutableRefObject } from 'react'
import type { Section, SectionActions, Tile } from '../home/sections'
import { t } from '@shared/i18n'
import { useLanguage } from '../i18n/language'

export function usePopDock(playing: string | null, actions: MutableRefObject<SectionActions>): Section[] {
  const lang = useLanguage()
  return useMemo(() => {
    const tiles: Tile[] = []
    if (playing) {
      tiles.push(
        { id: 'resume', label: t('Reprendre {playing}', { playing }), icon: 'resume', run: () => actions.current.resumeGame() },
        { id: 'kill', label: t('Forcer la fermeture'), icon: 'stop', run: () => actions.current.killGame() }
      )
    }
    tiles.push(
      { id: 'news', label: t('Nouveautés'), icon: 'news', run: () => actions.current.openNews() },
      { id: 'shop', label: t('Magasin'), icon: 'store', run: () => actions.current.openShop() },
      { id: 'carnet', label: t('Carnet de jeux'), icon: 'book', run: () => actions.current.openCarnet() },
      { id: 'search', label: t('Rechercher un jeu'), icon: 'search', run: () => actions.current.openSearch() },
      { id: 'pc', label: t('Jeux de ce PC'), icon: 'pc', run: () => actions.current.openPcImport() },
      { id: 'add', label: t('Ajouter un jeu (.exe)'), icon: 'plus', run: () => actions.current.addGame() },
      { id: 'manage', label: t('Gérer la bibliothèque'), icon: 'list', run: () => actions.current.openManage() },
      { id: 'party', label: t('Partie vocale'), icon: 'headset', run: () => actions.current.openParty() },
      { id: 'media', label: t('Lecteur audio'), icon: 'note', run: () => actions.current.openMedia('home') },
      { id: 'sound', label: t('Sortie du son'), icon: 'speaker', run: () => actions.current.openSound() },
      { id: 'controllers', label: t('Mes manettes'), icon: 'pad', run: () => actions.current.openControllers() },
      { id: 'appearance', label: t('Apparence'), icon: 'palette', run: () => actions.current.openSettings('appearance') },
      { id: 'settings', label: t('Paramètres'), icon: 'gear', run: () => actions.current.openSettings('general') }
    )
    return [{ id: 'dock', label: t('Menu'), tiles }]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, lang])
}
