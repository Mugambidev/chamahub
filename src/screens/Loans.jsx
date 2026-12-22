import { useState } from 'react'
import { isMember, currentMeeting, kitty, lend, loanState, longDay, money, remove, repay } from '../chama.js'

export default function Loans({ chama, change, today }) {
  const loans = chama.loans.map((loan) => ({ ...loan, ...loanState(chama, loan, today) })).sort((a, b) => a.due.localeCompare(b.due))
  const open = loans.filter((loan) => loan.balance > 0)
  const done = loans.filter((loan) => loan.balance === 0)
  const out = open.reduce((total, loan) => total + loan.balance, 0)
  const meeting = currentMeeting(chama, today)
  const card = (loan) => <Loan key={loan.id} loan={loan} chama={chama} change={change} today={today} />

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { memberId, amount, rate, months, day } = Object.fromEntries(new FormData(form))
    if (change((old) => lend(old, { memberId, amount, rate: Number(rate), months: Number(months), day }), 'Loan recorded.')) form.reset()
  }

  return (
    <>
      <div className="title"><h2>Loans</h2></div>
      <dl className="totals">
        <div><dt>Available to lend</dt><dd>{money(kitty(chama))}</dd></div>
        <div><dt>Still to be repaid</dt><dd>{money(out)}</dd></div>
      </dl>
      <div className="columns">
        <section>
          <h3>Being repaid</h3>
          {open.length ? open.map(card) : <p>No loans are being repaid.</p>}
          {done.length > 0 && <><h3>Repaid</h3>{done.map(card)}</>}
        </section>
        <section className="side">
          <h3>New loan</h3>
          <form onSubmit={submit}>
            <label>Member
              <select name="memberId" required defaultValue="">
                <option value="" disabled>Choose</option>
                {chama.members.filter((member) => isMember(member, meeting)).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
              </select>
            </label>
            <label>Amount in shillings<input name="amount" inputMode="numeric" required /></label>
            <div className="pair">
              <label>Months to repay<input name="months" type="number" min="1" max="60" defaultValue="3" required /></label>
              <label>Interest, % a month<input name="rate" type="number" min="0" max="100" step="0.1" defaultValue={chama.loanRate} required /></label>
            </div>
            <label>Date<input name="day" type="date" defaultValue={today} max={today} required /></label>
            <button className="main">Record loan</button>
          </form>
          <p className="hint">Interest is worked out on the amount borrowed, for each month agreed.</p>
        </section>
      </div>
    </>
  )
}

function Loan({ loan, chama, change, today }) {
  const [paying, setPaying] = useState(false)
  const member = chama.members.find((other) => other.id === loan.memberId)
  const repayments = chama.repayments.filter((repayment) => repayment.loanId === loan.id)

  function submit(event) {
    event.preventDefault()
    const amount = new FormData(event.currentTarget).get('amount')
    if (change((old) => repay(old, loan.id, amount, today), `Repayment from ${member.name} recorded.`)) setPaying(false)
  }

  return (
    <article className="loan">
      <h4>{member.name}</h4>
      <p className={loan.late ? 'due bad' : 'due'}>{loan.balance === 0 ? 'Repaid' : `${loan.late ? 'Was due' : 'Due'} ${longDay(loan.due)}`}</p>
      <progress value={loan.repaid} max={loan.total} aria-label={`Repaid by ${member.name}`} />
      <p>{money(loan.repaid)} repaid of {money(loan.total)}. {loan.balance > 0 && <strong>{money(loan.balance)} left.</strong>}</p>
      <details>
        <summary>Details</summary>
        <p>{money(loan.amount)} borrowed on {longDay(loan.day)}, plus {money(loan.interest)} interest ({loan.rate}% a month for {loan.months} {loan.months === 1 ? 'month' : 'months'}).</p>
        {repayments.map((repayment) => (
          <p className="record" key={repayment.id}>{money(repayment.amount)} on {longDay(repayment.day)}
            <button className="quiet" onClick={() => change((old) => remove(old, 'repayments', repayment.id), 'Repayment removed.')}>Remove</button>
          </p>
        ))}
        {repayments.length === 0 && <button className="quiet" onClick={() => change((old) => remove(old, 'loans', loan.id), 'Loan removed.')}>Remove loan</button>}
      </details>
      {loan.balance > 0 && (paying ? (
        <form className="inline" onSubmit={submit}>
          <label>Amount repaid<input name="amount" inputMode="numeric" autoFocus required /></label>
          <button className="main">Save</button>
          <button type="button" onClick={() => setPaying(false)}>Cancel</button>
        </form>
      ) : <button onClick={() => setPaying(true)}>Record repayment</button>)}
    </article>
  )
}
