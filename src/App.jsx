import { useEffect, useState } from 'react'
import { ChamaError, dayOf, readChama } from './chama.js'
import Loans from './screens/Loans.jsx'
import Meeting from './screens/Meeting.jsx'
import Members from './screens/Members.jsx'
import Settings from './screens/Settings.jsx'
import Setup from './screens/Setup.jsx'

const KEY = 'chamahub'
const screens = { Meeting, Members, Loans, Settings }

function load() {
  try {
    const saved = localStorage.getItem(KEY)
    return { chama: saved ? readChama(JSON.parse(saved)) : null, notice: null }
  } catch {
    return { chama: null, notice: { text: "The saved records couldn't be read. Restore a backup to carry on." } }
  }
}

function save(chama) {
  try {
    if (chama) localStorage.setItem(KEY, JSON.stringify(chama))
    else localStorage.removeItem(KEY)
    return true
  } catch {
    return false
  }
}

export default function App() {
  const [{ chama, notice }, setState] = useState(load)
  const [screen, setScreen] = useState('Meeting')
  const today = dayOf(new Date())

  // Another tab changed the records
  useEffect(() => {
    const reload = (event) => { if (event.key === KEY || event.key === null) setState(load()) }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [])

  useEffect(() => {
    if (!notice) return
    const hide = setTimeout(() => setState((state) => ({ ...state, notice: null })), 9000)
    return () => clearTimeout(hide)
  }, [notice])

  /** Makes a change, saves it, and offers to undo it. Returns whether it worked. */
  function change(update, text) {
    try {
      const next = update(chama)
      if (!save(next)) throw new ChamaError("This browser couldn't save the change. Check that it isn't in private mode or out of space.")
      setState({ chama: next, notice: text ? { text, undo: chama } : null })
      return true
    } catch (error) {
      if (!(error instanceof ChamaError)) throw error
      setState({ chama, notice: { text: error.message, problem: true } })
      return false
    }
  }

  function undo() {
    save(notice.undo)
    setState({ chama: notice.undo, notice: null })
  }

  const Screen = screens[screen]
  return (
    <>
      {chama ? (
        <>
          <header>
            <h1>{chama.name}</h1>
            <nav aria-label="Screens">
              {Object.keys(screens).map((name) => (
                <button key={name} aria-current={name === screen ? 'page' : undefined}
                  onClick={() => { setScreen(name); if (notice?.problem) setState({ chama, notice: null }); window.scrollTo(0, 0) }}>{name}</button>
              ))}
            </nav>
          </header>
          <main><Screen key={screen} chama={chama} change={change} today={today} /></main>
        </>
      ) : <Setup change={(...args) => { setScreen('Meeting'); return change(...args) }} today={today} />}
      <div className="notice-area" role="status">
        {notice && (
          <p className={notice.problem ? 'notice problem' : 'notice'}>
            <span>{notice.text}</span>
            {notice.undo !== undefined && <button onClick={undo}>Undo</button>}
            <button onClick={() => setState({ chama, notice: null })}>Close</button>
          </p>
        )}
      </div>
    </>
  )
}
