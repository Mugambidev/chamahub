import { useState } from 'react'
import { addMember, currentMeeting, endMembership, longDay, meetingDay, memberTotals, money, paidAt, renameMember, statement } from '../chama.js'

export default function Members({ chama, change, today }) {
  const [openId, setOpenId] = useState(null)
  const meeting = currentMeeting(chama, today)
  const open = chama.members.find((member) => member.id === openId)
  if (open) return <Member chama={chama} member={open} change={change} today={today} meeting={meeting} close={() => setOpenId(null)} />

  function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const name = new FormData(form).get('name')
    if (change((old) => addMember(old, name, meeting), `${name.trim()} added.`)) form.reset()
  }

  return (
    <>
      <div className="title"><h2>Members</h2></div>
      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Savings</th><th>Owes</th><th>Loan</th></tr></thead>
          <tbody>
            {chama.members.map((member) => {
              const totals = memberTotals(chama, member, today)
              return (
                <tr key={member.id}>
                  <td><button className="link" onClick={() => { setOpenId(member.id); window.scrollTo(0, 0) }}>{member.name}</button>{member.left !== null && <small> left</small>}</td>
                  <td>{money(totals.savings)}</td>
                  <td className={totals.owes ? 'bad' : ''}>{totals.owes ? money(totals.owes) : 'Nothing'}</td>
                  <td>{totals.loans ? money(totals.loans) : 'None'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <form className="inline add" onSubmit={add}>
        <label>New member<input name="name" required maxLength={60} autoComplete="off" /></label>
        <button className="main">Add</button>
      </form>
      <p className="hint">They contribute from the meeting on {longDay(meetingDay(chama, meeting))}, and join the end of the merry-go-round order.</p>
    </>
  )
}

function Member({ chama, member, change, today, meeting, close }) {
  const totals = memberTotals(chama, member, today)
  const lines = statement(chama, member)

  function rename(event) {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get('name')
    change((old) => renameMember(old, member.id, name), 'Name saved.')
  }

  // A member who paid for this meeting leaves after it
  const end = () => change(
    (old) => endMembership(old, member.id, paidAt(old, meeting, member.id) ? meeting + 1 : meeting, today),
    `${member.name} is no longer in the chama.`)

  return (
    <>
      <button className="back no-print" onClick={close}>All members</button>
      <div className="title">
        <div><h2>{member.name}</h2><p>{chama.name}, {longDay(today)}</p></div>
        <button className="no-print" onClick={() => window.print()}>Print statement</button>
      </div>
      <dl className="totals">
        <div><dt>Savings</dt><dd>{money(totals.savings)}</dd></div>
        <div><dt>From the merry-go-round</dt><dd>{money(totals.received)}</dd></div>
        <div><dt>Owes in contributions</dt><dd>{money(totals.owes)}</dd></div>
        <div><dt>Loan balance</dt><dd>{money(totals.loans)}</dd></div>
      </dl>
      {lines.length ? (
        <div className="scroll">
          <table className="statement">
            <thead><tr><th>Date</th><th>What</th><th>Paid in</th><th>Received</th></tr></thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={index}><td>{longDay(line.day)}</td><td>{line.what}</td><td>{line.paid ? money(line.paid) : ''}</td><td>{line.received ? money(line.received) : ''}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>Nothing recorded yet.</p>}
      <form className="inline add no-print" onSubmit={rename}>
        <label>Name<input key={member.name} name="name" defaultValue={member.name} required maxLength={60} autoComplete="off" /></label>
        <button>Save name</button>
      </form>
      {member.left === null && <button className="quiet no-print" onClick={end}>End membership</button>}
    </>
  )
}
