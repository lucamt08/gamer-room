// Les étoiles d'une note sont-elles choisies (au clavier ou à la manette) ? La légende des contrôles dit alors
// « ← → Note » au lieu de « Parcourir » (pages/CarnetPage.tsx, CarnetPanel.tsx).
// (Dans un fichier à part : un fichier de composant React qui exporte aussi un hook ne se recharge plus tout seul
// pendant le développement, « Fast Refresh ».)
import { useEffect, useState, type RefObject } from 'react'

export function useStarsFocused(root: RefObject<HTMLElement | null>): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const element = root.current
    if (!element) return
    const update = (): void => setOn(document.activeElement?.closest('.ck-pick') != null)
    element.addEventListener('focusin', update)
    element.addEventListener('focusout', update)
    return () => {
      element.removeEventListener('focusin', update)
      element.removeEventListener('focusout', update)
    }
  }, [root])
  return on
}
