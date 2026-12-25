# Private Doctor: istemal aur chalane ki guide

## Website kahan hai
- Website: https://private-doctor-pk.vercel.app
- Backend: https://dawai-card-api.onrender.com/healthz
- Code: https://github.com/Hassan123advani/dawai-card

## Computer par chalana
1. Node.js 22 ya naya install karein.
2. `node tests/serve.mjs` chalayein aur http://localhost:5173 kholein. App ke liye npm ya build ki zaroorat nahi.
3. Backend bhi chahiye ho to: `cd backend`, `npm ci`, `.env.example` ki naqal `.env` banakar bharein, phir `npm run dev`.

## Test
- `node --test "tests/*.test.mjs"` (waqt, ginti, barcode, QR, calendar)
- `cd backend && npm test` (yaad dehani, ijazat, backup)

## Nayi release
GitHub ki `main` branch par code jate hi Render backend khud badalta hai. Frontend badlein to `frontend/sw.js` mein VERSION ka number barhayein.

## Google login aur zuban
- Login marzi se hai. "Baghair login" bhi sab kuch chalta hai.
- Login ke baad card khud mehfooz hote hain (badlav ke baad, 10 minute mein ek se zyada nahi) aur naye phone par usi Google account se wapas aate hain.
- Card phone par hi lock hote hain. Login ki sahoolat ke liye chaabi server par bhi band (encrypted) rehti hai. Hamare database mein naam ya email nahi rakha jata, sirf Google ID ka hash.
- Do phone par alag alag badlav hon to app poochti hai, chupke se kuch nahi mitati.
- Google login ki setting `firebase.local.json` mein hai (support email ki wajah se GitHub par nahi): `firebase deploy --only auth --config firebase.local.json`.
- Zuban: home par oopar EN / اردو ka button. Screens Urdu mein likhi jati hain aur English `frontend/js/en.js` se aati hai. Naya jumla likhein to uska tarjuma wahan bhi likhein.

## Yaad dehani kaise chalti hai
1. Phone backend ko sirf waqt deta hai (jaise 08:00, subah). Dawai, bimari ya mareez ka naam kabhi nahi jata.
2. Waqt par notification. 15 minute tak "Le li" na dabe to ek dafa phir. Helper ke chune waqt ke baad ghar walon ko khabar.
3. Render ka free server khamoshi mein so jata hai. Vercel har 15 minute dekhta hai ke yaad dehani qareeb hai ya nahi, aur sirf tab usay jagata hai.
4. Net na ho to notification nahi aati, is liye calendar (.ics) wala tareeqa sab se pakka hai.

## Jo browser mein mumkin nahi
- App band ho to website khud alarm nahi baja sakti. Hal: notification (net chahiye) ya calendar.
- iPhone par notification sirf tab jab app Home Screen par lagi ho.
- Barcode scan sirf un phones par jahan BarcodeDetector hai (aam tor par Android Chrome). Baqi par button chhupa rehta hai.
- Lock screen ki tasveer aur WhatsApp par bhejna user khud karta hai.
- Urdu awaaz har phone mein nahi hoti. Hal: apni recording ya neeche ke clips.

## Record karne wale clips (40)
| File | Bolna hai |
|---|---|
| `subah.mp3` | صبح |
| `dopahar.mp3` | دوپہر |
| `shaam.mp3` | شام |
| `raat.mp3` | رات |
| `sehri.mp3` | سحری |
| `iftar.mp3` | افطار |
| `zaroorat-par.mp3` | صرف ضرورت پڑنے پر |
| `khane-se-pehle.mp3` | کھانے سے پہلے |
| `khane-ke-baad.mp3` | کھانے کے بعد |
| `khane-ki-shart-nahi.mp3` | کھانے کی کوئی شرط نہیں |
| `aadhi-goli.mp3` | آدھی گولی |
| `ek-goli.mp3` | ایک گولی |
| `derh-goli.mp3` | ڈیڑھ گولیاں |
| `do-goli.mp3` | دو گولیاں |
| `teen-goli.mp3` | تین گولیاں |
| `char-goli.mp3` | چار گولیاں |
| `ek-capsule.mp3` | ایک کیپسول |
| `do-capsule.mp3` | دو کیپسول |
| `teen-capsule.mp3` | تین کیپسول |
| `dhai-ml.mp3` | ڈھائی ملی لیٹر |
| `panch-ml.mp3` | پانچ ملی لیٹر |
| `saarhe-saat-ml.mp3` | ساڑھے سات ملی لیٹر |
| `das-ml.mp3` | دس ملی لیٹر |
| `pandrah-ml.mp3` | پندرہ ملی لیٹر |
| `ek-qatre.mp3` | ایک قطرہ |
| `do-qatre.mp3` | دو قطرے |
| `teen-qatre.mp3` | تین قطرے |
| `char-qatre.mp3` | چار قطرے |
| `panch-qatre.mp3` | پانچ قطرے |
| `ek-puff.mp3` | ایک پف |
| `do-puff.mp3` | دو پف |
| `teen-puff.mp3` | تین پف |
| `char-puff.mp3` | چار پف |
| `ek-dafa-lagayen.mp3` | ایک دفعہ لگائیں |
| `panch-unit.mp3` | پانچ یونٹ |
| `das-unit.mp3` | دس یونٹ |
| `pandrah-unit.mp3` | پندرہ یونٹ |
| `bees-unit.mp3` | بیس یونٹ |
| `theek.mp3` | بالکل ٹھیک |
| `sab-ho-gayin.mp3` | اس وقت کی سب دوائیں ہو گئیں |

Har screen ka bayan bhi record ho sakta hai: `madad-home.mp3`, `madad-naya.mp3`, `madad-check.mp3`, `madad-card.mp3`, `madad-aaj.mp3`, `madad-mere.mp3`, `madad-sahoolat.mp3`.
