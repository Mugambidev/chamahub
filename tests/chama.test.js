import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as c from '../src/chama.js'
import { sampleChama } from '../src/sample.js'

const start = (extra = {}) => c.newChama({ name: 'Test', every: 'month', start: '2026-01-31', pot: 1000, savings: 500, members: ['Ann', 'Ben', 'Cat'], ...extra })
const says = (pattern) => (error) => error instanceof c.ChamaError && pattern.test(error.message)
const payAll = (chama, meeting) => chama.members.reduce((result, member) => c.setPayment(result, meeting, member.id, 1500), chama)

test('meetings fall on the same day, or the last day of a short month', () => {
  const chama = start()
  assert.deepEqual([0, 1, 2, 3].map((meeting) => c.meetingDay(chama, meeting)), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
  assert.equal(c.currentMeeting(chama, '2026-01-01'), 0)
  assert.equal(c.currentMeeting(chama, '2026-02-27'), 0)
  assert.equal(c.currentMeeting(chama, '2026-02-28'), 1)
  const weekly = start({ every: 'week', start: '2026-12-28' })
  assert.equal(c.meetingDay(weekly, 1), '2027-01-04')
})

test('a payment fills the merry-go-round first, then savings', () => {
  let chama = start()
  const [ann, ben] = chama.members
  chama = c.setPayment(chama, 0, ann.id, 1200)
  chama = c.setPayment(chama, 0, ben.id, '700')
  assert.equal(c.meetingTotals(chama, 0).potIn, 1700)
  assert.equal(c.kitty(chama), 200)
  assert.equal(c.memberTotals(chama, ann, '2026-02-01').owes, 300)
  chama = c.setPayment(chama, 0, ann.id, 1500)
  assert.equal(chama.payments.length, 2)
  assert.equal(c.memberTotals(chama, ann, '2026-02-01').owes, 0)
  for (const bad of [-1, 10.5, 'abc', '', NaN, 1501]) assert.throws(() => c.setPayment(chama, 0, ann.id, bad), c.ChamaError)
})

test('the pot goes round fairly, and only holds what was collected', () => {
  let chama = start()
  const names = []
  for (let meeting = 0; meeting < 4; meeting += 1) {
    chama = payAll(chama, meeting)
    const [next] = c.turns(chama, meeting)
    names.push(next.name)
    chama = c.payOut(chama, meeting, next.id, '2026-05-01')
  }
  assert.deepEqual(names, ['Ann', 'Ben', 'Cat', 'Ann'])
  assert.equal(chama.payouts[0].amount, 3000)
  assert.throws(() => c.payOut(chama, 0, chama.members[0].id, '2026-05-01'), says(/nothing in the pot/))
  assert.throws(() => c.setPayment(chama, 0, chama.members[0].id, 0), says(/already been paid out/))
})

test('money that comes in late can still be paid out', () => {
  let chama = start()
  const [ann, ben] = chama.members
  chama = c.payOut(c.setPayment(chama, 0, ben.id, 1500), 0, ann.id, '2026-01-31')
  chama = c.setPayment(chama, 0, ann.id, 1500)
  assert.equal(c.meetingTotals(chama, 0).potLeft, 1000)
  chama = c.payOut(chama, 0, ann.id, '2026-02-02')
  assert.equal(c.memberTotals(chama, ann, '2026-02-02').received, 2000)
  assert.equal(c.turns(chama, 1)[0].name, 'Ben')
})

test('loans come from savings, with flat interest', () => {
  let chama = payAll(start(), 0)
  const [ann] = chama.members
  const loan = { memberId: ann.id, amount: 1000, rate: 5, months: 3, day: '2026-01-31' }
  assert.throws(() => c.lend(chama, { ...loan, amount: 1501 }), says(/1,500 available/))
  chama = c.lend(chama, loan)
  const [saved] = chama.loans
  assert.equal(c.kitty(chama), 500)
  assert.deepEqual(c.loanState(chama, saved, '2026-04-30'), { interest: 150, total: 1150, repaid: 0, balance: 1150, due: '2026-04-30', late: false })
  assert.equal(c.loanState(chama, saved, '2026-05-01').late, true)
  assert.throws(() => c.repay(chama, saved.id, 1151, '2026-02-01'), says(/1,150 is left/))
  assert.throws(() => c.endMembership(chama, ann.id, 1, '2026-02-01'), says(/loan to repay/))
  chama = c.repay(chama, saved.id, 1150, '2026-02-01')
  assert.equal(c.kitty(chama), 1650)
  assert.throws(() => c.remove(chama, 'loans', saved.id), says(/repayments/))
  assert.equal(c.loanState(chama, saved, '2027-01-01').late, false)
})

test('savings that were lent out cannot be taken back', () => {
  let chama = payAll(start(), 0)
  const [ann, ben] = chama.members
  chama = c.lend(chama, { memberId: ann.id, amount: 1500, rate: 0, months: 1, day: '2026-01-31' })
  assert.throws(() => c.setPayment(chama, 0, ben.id, 1000), says(/lent out/))
})

test('new amounts never change earlier meetings', () => {
  let chama = payAll(start(), 0)
  const changed = c.setRates(chama, 2000, 0, 0)
  assert.equal(changed.from, 1)
  chama = changed.chama
  assert.equal(c.meetingTotals(chama, 0).each, 1500)
  assert.equal(c.meetingTotals(chama, 1).each, 2000)
  assert.equal(c.kitty(chama), 1500)
  assert.throws(() => c.setRates(chama, 0, 0, 1), says(/contribute something/))
})

test('members only owe for meetings while they belong', () => {
  let chama = payAll(start(), 0)
  chama = c.addMember(chama, ' Dan  K ', 1)
  const dan = chama.members.at(-1)
  assert.equal(dan.name, 'Dan K')
  assert.equal(c.memberTotals(chama, dan, '2026-03-31').owes, 3000)
  assert.throws(() => c.addMember(chama, 'dan k', 1), says(/already/))
  chama = c.endMembership(chama, chama.members[0].id, 1, '2026-02-28')
  assert.equal(c.memberTotals(chama, chama.members[0], '2026-03-31').owes, 0)
  assert.equal(c.meetingTotals(chama, 1).expected, 4500)
  assert.equal(c.endMembership(chama, dan.id, 1, '2026-02-28').members.length, 3)
})

test('nobody owes anything before the first meeting', () => {
  const chama = start()
  assert.equal(c.memberTotals(chama, chama.members[0], '2026-01-30').owes, 0)
})

test('the sample adds up on any day, and survives a backup', () => {
  for (const today of ['2026-12-23', '2026-08-31', '2028-02-29', '2027-03-30']) {
    const chama = sampleChama(today)
    const { potLeft } = c.meetingTotals(chama, 6)
    assert.equal(c.currentMeeting(chama, today), 6)
    assert.equal(c.cash(chama), c.kitty(chama) + potLeft)
    assert.equal(c.kitty(chama), 66000 - 35000 + 19000)
    assert.deepEqual(c.readChama(JSON.parse(JSON.stringify(chama))), chama)
  }
})

test('broken backups are refused', () => {
  const good = JSON.parse(JSON.stringify(sampleChama('2026-12-23')))
  const broken = [null, {}, [], { ...good, version: 2 }, { ...good, members: [] }, { ...good, start: '2026-02-31' },
    { ...good, payments: [...good.payments, good.payments[0]] }, { ...good, payments: [] }, { ...good, loans: [{ ...good.loans[0], amount: '5' }] }]
  for (const data of broken) assert.throws(() => c.readChama(data), says(/isn't a ChamaHub backup/))
})

test('the summary names who paid and who has not', () => {
  let chama = start()
  const [ann, ben, cat] = chama.members
  chama = c.setPayment(c.setPayment(chama, 0, ann.id, 1500), 0, ben.id, 1000)
  chama = c.payOut(chama, 0, cat.id, '2026-01-31')
  assert.equal(c.summary(chama, 0), [
    'Test, 31 January 2026', 'Collected: KSh 2,500 of KSh 4,500', 'Merry-go-round: KSh 2,000 to Cat',
    'Still to pay: Ben (KSh 500), Cat (KSh 1,500)', 'Available to lend: KSh 500'].join('\n'))
})
