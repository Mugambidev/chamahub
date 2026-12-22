import { cash, ChamaError, currentMeeting, longDay, meetingDay, money, ratesAt, setRates } from '../chama.js'
import Restore from './Restore.jsx'

export default function Settings({ chama, change, today }) {
  const meeting = currentMeeting(chama, today)
  const rates = chama.rates.at(-1)
  const now = ratesAt(chama, meeting)

  function submit(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    change((old) => {
      const name = form.name.trim()
      const loanRate = Number(form.loanRate)
      if (!name) throw new ChamaError('Give the chama a name.')
      const same = form.pot === String(rates.pot) && form.savings === String(rates.savings)
      return { ...(same ? old : setRates(old, form.pot, form.savings, meeting).chama), name, loanRate }
    }, 'Settings saved.')
  }

  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(chama, null, 2)], { type: 'application/json' }))
    link.download = `chamahub-${today}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <>
      <div className="title"><h2>Settings</h2></div>
      <div className="columns">
        <section>
          <form onSubmit={submit}>
            <label>Name of the chama<input name="name" defaultValue={chama.name} required maxLength={60} autoComplete="off" /></label>
            <div className="pair">
              <label>Merry-go-round, each<input name="pot" inputMode="numeric" defaultValue={rates.pot} required /></label>
              <label>Savings, each<input name="savings" inputMode="numeric" defaultValue={rates.savings} required /></label>
            </div>
            <p className="hint">New amounts start at the first meeting with no payments recorded. Earlier meetings stay as they were.
              {rates !== now && ` From ${longDay(meetingDay(chama, rates.from))}: ${money(rates.pot + rates.savings)} each.`}</p>
            <label>Usual loan interest, % a month<input name="loanRate" type="number" min="0" max="100" step="0.1" defaultValue={chama.loanRate} required /></label>
            <button className="main">Save</button>
          </form>
        </section>
        <section className="side">
          <h3>Cash check</h3>
          <p>There should be <strong>{money(cash(chama))}</strong> in hand or in the account.</p>
          <h3>Backup</h3>
          <p>The records are only in this browser. Clearing its data deletes them, so download a backup after each meeting.</p>
          <button onClick={download}>Download backup</button>
          <Restore change={change} />
          <h3>Start again</h3>
          <button onClick={() => { if (window.confirm(`Delete all records for ${chama.name} from this browser?`)) change(() => null, 'All records deleted.') }}>Delete all records</button>
        </section>
      </div>
    </>
  )
}
