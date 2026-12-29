// Les petits bruits de Gamer Room et le son des bandes-annonces : dans la page « Son » (Sound.tsx, fullpage/SoundPage.tsx). Ce
// sont les mêmes réglages que dans les Paramètres (settings/groups.tsx).
import type { ReactElement } from 'react'
import { noiseItems } from './settings/groups'
import { OneSetting } from './settings/OneSetting'

/** `without` : celui qui est déjà montré ailleurs dans la page. */
export const Noises = ({ without }: { without?: string }): ReactElement => (
  <div className="gm-list pn-settings">
    {noiseItems()
      .filter((item) => item.id !== without)
      .map((item) => (
        <OneSetting key={item.id} item={item} />
      ))}
  </div>
)
