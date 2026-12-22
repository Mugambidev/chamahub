import { useState } from 'react'
import { currentMeeting, isMember, kitty, longDay, meetingDay, meetingTotals, money, paidAt, payOut, ratesAt, remove, setPayment, summary, turns } from '../chama.js'
import Ring from './Ring.jsx'

export default function Meeting({ chama, change, today }) {
  const latest = currentMeeting(chama, today)
  const [meeting, setMeeting] = useState(latest)
  const [chosen, setChosen] = useState('')
  const totals = meetingTotals(chama, meeting)
  const { pot } = ratesAt(chama, meeting)
  const order = turns(chama, meeting)
  const nameFor = (id) => chama.members.find((member) => member.id === id).name
  const paidOut = totals.payouts.reduce((total, payout) => total + payout.amount, 0)
  const receiver = order.find((member) => member.id === chosen)
    ?? chama.members.find((member) => member.id === totals.payouts[0]?.memberId) ?? order[0]
  const waiting = totals.members.filter((member) => isMember(member, meeting) && paidAt(chama, meeting, member.id) < totals.each).length

  const go = (step) => { setMeeting(meeting + step); setChosen('') }

  return (
    <>
      <div className="title">
        <div>
          <h2>{longDay(meetingDay(chama, meeting))}</h2>
          <p>Meeting {meeting + 1}{meetingDay(chama, meeting) > today ? ', not held yet' : ''}</p>
        </div>
        <div className="buttons">
          <button disabled={meeting === 0} onClick={() => go(-1)}>Earlier</button>
          <button disabled={meeting >= latest} onClick={() => go(1)}>Later</button>
        </div>
      </div>

      <div className="columns">
        <section>
          <h3>Contributions</h3>
          <p className="figures">
            <strong>{money(totals.collected)}</strong> of {money(totals.expected)}. {waiting ? `${waiting} still to pay.` : 'Everyone has paid.'}
          </p>
          <ul className="rows">
            {totals.members.map((member) => (
              <Contribution key={`${meeting} ${member.id} ${paidAt(chama, meeting, member.id)}`} member={member} each={totals.each}
                paid={paidAt(chama, meeting, member.id)}
                save={(amount) => change((old) => setPayment(old, meeting, member.id, amount), `Saved for ${member.name}.`)} />
            ))}
          </ul>
        </section>

        <section className="side">
          {(pot > 0 || paidOut > 0) && (
            <>
              <h3>Merry-go-round</h3>
              <Ring members={totals.members} receiver={receiver} paid={(member) => paidAt(chama, meeting, member.id) >= totals.each}
                amount={paidOut || totals.potLeft} caption={paidOut ? 'received' : 'to receive'} />
              {totals.potLeft > 0 && (
                <>
                  <label>Pay to
                    <select value={receiver?.id} onChange={(event) => setChosen(event.target.value)}>
                      {order.map((member, index) => <option key={member.id} value={member.id}>{member.name}{index === 0 ? ' (next in turn)' : ''}</option>)}
                    </select>
                  </label>
                  <button className="main" disabled={!receiver}
                    onClick={() => change((old) => payOut(old, meeting, receiver.id, today), `Paid ${money(totals.potLeft)} to ${receiver.name}.`)}>
                    Pay out {money(totals.potLeft)}
                  </button>
                  {waiting > 0 && <p className="hint">Not everyone has paid. You can pay out the rest when it comes in.</p>}
                </>
              )}
              {totals.payouts.map((payout) => (
                <p className="record" key={payout.id}>
                  {money(payout.amount)} paid to {nameFor(payout.memberId)} on {longDay(payout.day)}
                  <button className="quiet" onClick={() => change((old) => remove(old, 'payouts', payout.id), 'Payout removed.')}>Remove</button>
                </p>
              ))}
            </>
          )}
          <h3>Tell the group</h3>
          <p>{money(kitty(chama))} is available to lend.</p>
          <a className="button" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(summary(chama, meeting))}`}>Send summary on WhatsApp</a>
        </section>
      </div>
    </>
  )
}

function Contribution({ member, each, paid, save }) {
  const [editing, setEditing] = useState(false)

  function submit(event) {
    event.preventDefault()
    if (save(new FormData(event.currentTarget).get('amount'))) setEditing(false)
  }

  if (editing) {
    return (
      <li>
        <form className="inline" onSubmit={submit}>
          <label>{member.name} paid<input name="amount" inputMode="numeric" defaultValue={paid || ''} autoFocus required /></label>
          <button className="main">Save</button>
          <button type="button" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      </li>
    )
  }
  return (
    <li>
      <span className="name">{member.name}</span>
      <span className={paid >= each ? 'state good' : paid ? 'state part' : 'state'}>
        {paid >= each ? `Paid ${money(paid)}` : paid ? `${money(paid)}, ${money(each - paid)} left` : 'Not paid'}
      </span>
      <span className="buttons">
        {paid < each && <button onClick={() => save(each)} aria-label={`Mark ${member.name} as paid`}>Paid</button>}
        <button className="quiet" onClick={() => setEditing(true)} aria-label={`Change what ${member.name} paid`}>{paid ? 'Change' : 'Part paid'}</button>
      </span>
    </li>
  )
}
