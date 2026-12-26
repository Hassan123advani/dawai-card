# Nuskha

**From a doctor's paper to the right dose, and to the store that has it.**

Nuskha (نسخہ, Urdu for prescription) is a design thinking project. It has two sides that work on the same data:

- **Patients** photograph a prescription, check what was read, and get plain dose times in English, Roman Urdu and Urdu script, with reminders. They see which nearby store has the whole prescription, what it costs in total, and can keep it aside for two hours.
- **Medical stores** open that order at the counter, bill it, and print a receipt with the dose times on it. Stock goes down, batches near expiry are sold first, and patients see the new stock.

> Nuskha helps people read and remember a prescription. It does not give medical advice. Stores, stock, prices, customers and past bills are made up.

**Live site:** https://nuskha-pk.vercel.app

## Try it in three minutes

1. Open **Patient > Add** and choose a practice paper. *Cold and body pain* is handwritten and hides a double dose.
2. Agree each medicine, continue, and save.
3. Open **Find medicine**, choose a store and keep the medicines aside. Note the code.
4. Open **Medical store**, pick the same store at the top, open **Billing** and put the order on the bill.
5. Take the payment, save the receipt as a PDF, then look at **Stock** and **Activity**.
6. Press **Design labels** at the top to see the design principles marked on any page.

### With two phones

1. On the first phone open **Menu > Connect two phones** and press **Show my code**.
2. Point the second phone's camera at the code, open the link and press **Join**.
3. Use one phone as the medical store and the other as the patient. A bill on one changes the stock on the other in about two seconds, and an order from the patient rings at the store.
4. Turn off the store phone's internet, make a bill, and turn it on again. The bill is sent by itself.

Prescriptions, pictures and dose history are never shared. Anyone with the link can see and change that practice, so do not post it publicly.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

Connecting phones works here too. Shared practices are then kept in memory and are gone when the program stops.

| Command | What it does |
|---|---|
| `npm run build` | Checks the types and builds the site into `dist/` |
| `npm run preview` | Serves the built site with the live site's security headers |
| `npm test` | Tests the dose, reading, clash, stock and billing rules, and the server for shared practices |
| `npm run e2e` | Runs the main tasks in a real browser, also with two separate phones (start `npm run preview` first) |
| `npm run screenshots` | Takes the labelled pictures for the report again |
| `npm run format` | Tidies the code |

### Hosting it

The site runs on Vercel. Connecting phones needs four settings there, for a Firebase project with Firestore and one email account that the database rules let in: `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_USER` and `FIREBASE_PASSWORD`. Without them everything else still works. They belong in Vercel's settings and never in this repository.

## Where things are

```
src/
  pages/patient/    Today, Add, Medicines, Find, Reminders
  pages/store/      Dashboard, Billing, Stock, Count, Customers, Bills, Activity
  pages/project/    Research, Principles, Form A, Form B, Worksheets, Checklist
  pages/live/       Connecting two phones
  components/       Medicine strip, receipt, design labels, dialogs, chart
  lib/              Rules: doses, reading, clashes, stock, prices, saving, sharing
  data/             Medicines, demo stores, clash rules, research, worksheets
  styles/           Colours, type and layout
api/, server/       The small server that connected phones talk to
tests/              Rule and server tests
scripts/            Browser test and screenshot maker
docs/               Research, design principles map, architecture, screenshots
```

## Documents

- [Research and feature rationale](docs/RESEARCH.md)
- [Design principles map, with labelled screenshots](docs/DESIGN-PRINCIPLES.md)
- [How it is built, and how phones share a practice](docs/ARCHITECTURE.md)

## What the group still does by hand

The app does not contain interviews, signatures, feedback or videos, because they must be real. **Project file > Checklist** lists everything the assignment asks for, **Worksheets** prints blank sheets for every stage, and **Form A** and **Form B** can be printed, filled and exported.

## Credits

Text reading: [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). Fonts: Atkinson Hyperlegible Next, Noto Nastaliq Urdu and Kalam (SIL Open Font License). Icons: [Lucide](https://lucide.dev) (ISC).
