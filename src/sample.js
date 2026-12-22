import { addMonths, lend, newChama, payOut, repay, setPayment, turns } from './chama.js'

/** An invented chama, seven meetings in, so the app can be tried straight away. */
export function sampleChama(today) {
  const start = addMonths(today, -6)
  let chama = newChama({
    name: 'Umoja Savings Group', every: 'month', start, pot: 2000, savings: 1000,
    members: ['Wanjiru', 'Otieno', 'Kendi', 'Mutua', 'Achieng', 'Kiprono', 'Halima', 'Baraka', 'Nyambura', 'Mwiti'],
  })
  const [, otieno, , mutua, , kiprono, , baraka, nyambura] = chama.members
  for (let meeting = 0; meeting <= 6; meeting += 1) {
    for (const member of chama.members) {
      if (meeting === 6 && [mutua, baraka, nyambura].includes(member)) continue
      const amount = meeting === 5 && member === baraka ? 2000 : 3000
      chama = setPayment(chama, meeting, member.id, amount)
    }
    if (meeting < 6) chama = payOut(chama, meeting, turns(chama, meeting)[0].id, addMonths(start, meeting))
  }
  chama = lend(chama, { memberId: kiprono.id, amount: 15000, rate: 5, months: 3, day: addMonths(start, 2) })
  chama = repay(chama, chama.loans[0].id, 11000, addMonths(start, 4))
  chama = lend(chama, { memberId: otieno.id, amount: 20000, rate: 5, months: 6, day: addMonths(start, 4) })
  chama = repay(chama, chama.loans[1].id, 8000, addMonths(start, 5))
  return chama
}
