import { newChama } from '../chama.js'
import { sampleChama } from '../sample.js'
import Restore from './Restore.jsx'

export default function Setup({ change, today }) {
  function submit(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    change(() => newChama({ ...form, members: form.members.split('\n') }), '')
  }

  return (
    <main className="setup">
      <section>
        <h1>ChamaHub</h1>
        <p className="lead">See who has paid, whose turn it is, and what is out on loan.</p>
        <p>For the treasurer of a savings group. The records stay in this browser and aren't sent anywhere.</p>
        <button className="main" onClick={() => change(() => sampleChama(today), 'This is an invented group, so change anything you like.')}>
          Try it with a sample group
        </button>
      </section>
      <form onSubmit={submit}>
        <h2>Set up your chama</h2>
        <label>Name of the chama<input name="name" required maxLength={60} autoComplete="off" /></label>
        <div className="pair">
          <label>Meets every
            <select name="every" defaultValue="month"><option value="month">Month</option><option value="week">Week</option></select>
          </label>
          <label>First meeting<input name="start" type="date" required defaultValue={today} /></label>
        </div>
        <div className="pair">
          <label>Merry-go-round, each<input name="pot" inputMode="numeric" required placeholder="2000" /></label>
          <label>Savings, each<input name="savings" inputMode="numeric" required placeholder="1000" /></label>
        </div>
        <p className="hint">In shillings, for each meeting. Write 0 for one you don't use.</p>
        <label>Members, one on each line, in the order they receive
          <textarea name="members" rows={5} required />
        </label>
        <button className="main">Start</button>
        <Restore change={change} />
      </form>
    </main>
  )
}
