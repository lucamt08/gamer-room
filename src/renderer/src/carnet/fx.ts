// Les petits EFFETS du carnet, joués une seule fois au bon moment (la « petite récompense » des réseaux sociaux) :
//  - J'aime : le cœur grossit d'un coup, et une poignée de points en jaillit ;
//  - une note : les étoiles s'allument une à une ; 5 étoiles : en plus, un anneau de lumière s'élargit autour ;
//  - une réaction, un conseil, un jeu mis dans la pile : la puce rebondit un peu.
// Ils passent par element.animate() (Web Animations) et jamais par une classe CSS : React réécrit les classes d'un
// élément à chaque changement, ce qui couperait l'effet en plein milieu.

/** Ressort doux (dépasse un peu, puis se pose). */
const SPRING = 'cubic-bezier(0.3, 1.5, 0.5, 1)'

/** Le cœur d'un bouton « J'aime » (ou du coup de cœur) : il grossit, et des points jaillissent tout autour. */
export function heartFx(button: Element): void {
  const icon = button.querySelector('svg')
  icon?.animate([{ transform: 'scale(0.55)' }, { transform: 'scale(1.3)', offset: 0.45 }, { transform: 'scale(1)' }], {
    duration: 500,
    easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)'
  })
  // (les points sont déjà dans le bouton, cachés : <Burst />)
  button.querySelectorAll<HTMLElement>('.ck-burst i').forEach((dot, index) => {
    const angle = index * 45 + (Math.random() * 18 - 9)
    const distance = 24 + Math.random() * 12
    dot.animate(
      [
        { transform: `rotate(${angle}deg) translateY(-6px) scale(1)`, opacity: 1 },
        { transform: `rotate(${angle}deg) translateY(-${distance}px) scale(0.2)`, opacity: 0 }
      ],
      { duration: 620, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
    )
  })
  button.querySelector('.ck-n')?.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
    duration: 380,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
  })
}

/** Les étoiles allumées d'une note s'allument une à une. `perfect` (5 étoiles) : un anneau de lumière en plus. */
export function starsFx(root: Element, perfect: boolean): void {
  root.querySelectorAll('svg.is-lit, .ck-stars svg').forEach((star, index) => {
    star.animate(
      [
        { transform: 'scale(0.35)', opacity: 0.3 },
        { transform: 'scale(1.22)', opacity: 1, offset: 0.6 },
        { transform: 'scale(1)', opacity: 1 }
      ],
      { duration: 460, delay: index * 55, easing: SPRING, fill: 'backwards' }
    )
  })
  if (perfect) {
    root.querySelector('.ck-ring')?.animate(
      [
        { transform: 'scale(0.9)', opacity: 0.9 },
        { transform: 'scale(1.18)', opacity: 0 }
      ],
      { duration: 800, delay: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
    )
  }
}

/** Une puce, un bouton : un petit rebond. */
export function popFx(element: Element | null | undefined): void {
  element?.animate([{ transform: 'scale(0.7)' }, { transform: 'scale(1.1)', offset: 0.55 }, { transform: 'scale(1)' }], {
    duration: 450,
    easing: SPRING
  })
}
