# NovaPlay — developer ko dene wala note (Hindi)

Is note me likha hai ki app me kya bana hai, kaun sa code kahan hai, aur
app kaise chalta, banta aur server pe jata hai. Developer ke liye isi ka
English version `HANDOVER.md` me hai. `README.md` bhi padhna: usme kanoon
aur license ki zaroori baatein likhi hain, jo asli players aane se pehle
poori honi chahiye.

## 1. Code me kya-kya hai

Code ke teen hisse hain:

- **`backend/`** — server aur admin panel
  - `prisma/schema.prisma`: database ki saari tables
  - `prisma/seed.ts`: har deploy pe chalta hai. Admin na ho to default admin banata hai, ek popup daalta hai, aur "bina khela paisa" ginne wala niyam database me lagata hai
  - `src/app.ts`: server ka main file, saare raaste (routes) yahin jude hain
  - `src/routes/`: har kaam ki alag file (games, wallet, admin, …)
  - `src/services/`: asli logic (har game ki alag file)
  - `src/config/env.ts`: server kaun-kaun si settings padhta hai
  - `public/admin.html`: pura admin panel isi ek file me hai
- **`mobile/`** — app (React Native / Expo)
  - `src/screens/`: har game aur har screen (Home, Wallet, VIP, Ranking, …) ki file
  - `src/components/`: baar-baar use hone wale hisse (Home slider, popup, game tile)
  - `src/api/backend.ts`: app server se jo bhi baat karta hai, sab yahan
  - `android/`: Android ka project, isi se APK banta hai
- **`admin-app/`** — chhota Android app jo admin panel kholta hai

## 2. Kya kahan chal raha hai

| Kya | Kahan |
| --- | --- |
| Server aur admin panel | Vercel, team `mangak`, project `novaplay-server`. Pata: `https://novaplay-server.vercel.app`, admin panel: `/admin.html` |
| Database (players ka saara data) | PostgreSQL (Neon, `neondb`), Vercel project se juda. Iska link Vercel ki settings me `DATABASE_URL` naam se hai — repo me kabhi nahi |
| Code | GitHub: `mangalkumar71643-creator/Nova-Play-`, branch `main` (purana `10s2` repo ab use nahi hota) |

`main` pe jo bhi code push karo, Vercel use apne aap live (production) kar
deta hai. Kisi aur branch pe push karne se ek test version (preview) banta hai.

**Dhyan rahe:** jab tak `DATABASE_*` settings Preview ke liye bhi on hain,
test version bante waqt bhi live database ka dhaancha badal jata hai.

## 3. Server ki secret settings

Yeh Vercel me rakhi hain: project kholo, phir Settings, phir Environment
Variables. Inhe kabhi code me, chat me ya WhatsApp pe mat daalna. Saari
settings ki list `backend/src/config/env.ts` me hai.

- `DATABASE_URL`: database ka link
- `JWT_SECRET`: login ki secret. Jiske paas yeh ho, woh kisi ke bhi naam se login kar sakta hai
- `DEPOSITS_ENABLED`: jab tak yeh `"true"` na ho, deposit band rehta hai
- `GAME_MAX_PAYOUT`, house edge aur bonus ki settings: `env.ts` me dekho
- `KYC_PROVIDER_MODE`, `PAYMENT_PROVIDER_MODE`, `SMS_PROVIDER_MODE`: teeno abhi `mock` (nakli) hain

## 4. Apne computer pe chalana (developer ke liye)

Server:

```
cd backend
npm install
# .env.example se backend/.env banao, apna DATABASE_URL aur JWT_SECRET daalo
npx prisma db push
npx tsx prisma/seed.ts
npm run dev            # http://localhost:4000, jaanch ke liye /health
```

App (yeh live server se baat karta hai; server ka pata
`mobile/src/api/client.ts` me `API_BASE_URL` hai):

```
cd mobile
npm install
npx expo start         # ya: npx expo start --web
```

## 5. APK banana (developer ke liye)

```
cd mobile/android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a \
  -Pandroid.enableMinifyInReleaseBuilds=true \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=true
# APK yahan banega: mobile/android/app/build/outputs/apk/release/app-release.apk
```

Phir `python3 mobile/scripts/publish-apk.py mobile/android/app/build/outputs/apk/release/app-release.apk` chalao. Ye APK ko
`backend/public/download/NovaPlay.apk` par rakhta hai (sirf tab jab wo app ki key se sign ho aur wahan wale se purana na ho)
aur uska version `backend/src/config/apkRelease.json` me likhta hai. Dono files ek saath commit karo. Live hone ke baad purane
app wale players ko khulte hi update ka message milega. Admin panel me kuch set nahi karna padta.

Abhi APK test wali key (debug keystore) se sign hota hai. Play Store pe
daalne se pehle apni asli signing key banao aur use sambhal ke rakho. Yeh
key kho gayi to app ka update nahi daal paoge.

Admin app: `cd admin-app && ./gradlew assembleRelease`.

**App ko chhota rakhna** (lagbhag 30 MB): pictures WEBP me zyada se zyada quality 80 par hain (`mobile/scripts/art/to_webp.py` art banate waqt
rokta hai; `python3 mobile/scripts/art/shrink_webp.py` `mobile/assets` ki purani pictures ke liye wahi karta hai). Fonts chhote kiye hue hain:
`pip install fonttools` ke baad `python3 mobile/scripts/fonts/subset.py` paanchon Montserrat fonts (sirf Latin; poore fonts
`mobile/scripts/fonts/full` me hain) aur `assets/fonts/MaterialCommunityIcons.subset.ttf` (sirf wo icons jo app me likhe hain; `mobile/metro.config.js`
app ko 1.3 MB wale poore font ki jagah ye chhota font load karwata hai) banata hai. **Naya icon jodne ke baad `subset.py` dobara chalao** aur
`python3 mobile/scripts/fonts/check_icons.py` bhi (agar app ka koi icon ya symbol chhoot gaya to ye fail hota hai).

## 6. Har feature ka code kahan hai

| Feature | Server | App | Admin panel |
| --- | --- | --- | --- |
| Login (player: phone OTP, admin: email/password) | `routes/auth.routes.ts`, `services/authService.ts`, `services/otpService.ts` | `screens/LoginScreen.tsx`, `OtpScreen.tsx` | Settings, phir Change login |
| Wallet, withdraw, history, balance records | `routes/wallet.routes.ts`, `services/paymentService.ts` | `screens/WalletScreen.tsx`, `DepositScreen.tsx`, `WithdrawScreen.tsx`, `HistoryScreen.tsx`, `BalanceRecordsScreen.tsx` | Transactions (withdraw ki manzoori) |
| Sirf jeeta hua paisa withdraw ho | `Wallet.unplayedDeposit` aur `prisma/seed.ts` ka niyam | — | — |
| Games (lagbhag 40, har game ki alag file) | `services/*Service.ts`, `routes/*.routes.ts` | `screens/*Screen.tsx`, tile: `components/GameTile.tsx` | Games, Reports |
| Teen Patti Club (asli Teen Patti, 2-5 players; quick play boots ya player ki apni boot aur size, open ya dosto ka table; house ko har pot ka kam se kam 5% rake) | `services/teenPattiClubEngine.ts` (rules), `teenPattiClubService.ts` (tables, wallet, timer), `routes/teenPattiClub.routes.ts`; check: `scripts/check-teen-patti-club.ts` | `screens/TeenPattiClubScreen.tsx`, `screens/club/*`, `components/club/*` | Reports → Games |
| Ring Gauntlet (ring ke segments chadho: bahar wali 8, beech wali 6, andar wali 4; kabhi bhi cash out ya part cash out, autoplay; har ring ke har segment ka return theek 90%) | `services/ringGauntletEngine.ts` (odds), `ringGauntletService.ts`, `routes/ringGauntlet.routes.ts`; check: `scripts/check-ring-gauntlet.ts` | `screens/RingGauntletScreen.tsx`, `screens/ring/*` | Reports, phir Games |
| Turbo Sevens (ek payline ka 777 slot, chautha bonus reel: x2/x5/x10, $+ aur $$+ cash, respin wheel; exact return 90%) | `services/turboSevensEngine.ts` (reels, paytable, exact hisab), `turboSevensService.ts`, `routes/turboSevens.routes.ts`; check: `scripts/check-turbo-sevens.ts` | `screens/TurboSevensScreen.tsx`, `screens/turbo/*` | Reports, phir Games |
| Garuda Gold (3 reel, 5 line ka mandir wala slot; chautha MULTIPLIER REEL 1x-100x, jeet pe NUDGE coin 10x-500x tak le jata hai; EX bet 1.5 guna: 1x nahi, nudge zyada aur bade; dono mode me exact return 90%; ek spin me zyada se zyada ₹5,00,000, owner ke kehne pe: `GARUDA_MAX_PAYOUT`) | `services/garudaGoldEngine.ts` (reels, paytable, multiplier reel, nudge table, exact hisab), `garudaGoldService.ts`, `routes/garudaGold.routes.ts`; check: `scripts/check-garuda-gold.ts` | `screens/GarudaGoldScreen.tsx`, `screens/garuda/*`; art `scripts/art/garuda/` | Reports, phir Games |
| Gem-wheel slot (abhi ka naam **Ratna Chakra**, asli naam owner baad me chunenge; naam `gemWheelEngine.ts` ke `GEM_WHEEL_NAME`, `mobile/src/screens/gemwheel/name.ts` aur admin.html ki game list me hai; title aur Home tile ki tasveer name.ts se banti hai): 3 reel, 5 line ka shahi mahal wala slot; chautha MULTIPLIER REEL 1x-15x, uska WHEEL coin kisi bhi spin pe do ring wala LUCKY WHEEL ghumata hai (bahar ki ring 3x-40x aur ROYAL; royal ring 20x-1000x; har hissa barabar mauka); EX bet 1.5 guna: har 1x coin 2x, WHEEL coin dugne; dono mode me exact return 90%; ek spin me zyada se zyada ₹5,00,000: `GEM_WHEEL_MAX_PAYOUT` | `services/gemWheelEngine.ts` (reels, paytable, multiplier reel, wheel, exact hisab), `gemWheelService.ts`, `routes/gemWheel.routes.ts` (`/gem-wheel`); check: `scripts/check-gem-wheel.ts` | `screens/GemWheelScreen.tsx`, `screens/gemwheel/*` (wheel: `LuckyWheel.tsx`); art `scripts/art/gemwheel/` | Reports, phir Games |
| Wildlife ways slot (abhi ka naam **Bison Thunder**, asli naam owner baad me chunenge; naam `bisonWaysEngine.ts` ke `BISON_WAYS_NAME`, `mobile/src/screens/bisonways/name.ts` aur admin.html ki game list me hai; title aur Home tile ki tasveer name.ts se banti hai): 6 reel x 4 row, 4096 ways (symbol pehli reel se har way pe paise deta hai, 3+ reel; WILD reel 2-5 pe); 3-6 SCATTER 2x-100x dete hain aur 8/12/15/20 free games shuru karte hain, jinme har WILD pe x2, x3 ya x5 hota hai (kai WILD wala way sabse guna hota hai; SCATTER aur games jodte hain); BUY BONUS = 58 bet me 8 free games; exact return 90.00% (kharida bonus 89.56%), free games 173 spin me ek baar; ek spin me zyada se zyada ₹5,00,000: `BISON_WAYS_MAX_PAYOUT`. Jaanwar aur art hamare apne (bison, bhalu, bhediya, baaz, moose), kisi aur game ka naam, art ya look nahi | `services/bisonWaysEngine.ts` (reels, paytable, ways, free games, exact hisab), `bisonWaysService.ts`, `routes/bisonWays.routes.ts` (`/bison-ways`); check: `scripts/check-bison-ways.ts` | `screens/BisonWaysScreen.tsx`, `screens/bisonways/*`; art `scripts/art/bisonways/` | Reports, phir Games |
| Ek bet pe sabse zyada jeet (max win) | `services/settingsService.ts` | game screens me dikhta hai | Reports, phir Max win per bet |
| Result Rules: kam-paise wale games (Win Go, Trx Win Go, K3, 5D, Jhandi Munda, 7 Up Down, Dragon Tiger, Andar Bahar, Teen Patti, Roulette, Baccarat) me jab sirf ek player ho: round ka apna random result aur House ka hissa, ya "Least wins"; default Win Go / Trx Random 40%, baaki Least wins; jaanch: `scripts/check-solo-rules.ts` | `services/soloRuleService.ts`, har game ka settle | rules text: `utils/soloRule.ts`, `components/ResultRuleNotice.tsx`, Win Go, Trx Win Go, K3, 5D, Jhandi Munda | Result Rules |
| App khulne ke popup aur Home slider (button ke saath: popup ka PLAY button aur uski picture uska game kholte hain; "Download app" wale popup sirf website pe, `?web=1`) | `services/popupService.ts`, `routes/popups.routes.ts` | `components/HomePopups.tsx`, `components/HomeSlider.tsx`, `components/PromoButton.tsx` | Popups, Home Slider |
| Gift code | `services/giftCodeService.ts` | `screens/GiftCodeScreen.tsx` | Gift Codes |
| VIP level aur bonus, Ranking | `services/vipService.ts`, `services/rankingService.ts` | `screens/VipScreen.tsx`, `RankingScreen.tsx` | — |
| UID se test balance jodna | `routes/admin.routes.ts` | — | Users, phir Add test balance |
| Khelne ki seema (limit, khud ko block karna) | `services/responsibleGamblingService.ts` | Settings | — |

## 7. Abhi kya nakli (mock) hai

- **KYC (pehchaan ki jaanch):** `services/kycService.ts` me nakli provider hai.
- **SMS/OTP:** `services/smsService.ts` nakli mode me OTP bhejta nahi, seedha jawab me de deta hai. Asli SMS ki koi company abhi judi nahi hai (Fast2SMS hata diya gaya); UK ki SMS company jodni hogi. Asli players ke saath nakli mode kabhi mat chalana.
- **Payment:** StockPay (UPI, INR) ka **test-mode** integration jud gaya hai — `services/stockpayService.ts`, routes `/wallet/upi/*`, aur webhook `/webhooks/stockpay`. Sirf test key (`sk_test_...`) chalti hai, aur test mode me sirf `STOCKPAY_TEST_PHONES` wale numbers deposit kar sakte hain. Webhook secret aur setup ki jaankari `backend/README.md` me hai. Asli paisa lene se pehle gambling license aur poori compliance zaroori hai. Purana mock provider `services/paymentService.ts` me abhi bhi hai, aur woh normal deposit abhi bhi band hai (`DEPOSITS_ENABLED`).
- **Game ka random number system (RNG):** imaandaar hai aur server pe chalta hai, par kisi testing lab ka certificate nahi hai.
- **Desh ke hisaab se rok (geo-restriction):** bana hi nahi hai.

In sab ke liye us desh ki licensed company chahiye jahan app ka license
hai. RNG ke liye lab ka certificate bhi chahiye.

## 8. Admin login

Admin ka account database me hai (`User` table, role `ADMIN`). Use admin
panel se badal sakte ho: Settings, phir Change login. Seed sirf tab
default admin banata hai jab koi admin na ho.

## 9. Sirf phone ho to aap kya kar sakte ho

- **Code dekhna:** GitHub app, ya Chrome me github.com.
- **Developer ko GitHub ka access dena:**
  1. Chrome me repo kholo.
  2. Menu me "Desktop site" on karo.
  3. Repo ki Settings me jao, phir Collaborators.
  4. "Add people" dabao aur developer ka GitHub username daalo.
- **Developer ko Vercel ka access dena:**
  1. Chrome me vercel.com kholo, Desktop site on karke.
  2. Team "mangak" kholo, phir Settings, phir Members.
  3. Developer ka email daalke invite karo.
- **Code badalna, APK banana, server chalana:** yeh phone se nahi hota, developer apne computer pe karega.
- **Password kabhi share mat karna.** Hamesha upar wale tareeke se access do. Kaam khatam hone pe access hata do.
