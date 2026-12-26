# Design principles map

All eight principles from the assignment are in the app. The report needs at least five, each with a labelled screenshot.

## Taking your own labelled screenshots

1. Open **Project file > Principles** and press **Show me** next to a line. The page opens with only that principle labelled.
2. Do the small step written in grey, if there is one.
3. Press **Hide this box** (or the H key), then Windows + Shift + S.
4. Paste the picture in the report and explain in your own words why it helps your users.

The **Design labels** button at the top turns the labels on for any page. `npm run screenshots` takes the whole set below again.

## Visibility

*The user can see what is possible and what to do next.*

- Today: the next dose, its time and its button are the first thing on the page. Page: `/patient`. Add a practice prescription first, then open Today.
- Adding a prescription: four numbered steps show where you are. Page: `/patient/add`. Open the page. The steps are at the top.
- Store screen: online or offline, and how many changes are waiting, always in view. Page: `/store`. Turn on "Practice offline" in the dark bar.
- Connected phones: a chip at the top shows how many are joined, and turns amber when the connection is lost. Page: `/live`. Press "Show my code" and join with a second phone.

![Visibility. The next dose, its time and its button come first.](screenshots/1-visibility-next-dose.png)

The next dose, its time and its button come first.

## Feedback

*Every action gets a clear response, such as a message, sound or colour change.*

- Pressing a pill: it pops out, turns into a green tick, clicks, and a message offers Undo. Page: `/patient`. Press a pill that is due now.
- Reading the paper: a moving line and a progress bar while the picture is read. Page: `/patient/add`. Choose a practice paper and capture during reading.
- Finishing a bill: the receipt opens with the bill number and change to return. Page: `/store/billing`. Add Panadol, then press "Take payment".

![Feedback. The pill turns into a green tick with the time, and a message offers Undo.](screenshots/2-feedback-dose-taken.png)

The pill turns into a green tick with the time, and a message offers Undo.

## Affordance

*Things look like what they do: a button looks pressable.*

- Medicine strip: pills sit in raised bubbles, so people press them like a real strip. Page: `/patient`. Open Today with medicines saved.
- Buttons have a solid lower edge and sink when pressed. Page: `/`. Open the home page. Try pressing the numbers on the paper.

![Affordance. Pills sit in raised bubbles, like a real strip.](screenshots/3-affordance-medicine-strip.png)

Pills sit in raised bubbles, like a real strip.

![Affordance. Dashed boxes on the paper ask to be pressed.](screenshots/3-affordance-press-the-numbers.png)

Dashed boxes on the paper ask to be pressed.

## Consistency

*The same colours, words and icons mean the same thing everywhere.*

- Green is done, amber is check, red is stop, for patients and for the store. Page: `/store/stock`. Open Stock. Compare its labels with Find medicine.
- Sun, moon and the Urdu word for each time look the same on every screen and on paper. Page: `/patient/medicines`. Open Medicines, then compare with Today.

![Consistency. Green is fine, amber is check, red is stop, for the store and for patients.](screenshots/4-consistency-status-colours.png)

Green is fine, amber is check, red is stop, for the store and for patients.

![Consistency. Each time of day keeps the same icon and word on every screen.](screenshots/4-consistency-same-icons.png)

Each time of day keeps the same icon and word on every screen.

## Simplicity

*Only what the user needs for the task is shown.*

- Find medicine: one total for the whole prescription instead of a price list to add up. Page: `/patient/find`. Save a practice prescription first.
- Billing: search, bill, pay. Everything else is on another page. Page: `/store/billing`. Open Billing.

![Simplicity. One total for the whole prescription.](screenshots/5-simplicity-one-total.png)

One total for the whole prescription.

![Simplicity. Search on the left, bill on the right.](screenshots/5-simplicity-billing.png)

Search on the left, bill on the right.

## Visual hierarchy

*The most important item stands out through size, contrast or position.*

- Today: the next dose is the only dark block and has the largest text. Page: `/patient`. Open Today with medicines saved.
- Dashboard: today's sales is the largest number on the page. Page: `/store`. Open the store dashboard.

![Visual hierarchy. The next dose is the only dark block and has the largest text.](screenshots/6-visual-hierarchy-next-dose.png)

The next dose is the only dark block and has the largest text.

![Visual hierarchy. Today's sales is the largest number.](screenshots/6-visual-hierarchy-dashboard.png)

Today's sales is the largest number.

## Error prevention

*Mistakes are hard to make and easy to undo.*

- Checking the reading: the cut-out from the paper sits above what was read, and unsure fields are amber. Page: `/patient/add`. Read the handwritten practice paper.
- Two medicines with the same salt, or taken too close together, raise a warning before saving. Page: `/patient/add`. Read "Cold and body pain" or "Sugar, blood pressure and thyroid".
- Billing: more than the stock cannot be sold, expired batches are blocked, and a bill can be cancelled. Page: `/store/billing`. Try to add more strips than are in stock.

![Error prevention. The line cut from the paper sits above what was read. A double dose raises a warning.](screenshots/7-error-prevention-check-the-reading.png)

The line cut from the paper sits above what was read. A double dose raises a warning.

## Accessibility

*Readable text, strong contrast and local language or icons where users need them.*

- Every dose has an icon, English or Roman Urdu, and Urdu script. "Listen" reads it aloud. Page: `/patient`. Switch the language to Roman Urdu first.
- Bigger text button, letters designed for weak eyesight, full keyboard use. Page: `/`. Press the "Aa" button at the top.

![Accessibility. Icon, word, Urdu script and clock time together. Listen reads it aloud.](screenshots/8-accessibility-icons-and-urdu.png)

Icon, word, Urdu script and clock time together. Listen reads it aloud.

![Accessibility. The same page on a phone in Roman Urdu.](screenshots/phone-1-today-roman-urdu.png)

The same page on a phone in Roman Urdu.
