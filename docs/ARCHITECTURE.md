# How Nuskha is built

A React and TypeScript app that runs fully in the browser. There is no server yet. Everything a server would need to take over is in one place, so adding one does not touch the screens.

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
lib/repository.ts      where data is kept (today: this browser)
```

Rules live in plain functions that take the current state and return the next one. That is why they can be tested without a browser, and why the same functions could run on a server.

## Data

Four parts, each saved under its own key in the browser's storage (`nuskha:v1:...`):

| Part | What is in it |
|---|---|
| `patient` | Prescriptions with a small picture, medicines, dose history, phone number |
| `pharmacy` | Stock in batches, published stock, bills, customers, orders kept aside, the record of changes, the waiting list |
| `project` | Form A, Form B, feedback grid, checklist. Starts empty |
| `settings` | Language, text size, dose times, area |

Quantities are always single tablets or capsules. Strips are only used for showing and typing.

## Patients see a copy, not the store's stock

`pharmacy.stock` is private to the store. `pharmacy.published` holds what patients may see: sellable tablets and the strip price. Batches, shelves and customers are never published.

- Online: every stock change publishes at once.
- Offline: the change is saved, joins the waiting list, and patients keep seeing the last published number with its age.
- Back online: the list is sent in one go.
- Orders kept aside are subtracted when a patient looks, so an order that expires frees itself.

Two tabs on the same device stay in step through the browser's `storage` event. Two different devices need a server.

## Adding a server

Write a class with the same four methods as `LocalRepository` (`load`, `save`, `watch`, `clear`) and swap it in `lib/state.ts`. In a real service, stock changes should be sent as actions and checked again on the server, never as a whole new state:

| Action | Address | Function that already holds the rules |
|---|---|---|
| Store stock for patients | `GET /stores/:id/listing` | `publish` |
| Compare a prescription | `POST /compare` | `compareStores` |
| Keep aside, cancel | `POST /holds`, `DELETE /holds/:id` | `createHold`, `cancelHold` |
| Make a bill, cancel it | `POST /bills`, `POST /bills/:id/cancel` | `completeSale`, `cancelSale` |
| Restock, count, remove a batch | `POST /stock/...` | `restock`, `saveCount`, `writeOff` |
| Live stock | `GET /stores/:id/events` (server-sent events) | replaces `watch` |

It would also need sign-in for store staff, one owner per store, and consent before a prescription leaves the phone.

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
- The live site sends a strict content security policy (`vercel.json`), and `npm run preview` uses the same one.
