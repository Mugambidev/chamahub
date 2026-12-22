// The rules of the chama. Everything here is a plain function: it takes the
// chama's records and returns an answer or a new copy, and never changes its input.
//
// All money is in whole Kenyan shillings. Balances are never stored. They are
// worked out from the records each time, so they can't disagree with them.

export const newId = () => crypto.randomUUID()

export const money = (amount) => `KSh ${amount.toLocaleString('en-KE')}`

const sum = (list, amount) => list.reduce((total, item) => total + amount(item), 0)

/** A problem with a message that can be shown to the treasurer. */
export class ChamaError extends Error {}

/* Dates are written as YYYY-MM-DD */

export function dayOf(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
  && new Date(value).toISOString().slice(0, 10) === value

export function addMonths(day, count) {
  const [year, month, date] = day.split('-').map(Number)
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + count, Math.min(date, last))).toISOString().slice(0, 10)
}

function addDays(day, count) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

/* Meetings are numbered from 0 */

export const meetingDay = (chama, meeting) =>
  chama.every === 'week' ? addDays(chama.start, meeting * 7) : addMonths(chama.start, meeting)

/** The latest meeting that has been reached, or the first one if the chama hasn't started. */
export function currentMeeting(chama, today) {
  let meeting = 0
  while (meetingDay(chama, meeting + 1) <= today) meeting += 1
  return meeting
}

/** What each member pays at a meeting. Changes to the amounts don't touch earlier meetings. */
export const ratesAt = (chama, meeting) => chama.rates.filter((rate) => rate.from <= meeting).at(-1) ?? chama.rates[0]

export const isMember = (member, meeting) => member.joined <= meeting && (member.left === null || meeting < member.left)

/* Contributions: the merry-go-round is filled first, then savings */

export const paidAt = (chama, meeting, memberId) =>
  chama.payments.find((payment) => payment.meeting === meeting && payment.memberId === memberId)?.amount ?? 0

function split(chama, payment) {
  const pot = Math.min(payment.amount, ratesAt(chama, payment.meeting).pot)
  return { pot, savings: payment.amount - pot }
}

export function meetingTotals(chama, meeting) {
  const members = chama.members.filter((member) => isMember(member, meeting) || paidAt(chama, meeting, member.id))
  const { pot, savings } = ratesAt(chama, meeting)
  const payments = chama.payments.filter((payment) => payment.meeting === meeting)
  const potIn = sum(payments, (payment) => split(chama, payment).pot)
  const payouts = chama.payouts.filter((payout) => payout.meeting === meeting)
  return {
    members,
    each: pot + savings,
    expected: members.filter((member) => isMember(member, meeting)).length * (pot + savings),
    collected: sum(payments, (payment) => payment.amount),
    potIn,
    potLeft: potIn - sum(payouts, (payout) => payout.amount),
    payouts,
  }
}

/** Members still to receive the pot, fairest first: whoever has had it least often, then in list order. */
export function turns(chama, meeting) {
  const earlier = chama.payouts.filter((payout) => payout.meeting < meeting)
  const count = (id) => new Set(earlier.filter((payout) => payout.memberId === id).map((payout) => payout.meeting)).size
  return chama.members.filter((member) => isMember(member, meeting))
    .map((member, index) => ({ member, index, had: count(member.id) }))
    .sort((a, b) => a.had - b.had || a.index - b.index)
    .map(({ member }) => member)
}

/* Loans: a flat rate for each month of the agreed term */

export function loanState(chama, loan, today) {
  const interest = Math.round(loan.amount * loan.rate / 100 * loan.months)
  const total = loan.amount + interest
  const repaid = sum(chama.repayments.filter((repayment) => repayment.loanId === loan.id), (repayment) => repayment.amount)
  const due = addMonths(loan.day, loan.months)
  return { interest, total, repaid, balance: total - repaid, due, late: total > repaid && due < today }
}

/** Money the chama can lend: savings and repayments, less what is out on loan. */
export const kitty = (chama) =>
  sum(chama.payments, (payment) => split(chama, payment).savings)
  + sum(chama.repayments, (repayment) => repayment.amount)
  - sum(chama.loans, (loan) => loan.amount)

/** All the cash that should be in the treasurer's hands or account. */
export const cash = (chama) =>
  sum(chama.payments, (payment) => payment.amount) + sum(chama.repayments, (repayment) => repayment.amount)
  - sum(chama.loans, (loan) => loan.amount) - sum(chama.payouts, (payout) => payout.amount)

export function memberTotals(chama, member, today) {
  const payments = chama.payments.filter((payment) => payment.memberId === member.id)
  let owes = 0
  if (chama.start <= today) {
    for (let meeting = member.joined; meeting <= currentMeeting(chama, today); meeting += 1) {
      const { pot, savings } = ratesAt(chama, meeting)
      if (isMember(member, meeting)) owes += Math.max(0, pot + savings - paidAt(chama, meeting, member.id))
    }
  }
  return {
    owes,
    savings: sum(payments, (payment) => split(chama, payment).savings),
    received: sum(chama.payouts.filter((payout) => payout.memberId === member.id), (payout) => payout.amount),
    loans: sum(chama.loans.filter((loan) => loan.memberId === member.id), (loan) => loanState(chama, loan, today).balance),
  }
}

/** Everything that happened with one member, oldest first. */
export function statement(chama, member) {
  const loans = chama.loans.filter((loan) => loan.memberId === member.id)
  return [
    ...chama.payments.filter((item) => item.memberId === member.id)
      .map((item) => ({ day: meetingDay(chama, item.meeting), what: 'Contribution', paid: item.amount })),
    ...chama.payouts.filter((item) => item.memberId === member.id).map((item) => ({ day: item.day, what: 'Merry-go-round', received: item.amount })),
    ...loans.map((item) => ({ day: item.day, what: 'Loan', received: item.amount })),
    ...chama.repayments.filter((item) => loans.some((loan) => loan.id === item.loanId))
      .map((item) => ({ day: item.day, what: 'Loan repayment', paid: item.amount })),
  ].sort((a, b) => a.day.localeCompare(b.day))
}

/* Changes */

function amountOf(value, name, least = 1) {
  const amount = typeof value === 'number' ? value : Number(String(value).replaceAll(',', '').trim() || NaN)
  if (!Number.isSafeInteger(amount) || amount < least || amount > 100_000_000) {
    throw new ChamaError(`${name} must be a whole number${least ? ' above 0' : ''}, in shillings.`)
  }
  return amount
}

/** Refuses a change that would mean money was paid out before it came in. */
function checked(chama) {
  for (const meeting of new Set(chama.payouts.map((payout) => payout.meeting))) {
    if (meetingTotals(chama, meeting).potLeft < 0) {
      throw new ChamaError('That money has already been paid out from the merry-go-round. Remove the payout first.')
    }
  }
  if (kitty(chama) < 0) throw new ChamaError('That money has already been lent out, so the savings would run short.')
  return chama
}

export function setPayment(chama, meeting, memberId, value) {
  const amount = amountOf(value, 'The payment', 0)
  const { pot, savings } = ratesAt(chama, meeting)
  if (amount > pot + savings) throw new ChamaError(`The contribution for this meeting is ${money(pot + savings)}. Record extra money at the next meeting.`)
  const payments = chama.payments.filter((payment) => payment.meeting !== meeting || payment.memberId !== memberId)
  return checked({ ...chama, payments: amount ? [...payments, { meeting, memberId, amount }] : payments })
}

export function payOut(chama, meeting, memberId, day) {
  const { potLeft } = meetingTotals(chama, meeting)
  if (potLeft <= 0) throw new ChamaError('There is nothing in the pot to pay out yet.')
  return checked({ ...chama, payouts: [...chama.payouts, { id: newId(), meeting, memberId, amount: potLeft, day }] })
}

export function lend(chama, { memberId, amount: value, rate, months, day }) {
  const amount = amountOf(value, 'The loan')
  if (!chama.members.some((member) => member.id === memberId)) throw new ChamaError('Choose who the loan is for.')
  if (amount > kitty(chama)) throw new ChamaError(`There is ${money(kitty(chama))} available to lend.`)
  if (!isDay(day)) throw new ChamaError('Choose the date of the loan.')
  if (!(Number.isInteger(months) && months >= 1 && months <= 60)) throw new ChamaError('A loan can last from 1 to 60 months.')
  if (!(rate >= 0 && rate <= 100)) throw new ChamaError('Interest must be from 0 to 100 percent.')
  return checked({ ...chama, loans: [...chama.loans, { id: newId(), memberId, amount, rate, months, day }] })
}

export function repay(chama, loanId, value, day) {
  const amount = amountOf(value, 'The repayment')
  const { balance } = loanState(chama, chama.loans.find((loan) => loan.id === loanId), day)
  if (amount > balance) throw new ChamaError(`Only ${money(balance)} is left to repay.`)
  return checked({ ...chama, repayments: [...chama.repayments, { id: newId(), loanId, amount, day }] })
}

/** Takes out a payout, loan or repayment that was recorded by mistake. */
export function remove(chama, list, id) {
  if (list === 'loans' && chama.repayments.some((repayment) => repayment.loanId === id)) {
    throw new ChamaError('Remove the repayments on this loan first.')
  }
  return checked({ ...chama, [list]: chama[list].filter((item) => item.id !== id) })
}

function nameOf(chama, value, id) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ')
  if (!name || name.length > 60) throw new ChamaError('Write a name of up to 60 characters.')
  if (chama.members.some((member) => member.id !== id && member.name.toLowerCase() === name.toLowerCase())) {
    throw new ChamaError(`${name} is already in the chama. Add another name to tell them apart.`)
  }
  return name
}

export const addMember = (chama, name, meeting) =>
  ({ ...chama, members: [...chama.members, { id: newId(), name: nameOf(chama, name), joined: meeting, left: null }] })

export const renameMember = (chama, id, name) =>
  ({ ...chama, members: chama.members.map((member) => member.id === id ? { ...member, name: nameOf(chama, name, id) } : member) })

/** Ends a membership from the given meeting. Members with no records are simply taken off. */
export function endMembership(chama, id, meeting, today) {
  const uses = [chama.payments, chama.payouts, chama.loans].some((list) => list.some((item) => item.memberId === id))
  if (!uses) return { ...chama, members: chama.members.filter((member) => member.id !== id) }
  const member = chama.members.find((other) => other.id === id)
  if (memberTotals(chama, member, today).loans > 0) throw new ChamaError(`${member.name} still has a loan to repay.`)
  return { ...chama, members: chama.members.map((other) => other.id === id ? { ...other, left: Math.max(meeting, other.joined) } : other) }
}

export function setRates(chama, potValue, savingsValue, meeting) {
  const pot = amountOf(potValue, 'The merry-go-round amount', 0)
  const savings = amountOf(savingsValue, 'The savings amount', 0)
  if (!pot && !savings) throw new ChamaError('Members need to contribute something.')
  // Payments are already recorded for this meeting, so the new amounts start at the next one
  const from = chama.payments.some((payment) => payment.meeting >= meeting)
    ? Math.max(...chama.payments.map((payment) => payment.meeting)) + 1
    : meeting
  return { chama: { ...chama, rates: [...chama.rates.filter((rate) => rate.from < from), { from, pot, savings }] }, from }
}

export function newChama({ name, every, start, pot, savings, members }) {
  const title = String(name ?? '').trim()
  if (!title || title.length > 60) throw new ChamaError('Give the chama a name of up to 60 characters.')
  if (!['week', 'month'].includes(every)) throw new ChamaError('Choose how often the chama meets.')
  if (!isDay(start)) throw new ChamaError('Choose the date of the first meeting.')
  const empty = { version: 1, name: title, every, start, rates: [], members: [], payments: [], payouts: [], loans: [], repayments: [], loanRate: 5 }
  const chama = setRates(empty, pot, savings, 0).chama
  const names = members.map((member) => member.trim()).filter(Boolean)
  if (names.length < 2) throw new ChamaError('Add at least two members, one on each line.')
  return names.reduce((result, member) => addMember(result, member, 0), chama)
}

/** Checks a backup before it replaces anything. */
export function readChama(data) {
  const whole = (value, least = 0) => Number.isSafeInteger(value) && value >= least
  const text = (value) => typeof value === 'string' && value.length > 0 && value.length <= 100
  try {
    const { version, name, every, start, rates, members, payments, payouts, loans, repayments, loanRate } = data
    const ids = new Set(members.map((member) => member.id))
    const loanIds = new Set(loans.map((loan) => loan.id))
    const good = version === 1 && text(name) && ['week', 'month'].includes(every) && isDay(start)
      && loanRate >= 0 && loanRate <= 100 && rates.length > 0 && ids.size === members.length && loanIds.size === loans.length
      && rates.every((rate, index) => whole(rate.from) && whole(rate.pot) && whole(rate.savings) && (!index || rates[index - 1].from < rate.from))
      && members.every((member) => text(member.id) && text(member.name) && whole(member.joined) && (member.left === null || whole(member.left)))
      && payments.every((item) => whole(item.meeting) && ids.has(item.memberId) && whole(item.amount, 1))
      && new Set(payments.map((item) => `${item.meeting} ${item.memberId}`)).size === payments.length
      && payouts.every((item) => text(item.id) && whole(item.meeting) && ids.has(item.memberId) && whole(item.amount, 1) && isDay(item.day))
      && loans.every((item) => text(item.id) && ids.has(item.memberId) && whole(item.amount, 1) && item.rate >= 0 && item.rate <= 100 && whole(item.months, 1) && item.months <= 60 && isDay(item.day))
      && repayments.every((item) => text(item.id) && loanIds.has(item.loanId) && whole(item.amount, 1) && isDay(item.day))
    if (!good) throw new Error('Unexpected contents')
    return checked({ version, name, every, start, rates, members, payments, payouts, loans, repayments, loanRate })
  } catch {
    throw new ChamaError("This file isn't a ChamaHub backup, or it has been changed.")
  }
}

/** A message about one meeting, ready to send to the group. */
export function summary(chama, meeting) {
  const totals = meetingTotals(chama, meeting)
  const nameFor = (id) => chama.members.find((member) => member.id === id).name
  const unpaid = totals.members.filter((member) => isMember(member, meeting) && paidAt(chama, meeting, member.id) < totals.each)
  return [
    `${chama.name}, ${longDay(meetingDay(chama, meeting))}`,
    `Collected: ${money(totals.collected)} of ${money(totals.expected)}`,
    ...totals.payouts.map((payout) => `Merry-go-round: ${money(payout.amount)} to ${nameFor(payout.memberId)}`),
    unpaid.length
      ? `Still to pay: ${unpaid.map((member) => `${member.name} (${money(totals.each - paidAt(chama, meeting, member.id))})`).join(', ')}`
      : 'Everyone has paid.',
    `Available to lend: ${money(kitty(chama))}`,
  ].join('\n')
}

export const longDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
