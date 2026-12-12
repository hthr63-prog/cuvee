# Cuvée · המרתף

Smart wine cellar and personal sommelier. Written in Hebrew (RTL), with English built in and more languages through Claude. React 19, TypeScript, Tailwind CSS v4 and Framer Motion, built with Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/ (relative paths, host anywhere)
```

## Component tree

```
App                         ambient scroll lighting, sticky header with progress
├─ HeroStage                pinned scene: a live 3D grape cluster turns with scroll, title parts, stats arrive
├─ CellarSection            the fridge first: tap the door to open it, tap a shelf and it slides out toward you
│  │                        as a drawer (ShelfDrawer) with every bottle and a brass tag under it
│  └─ FridgeSwitcher        the person's fridges; add another from the settings sheet
├─ CellarDetails            alerts, waiting tray, inventory
│  ├─ CoolerTwin            perspective cabinet, scroll-linked tilt/scale, zone LEDs
│  │  └─ ShelfRow           wood/steel planks, parallax per depth
│  │     └─ BottleNode      pull-out hover, quick-peek pill, drag & drop
│  └─ alerts / tray / inventory panels
├─ SommelierPanel           tonight's bottle, palate radar, buy-next, styles to avoid
├─ TastingJournal           multi-axis scorecards and history
└─ overlays                 LabelScannerModal (+ ManualEntry: winery catalogue, gallery photo),
                            PlaceBottleSheet, CoolerSettingsSheet (my fridges, ModelSelector over the whole
                            catalogue + Claude market search + manual model, ZoneDial), AccountButton, LangMenu,
                            WineStory (editorial bottle page with live 3D bottle), Bursts, Toast
```

## Rendering

Bottles are rendered with three.js (lathe-profile glass, foil capsule, canvas-drawn labels or an uploaded
label photo, PBR lighting). `src/lib/bottleRender.ts` renders each look once into a cached transparent PNG
sprite; the bottle page uses a live WebGL canvas. Wood and steel surfaces are procedural textures
(`src/lib/textures.ts`). Remote images can't be loaded inside the artifact, so photos are uploaded files.

## Labels

Each bottle's front label is drawn from a `LabelSpec` (`src/lib/labelSpec.ts`): the label's outline on the glass
(rectangle, tall, short, wide, shield, oval, arch), paper and texture, border, colour band, an engraved emblem
(château, crest, crown, star, sun, mountains, vine, tulip…) and the printed lines top to bottom, each with its
typeface (Trajan-like roman, Bodoni, script, Garamond, sans, condensed, blackletter, Hebrew). There are two kinds of label:
- **The house label** (`src/lib/house.ts`): one design the whole cellar shares, filled in with each wine's name,
  winery, grapes, vintage and region. Three styles (atelier: cotton paper with an embossed monogram; linea: an asymmetric column with a gold hairline; deco: matte black with a cut-corner gold frame), in Hebrew or English, chosen in the
  settings sheet ("תווית הבית") and saved in `Saved.house`; `findWine` dresses every wine with it.
- **The scanned label**: when a bottle is scanned, Claude returns the front label's box in the photo, the label is
  cropped (`cropLabel` in `lib/photo.ts`) and wrapped on the 3D bottle at its own proportions. Without a label box,
  the cut-out photo of the bottle (or the raw photo) stands in.
Fonts are bundled with `@fontsource` (`src/fonts.ts`), since the artifact can't load web fonts from elsewhere.

## Alex, the sommelier

`AlexCard` (top of the sommelier section) is a chat with Alex, a sommelier persona run on Claude through `sample` (`askAlex` in `lib/ai.ts`), given the whole cellar as context; bottles he names become chips that open their story. "עדכון מחירים מול השוק" asks Alex for current Israeli shelf prices (`alexPrices`), saved per wine in `Saved.prices` and merged into the wine by `findWine`. The sample catalogue's prices and facts were checked against Israeli retailers in December 2026; each wine carries `market` (store, link, date, newer vintage on shelves), shown under the price on the wine page.

## Hero photo

The opening scene is a real photograph (`src/assets/vineyard.webp`): Jon Rawlinson, "#wine #grapes #sonoma #california", Flickr, CC BY 2.0, via the Open Images dataset. The credit is in the footer.

## Label recognition

Inside Claude the page declares the `sample` capability with images. A label or bottle photo is sent
to Claude (`src/lib/ai.ts`), which returns the wine as JSON plus a box around the bottle; the card is
filled from it and matched to the catalogue when possible (`src/lib/compose.ts`). The bottle is cut out
of the photo when its background is plain (`cutoutBottle` in `src/lib/photo.ts`) and then shown instead
of the 3D render. Typing in manual entry also asks Claude for real wines matching the text (`searchWines`),
and picking one fills its full card (`describeWine`). Outside Claude these are hidden and the scan tab
falls back to a simulation.

## Where things live

| Path | What |
|---|---|
| `src/data/modelsData.ts` | Four hand-laid featured coolers, plus the catalogue and the person's own models |
| `src/data/fridges.ts` | About 150 wine coolers sold by retailers (brand, model, bottles, zones, install, size); shelf layouts are generated from those figures |
| `src/data/winesData.ts` | Cellar catalogue, market wines, starter cellar and journal |
| `src/lib/store.tsx` | Reducer + context: several fridges (each with model, temperatures, bottles), custom wines and models, journal, language. Persisted to `localStorage` |
| `src/lib/sync.ts` | Account sync: inside Claude, a private copy per person in the artifact database (`data/users/<id>/cellar`, photos under `lists/photos`); newest change wins |
| `src/lib/i18n.ts`, `src/lib/en.ts` | Languages: the Hebrew text on screen is swapped from a dictionary (English built in; other languages and unknown text translated by Claude and cached) |
| `src/lib/logic.ts` | Drinking-window status, zone/slot placement, sommelier and palate engine |
| `src/lib/ui.tsx` | UI state: selection, sheets, highlights, bursts, toasts |

## Motion

- `useScroll` on the page drives the ambient light (cool white-wine tones to Cabernet) and the header progress bar.
- `useScroll` on the cellar section drives the twin's `rotateY`/`rotateX`/`scale`, the active-zone LED and per-shelf parallax.
- Bottles: spring hover pull-out with tilt and a spotlight, drag with drop detection by `elementFromPoint`, swap on occupied slots, a gold burst when a bottle lands in its recommended zone.
- Shelf → drawer: the drawer starts exactly over the shelf in the cabinet, scaled from its front edge, and slides out with a slight tip toward you; it slides back the same way.
- Buttons: magnetic drift, a liquid-pour fill on hover, a spring press.

## Notes

- Label recognition, web search for wines and fridges, and translation into languages other than English use Claude (`sample`) and only work inside Claude. Outside it, the scanner is a simulation and the data stays in the browser.
- Cooler shelf layouts approximate the manufacturers' figures. Drinking windows and prices are illustrative.
- Drag-and-drop is enabled for mouse and pen. On touch screens, tap an empty slot to move or add a bottle, so page scrolling keeps working.

## Accounts

People sign in with a username and password chosen in the app (no Google, no e-mail). Passwords are stored only as salted PBKDF2-SHA-256 hashes (150,000 rounds). A new account starts empty: the first screen asks for the fridge's name and model, then bottles are added from the cellar.

- **Cloud accounts** need the visitor to be signed in to Claude and allowed to save (the owner, or a friend the owner shares the app with as an editor). The record is kept at `accounts/<claude id>`, which only that person and the owner can read. The cellar is kept at `data/users/<claude id>/`, which only that person can read.
- **Device accounts** are for everyone else with the link. The account and the cellar stay in that browser.
- **Admin.** The owner sees every cloud account under Account → User management and can reset any password to a one-time temporary one; the user must choose a new password at the next login. For a device account, the owner types the username, and the reset is picked up the next time that person logs in on their browser while signed in to Claude.
- **Database rules:** `accounts` read/write by the owner; `accounts/{self}` read/write by the person (interact level); `resets` readable by all, writable by the owner.

## Logo

`src/assets/brand/` holds the mark and the square app icon. The icon is a serif "C" in gold around a Bordeaux bottle, on a cabernet ground. The PNG icons, `manifest.webmanifest` and the link-preview card `thumb.png` are in `public/`.

## The public site (GitHub Pages + Firebase)

The same code also runs as an ordinary website, for anyone, with no Claude account:

- The site: `https://hthr63-prog.github.io/cuvee/`. It is built and published by `.github/workflows/deploy.yml` on every push to `main`.
- Accounts: Firebase Auth e-mail/password, through REST. The address is made up from a hash of the username (`u<hash>.<v>@cuvee.app`), so nobody types an e-mail.
- Data: Firestore, in Cuvée's own Firebase project (shared with no other app), under `cuvee_names`, `cuvee_cellars` and `cuvee_admins`. The rules are in `firestore-cuvee.rules`.
- Admin: the account whose id has a document in `cuvee_admins`. It sees every user and can reset a password. A reset creates a new sign-in with a temporary password and points the name at it, and the person must then choose their own password.
- **Without Claude** the AI features (Alex, label recognition, market prices, the fridge search) are not available. Bottles are added by typing.
- `public/config.js` keeps the key empty in the repository. Inside Claude it stays empty, and the app then uses Claude's own accounts.

### One-time setup
1. Create a new Firebase project for Cuvée (console.firebase.google.com → Add project). In it: Authentication → Sign-in method → turn on Email/Password; Firestore Database → Create database (production mode); Project settings → add a Web app.
2. Repository settings → Secrets and variables → Actions → two repository secrets: `FIREBASE_API_KEY` (the Web API key) and `FIREBASE_PROJECT_ID` (the project ID), both from Firebase Console → Project settings.
3. Recommended: in Google Cloud → APIs & Services → Credentials, limit the key to the website `https://hthr63-prog.github.io/*`.
4. Settings → Pages → Source: GitHub Actions.
5. Firebase Console → Firestore Database → Rules: replace everything with `firestore-cuvee.rules` → Publish.
6. Sign up on the site. Your id is shown in the account menu. In Firebase Console → Firestore → start the collection `cuvee_admins` with a document whose id is your id (no fields needed).
7. To move the cellar from the Claude version: Account → "העברת המרתף בין חשבונות" → copy the code there, paste it on the site.
