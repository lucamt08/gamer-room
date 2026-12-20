// Petits dessins des points de sauvegarde (traits de la couleur du texte : ils suivent la palette).

export type SaveIconName = 'clock' | 'flag' | 'shield' | 'pin' | 'plus' | 'cloud' | 'info' | 'check' | 'user' | 'pencil'

export function SaveIcon({ name }: { name: SaveIconName }) {
  return (
    <svg className="save-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {draw(name)}
    </svg>
  )
}

function draw(name: SaveIconName) {
  switch (name) {
    case 'clock':
      return (
        <>
          <circle cx={12} cy={12} r={8.5} />
          <path d="M12 7.5V12l3 2" />
        </>
      )
    case 'flag':
      return <path d="M6 21V4M6 4.5h10.5l-2 4 2 4H6" />
    case 'shield':
      return <path d="M12 3.2 5 6v5.6c0 4.3 3 7.6 7 9.2 4-1.6 7-4.9 7-9.2V6z" />
    case 'pin':
      return <path d="M9 3.5h6M10 3.5v5.2L7 12.5h10l-3-3.8V3.5M12 12.5V20" />
    case 'plus':
      return <path d="M12 6v12M6 12h12" />
    case 'user':
      return (
        <>
          <circle cx={12} cy={8} r={3.8} />
          <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
        </>
      )
    case 'pencil':
      return <path d="M4 20l1.2-4.6L15.8 4.8a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z M13.5 7l3.5 3.5" />
    case 'cloud':
      return <path d="M7.5 18.5h9.2a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7.5 18.5z" />
    case 'check':
      return <path d="m5 12.5 4.2 4.2L19 7" />
    case 'info':
      return (
        <>
          <circle cx={12} cy={12} r={8.5} />
          <path d="M12 11v5.5M12 7.6v.2" />
        </>
      )
  }
}
