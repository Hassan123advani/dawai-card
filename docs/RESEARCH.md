# Research and feature rationale

Desk research done in December 2026 for the Nuskha prototype. The same content is in the app under **Project file > Research**.

> This is not the interview evidence. The assignment needs at least 5 real interviews, and the problem statement has to follow from them. If people describe a different problem, change the app and record what changed.

## What the studies say, and what the app does about it

### People cannot decode the dose, even educated people

- In Karachi, among 137 graduates only 33% understood OD (once a day), 21% understood BD (twice a day) and 31% understood SOS (when needed). [[1]](#sources)
- In Lahore, only 5% to 12% of patients who could not read were able to follow their handwritten discharge prescription. A form with pictures raised this to 23% to 35%. [[2]](#sources)
- Among 1,848 people in Lebanon, instructions with pictures were understood better than written ones. [[3]](#sources)

**In the app:** Every dose is shown as a medicine strip with a sun or moon, a plain word, Urdu script and a Listen button. Times follow the simple four-part day recommended by AHRQ.

### Handwriting is misread, by people and by machines

- Mix-ups between names that look or sound alike made up about 15% of reports to the US medication error programme. [[9]](#sources)
- A Google Research team found that doctors often write only the first few letters clearly, and that most remaining machine errors come from very similar medicine names. [[10]](#sources)

**In the app:** The app never saves a reading on its own. The line cut from the paper sits above what was read, unsure fields turn amber, close names are offered, and each medicine must be agreed one by one.

### Doses are missed, more so when there are many

- In Islamabad, 279 of 741 patients with high blood pressure (37.7%) were not taking their medicine as prescribed. [[4]](#sources)
- In Multan, adherence was lower with older age, complicated schedules, several doses a day and higher cost. [[5]](#sources)

**In the app:** One strip per day instead of many boxes, alarms that also work without internet through the phone calendar, and a warning before tablets run out.

### Cost decides whether people take their medicine

- In a study of 450 patients in Islamabad, 49.6% could not afford their monthly medicine, and not affording it went together with not taking it. [[6]](#sources)

**In the app:** Stores are compared by the total for the whole prescription. A cheaper brand is only shown with the same salt and strength, and only the pharmacist can approve it.

### Medicines run short and people walk from store to store

- 31 community pharmacists in Lahore, Multan and Dera Ghazi Khan said shortages were frequent. Keeping inventories and suggesting alternatives were their most common responses. [[7]](#sources)

**In the app:** Patients see stock before they leave home and can keep it aside for two hours. The order opens on the store's billing screen with one press.

### Many small stores work without strong checks

- Of 1,003 drug stores surveyed in Karachi in 2013, 4.1% met the legal requirements and 12% had a qualified person at work. [[8]](#sources)

**In the app:** The system does the checking: expired batches cannot be billed, the oldest batch is sold first, prescription medicines need a tick, and every stock correction needs a reason.

## Features added to the first idea

| Feature | The mistake it prevents |
|---|---|
| Reading confidence with a cut-out of the paper | A wrong medicine or dose being saved without anyone noticing |
| Whole-prescription price | Choosing a store that is cheap for one medicine but does not have the rest |
| Same-salt choice that a pharmacist must approve | Going home empty-handed, or changing a brand without advice |
| Keep aside for two hours, with a code | Reaching the store after the last strip was sold |
| Clash warnings with a safer time | Double doses of one salt, and medicines that block each other |
| Running-out warning and phone calendar alarms | Stopping halfway because the tablets finished or the app was closed |
| Oldest batch first, expired batches blocked | Selling expired medicine and throwing away stock |
| Live stock between two phones | Travelling for a strip that was sold a minute ago, and two counters selling the same last strip |
| Offline billing with a waiting list | Losing sales or records when the internet drops |
| A record of every stock change | Stock going missing with no explanation |
| Dose times printed on the receipt in Urdu | Forgetting how to take the medicine after leaving the counter |

## Compared with existing solutions

| Product | What it does well | What it leaves open |
|---|---|---|
| [Dawaai](https://dawaai.pk/prescription) | Orders medicine for home delivery. You upload the prescription and a pharmacist calls you to confirm. | Its prescription page does not mention dose reminders or comparing neighbourhood stores. |
| [Medisafe](https://medisafe.com/help/) | Strong reminders, refill alerts and interaction warnings for people who enter their medicines. | We found no price or stock from local stores, so it helps after you have the medicine, not before. |
| [Oscar POS](https://oscar.pk/solutions/pharmacy) | Billing, batch and expiry tracking and stock for pharmacies in Pakistan. | Every feature listed is for the store. Nothing shows patients their dose or the live stock. |

**What is different here.** These products each solve one part. In Nuskha the same prescription travels the whole way: the paper becomes a dose strip, the strip becomes a shopping list, the list becomes an order at a nearby store, the order becomes a bill, and the bill updates the stock that the next patient sees.

Based on their public pages in December 2026.

## What this prototype cannot do

- Fast handwriting is often read wrongly. The reader is good with printed and neat writing. That is why checking is a required step.
- Stores, stock, prices and past bills are made up. Brand names, salts and strengths are real.
- Connected phones share one practice store through a link, and anyone with that link can see and change it. A real service would need a sign-in for each store, and patients would only receive what the store publishes.
- Pop-up reminders work while the site is open. The calendar alarms cover the time when it is closed.
- Only a few well-known clashes are checked. No warning does not mean two medicines are safe together.

## Medicine clash rules

Every warning in `src/data/clashRules.ts` links to the public page it comes from (NHS, HSE Ireland, Medsafe New Zealand, ConsumerMedSafety.org, Drugs.com, ACP). The list is short on purpose. The app says what to ask and never tells anyone to stop or change a dose.

## Sources

Medical studies were found through PubMed. Links go to the original articles.

1. Patel MJ and others (2013). Patients' insight of interpreting prescriptions and drug labels. PLoS One 8(6): e65019. Aga Khan University Hospital, Karachi. <https://doi.org/10.1371/journal.pone.0065019> (PubMed)
2. Clayton M and others (2012). Improving illiterate patients understanding and adherence to discharge medications. BMJ Quality Improvement Reports 1(1). Services Hospital, Lahore. <https://doi.org/10.1136/bmjquality.u496.w167> (PubMed)
3. Mourad N and others (2023). Comprehension of prescription orders with and without pictograms. BMC Public Health 23: 1926. Lebanon. <https://doi.org/10.1186/s12889-023-16856-5> (PubMed)
4. Mahmood S and others (2020). Non-adherence to prescribed antihypertensives in Islamabad. Patient Preference and Adherence 14: 73-85. <https://doi.org/10.2147/PPA.S235517> (PubMed)
5. Khan A and others (2024). Factors contributing to lack of adherence to antihypertensive medications, Nishtar Hospital, Multan. Cureus 16(9): e69396. <https://doi.org/10.7759/cureus.69396> (PubMed)
6. Noreen N and others (2023). Determinants of adherence to antihypertension medications, Islamabad. Preventing Chronic Disease 20: E42. <https://doi.org/10.5888/pcd20.220231> (PubMed)
7. Omer S and others (2021). Management of medicine shortages in the community pharmacy of Pakistan. Int J Environ Res Public Health 18(20): 10665. <https://doi.org/10.3390/ijerph182010665> (PubMed)
8. Shah SSAM and others (2016). Quality of drug stores: storage practices and regulatory compliance in Karachi. Pak J Med Sci 32(5): 1071-1076. <https://doi.org/10.12669/pjms.325.9705> (PubMed)
9. Cohen MR (2003). The 2-Week Itch. AHRQ Patient Safety Network. <https://psnet.ahrq.gov/web-mm/2-week-itch>
10. Paul S and others (2023). Weakly supervised information extraction from inscrutable handwritten document images. ICDAR 2023, arXiv 2306.06823. <https://arxiv.org/abs/2306.06823>
11. AHRQ. Explicit and standardized prescription medicine instructions (morning, noon, evening, bedtime). <https://www.ahrq.gov/health-literacy/improve/pharmacy/instructions.html>
