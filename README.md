# ChamaHub

Record keeping for a chama, a Kenyan savings group whose members contribute at each meeting. It's made for the treasurer, and works on a phone or a laptop.

## What it does

- **Contributions:** mark who has paid at each meeting, in full or in part, and see who hasn't.
- **Merry-go-round:** see whose turn it is, and pay out what was collected. Money that comes in late can be paid out later.
- **Loans:** lend from the group's savings with monthly interest, record repayments and see which loans are late.
- **Members:** see each person's savings and what they owe, and print their statement.
- **WhatsApp:** send the group a summary of the meeting.
- **Cash check:** compare the money you should have with the money you do have.

Every change can be undone straight after you make it. There's a sample group to try it with.

## How the money works

- A contribution fills the merry-go-round first. The rest goes to savings.
- Loan interest is flat: KSh 10,000 at 5% a month for 3 months costs KSh 1,500.
- ChamaHub refuses changes that don't add up, such as lending more than the savings or removing a payment that was already paid out.
- Balances are worked out from the records each time, not stored.
- New contribution amounts never change earlier meetings.

The rules are in `src/chama.js`, separate from the screens, and are covered by tests.

## Where the records are kept

The records stay in the browser you use, and aren't sent anywhere. That also means they don't appear on your other devices, and clearing the browser's data deletes them. Download a backup from **Settings** after each meeting.

ChamaHub keeps records only. It doesn't move money or connect to M-Pesa.

## Run it

You need Node.js 22 or newer. Run these one at a time:

```bash
npm install
npm run dev
```

Run the tests with `npm test`. `npm run build` makes the finished site in `dist`.

Built with React and Vite.
