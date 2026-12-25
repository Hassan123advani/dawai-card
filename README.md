# پرائیویٹ ڈاکٹر (Private Doctor)

Urdu aur English mein chalti hai, aur chahein to Google se login. Angrezi parchi ko tasveer aur awaaz wale Urdu card mein badalne wali mobile website. Un mareezon ke liye jo parh nahi sakte.

- **Website:** https://private-doctor-pk.vercel.app
- **Guide:** [docs/GUIDE.md](docs/GUIDE.md) aur **research:** [docs/RESEARCH.md](docs/RESEARCH.md)

| Hissa | Kya hai |
|---|---|
| `frontend/` | HTML, CSS, JavaScript. Framework aur build nahi. Data phone ke andar (IndexedDB), offline chalti hai |
| `backend/` | Node + Express, Render par. Waqt par notification, ghar walon ko khabar, band (encrypted) backup |
| `firestore.rules` | Database sirf backend khol sakta hai |
| `tests/` | App ke hisaab ke test |

App koi dawai, miqdar ya waqt khud nahi batati. Jo doctor ne likha wohi helper likhta hai.

Libraries: qrcode-generator (MIT, Kazuhiko Arase), Noto Nastaliq Urdu aur Lexend (OFL). Mausam: Open-Meteo.com.
