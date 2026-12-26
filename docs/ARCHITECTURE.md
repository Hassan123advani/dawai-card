# How Nuskha is built

A React and TypeScript app that runs in the browser and works without internet. On its own, one phone holds both sides: the patient and the practice stores. Two or more phones can also be connected, and then a small server keeps their stores the same.

## Layers

```
pages, components      what people see and press
        |
lib/patient.ts         what the patient's buttons do
lib/inventory.ts       every rule about stock, bills and orders (plain functions, no React)
lib/schedule.ts        which dose is due, how many tablets are left
lib/clashes.ts         medicine pairs to warn about
lib/basket.ts          the price of a whole prescription at each store
lib/ocr.ts, parse.ts   picture to text, text to medicines
        |
lib/state.ts           the current data, and telling the screens when it changes
        |
lib/repository.ts      where this phone keeps its data (the browser's storage)

lib/actions.ts         everything anyone can do to a store, as plain data
lib/live.ts            sends those actions to the server and brings back news
server/, api/          applies the same actions to the shared copy
```

Rules live in plain functions that take the current state and return the next one. That is why they can be tested without a browser, and why the phone and the server run exactly the same ones.

## Data

Five parts, each saved under its own key in the browser's storage (`nuskha:v1:...`):

| Part | What is in it |
|---|---|
| `patient` | Prescriptions with a small picture, medicines, dose history, phone number |
| `pharmacy` | Stock in batches, published stock, bills, customers, orders kept aside, the record of changes, the waiting list |
| `project` | Form A, Form B, feedback grid, checklist. Starts empty |
| `settings` | Language, text size, dose times, area |
| `live` | Only while phones are connected: the secret from the link, the last state the server confirmed, and changes still waiting to be sent |

Quantities are always single tablets or capsules. Strips are only used for showing and typing.

## Patients see a copy, not the store's stock

`pharmacy.stock` is private to the store. `pharmacy.published` holds what patients may see: sellable tablets and the strip price. Batches, shelves and customers are never published.

- Online: every stock change publishes at once.
- Offline: the change is saved, joins the waiting list, and patients keep seeing the last published number with its age.
- Back online: the list is sent in one go.
- Orders kept aside are subtracted when a patient looks, so an order that expires frees itself.

Two tabs on the same device stay in step through the browser's `storage` event.

## Sharing a practice between phones

```
store phone                         server                        patient phone
bill: action + id    ---------->    checks the same rules
stock changes here at once          saves only if nobody
                     <----------    else saved first
confirmed, or refused with                                        "anything after version 12?"
a reason                            version 13 + new state  --->  stock changes here
```

A phone never sends a new stock number. It sends what was done, for example "sold 10 tablets of this" (`lib/actions.ts`), and the server runs the same function on the shared copy.

| Problem | What happens |
|---|---|
| Two counters sell the last strip at the same moment | The save only works if nobody saved since the copy was read. The slower one starts again from the new copy, finds no stock, and that counter is told |
| The answer gets lost and the phone sends again | Every action has its own id. The server keeps the last 400 and applies each one once |
| The store has no internet | Bills go on and wait in order. Afterwards they are accepted even if the stock no longer fits, because the customer already left with the medicine. The gap is written in the record for the next count |
| A patient has no internet | An order is refused with a clear message, because nobody could promise the medicine |
| Two counters print a bill at the same moment | Each phone has a letter that is part of the bill number, like SC-A0012 and SC-B0007 |
| A phone's clock is wrong | The server's clock dates everything, except what was done offline |

Phones ask for news every 2 seconds while someone uses them, every 5 seconds after 2 quiet minutes, every 30 seconds after 15, and not at all while the page is hidden. If nothing changed, the answer is a few bytes.

**Where it is kept.** One compressed Firestore document per practice, with the newest 400 bills and 700 records. Only the server's own account can read the database. `server/rooms.ts` describes the storage in four functions, so another database is one more file like `server/firestore.ts`. On your own computer and in the tests it is kept in memory.

**Who can see it.** The link holds 128 random bits after the `#`, a part browsers never send when they open a page. The database only stores a fingerprint (SHA-256) of it. Whoever has the link is in. "End for everyone" deletes the practice at once, and a job that runs every night (`api/cleanup.ts`) deletes the ones nobody changed for 14 days.

**What stays on each phone.** Prescriptions, pictures, dose history and tablets at home. An order carries its medicines, dose times, name and phone number, because the store needs them.

### What a real service would still need

- A sign-in for store staff and one owner per store, instead of one link for everything.
- Patients receiving only `published`. In a practice every phone holds the whole practice, also its customers and bills.
- Consent before details leave the phone, and a way to see and delete them.

## Reading a prescription

1. The photo is turned upright, enlarged, and shadows are evened out (`cleanUp`).
2. Tesseract, a neural text reader, reads it inside the browser. Its files are served from `/ocr`, so nothing is uploaded and it works offline after the first use.
3. `parse.ts` finds the medicine, strength, dose, days and food on each line, and matches names with a distance that treats look-alike letters as close.
4. If a dose was not read, that part is enlarged and read twice. Both readings must agree, or the dose stays empty.
5. The person compares each line with the cut-out from the paper. Nothing is saved before that.

An unfinished dose is never filled in. `1+0+ 3 days` once became three tablets at night. There is a test that keeps this from coming back.

To use a stronger reader, write a function with the `Reader` type in `lib/ocr.ts` that calls your server, and use it in `readImage`. Ask people first, because the picture would then leave their phone.

## Safety choices

- The app never changes a dose. It may suggest another time for a supplement, never for a prescribed medicine.
- Another brand is offered only with the same salt, strength and form, and the store must tick that it was checked.
- Undo refuses to run if anything else changed since, so it cannot erase a newer bill. Stock undo stays in the record.
- Phone numbers are masked on screens and receipts. A customer's details can be deleted.
- Spreadsheet downloads neutralise cells that Excel would run as formulas.
- The server refuses anything it does not know: unknown fields, medicines, stores and absurd numbers (`server/schema.ts`). Its log never contains names or numbers.
- The live site sends a strict content security policy (`vercel.json`), and `npm run preview` uses the same one.
