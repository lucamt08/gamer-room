// Le calque des animations de lancement : les éléments que draw.ts pose, image par image. React ne les dessine qu'une
// fois. Un seul par fenêtre (le hub, le rideau). Ils sont posés côte à côte, sans boîte autour : la lumière sur la boîte se
// mélange à elle (`mix-blend-mode`), ce qui ne marche pas à travers un groupe.
import { memo } from 'react'
import './layer.css'

function FilmLayer() {
  return (
    <>
      <div className="film film-ground" data-film="ground" />
      <div className="film film-half film-half-top" data-film="halfTop">
        <i />
        <b />
      </div>
      <div className="film film-half film-half-bottom" data-film="halfBottom">
        <i />
        <b />
      </div>
      <div className="film film-drape" data-film="drape">
        <div className="film-drape-art" data-film="art" />
        <div className="film-drape-shade" data-film="artShade" />
        <div className="film-drape-side" data-film="artSide" />
      </div>
      <div className="film film-hem" data-film="hem" />
      <div className="film film-halo" data-film="halo" />
      <div className="film film-glow" data-film="glow" />
      <div className="film film-beam" data-film="beam" />
      <div className="film film-line" data-film="line">
        <s />
        <i />
        <b />
        <u />
      </div>
      <canvas className="film film-veil" data-film="veil" />
      <div className="film film-foot" data-film="foot" />
      <div className="film film-black" data-film="black" />
    </>
  )
}
export default memo(FilmLayer)
