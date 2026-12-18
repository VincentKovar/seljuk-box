<div align="center">

# Isfahan Archive — 3D Seljuk Combination Lockbox

**An interactive 3D historical puzzle mechanism, multi-chapter narrative engine, and designer analytics studio inspired by the 1200 AD brass lockbox of Isfahan.**

[![Three.js](https://img.shields.io/badge/3D-Three.js_PBR-b88433?style=flat-square)](#architecture--technical-highlights)
[![React 19](https://img.shields.io/badge/UI-React_19_+_TypeScript-278ee0?style=flat-square)](#architecture--technical-highlights)
[![Web Audio](https://img.shields.io/badge/Audio-Procedural_Clockwork-5aa79f?style=flat-square)](#key-features)
[![Firebase](https://img.shields.io/badge/Backend-Firestore_+_Auth-d4a656?style=flat-square)](SETUP.md)

<br />

<img src="public/assets/aistudio/Screenshot_2026-12-18_at_11.09.05_AM_e96f1d89.png" alt="Isfahan Archive 3D Seljuk Combination Lockbox screenshot showing concentric Abjad dials, bronze geometric engraving, and glowing blue center gem" width="900" />

<sub>*Live WebGL render of Chapter 2 ("Echoes of Isfahan") in the bronze finish—featuring procedural hammered metal normal/bump maps, inlaid Arabic calligraphy cartouches, eight independent rotating Abjad cylinders, and the illuminated sapphire release gem.*</sub>

</div>

---

## The Historical Artifact (597 AH / 1200–1201 AD)

In **1200–1201 AD**, the Persian astrolabe-maker **Muhammad ibn Hamid al-Asturlabi al-Isfahani** crafted an extraordinary brass combination lockbox inlaid with silver and copper—today preserved as **Inventory No. 1/1984** at [**The David Collection** (*Davids Samling*) in Copenhagen, Denmark](https://www.davidmus.dk/en/collections/islamic/materials/metal/art/1-1984).

Its locking lid features **four concentric double dials**, each divided into **16 positions** marked with historical Arabic **Abjad** numerals—producing **$16^8 = 4{,}294{,}967{,}296$** possible combinations. Around the same decade, the polymath **al-Jazari** documented related multi-dial mechanical locks in his *Book of Ingenious Mechanical Devices*.

> **View the real historical artifact:**
> - **The David Collection (Copenhagen) — Inv. No. 1/1984:** [davidmus.dk — Fragment of a box with a combination lock](https://www.davidmus.dk/en/collections/islamic/materials/metal/art/1-1984)
> - **Museum With No Frontiers (MWNF) Archival Entry:** *Cast and hammered brass, inlaid with silver and copper · Late 12th / early 13th century, Seljuq Iran (Isfahan)*
>
> *Optional for forks:* If you obtain licensed photography of the museum fragment for your own repo, place it at `docs/assets/historical-casket.jpg` and embed it alongside the mechanism schematic below.

---

## How the Mechanism Works

<div align="center">
  <img src="docs/assets/seljuk-mechanism-diagram.svg" alt="Schematic of the 4-dial concentric Abjad lock matrix and blue gem unlock permission sequence" width="900" />
</div>

---

## Key Features

- **Real-Time 3D Museum PBR Craftsmanship (`Three.js`):** Composite multi-part casket built entirely procedurally—zero external `.glb` or texture files to 404. Includes `RoomEnvironment` studio reflections, high-res hammered brass/bronze/silver diffuse, bump, and roughness maps, turned corner bun feet (`LatheGeometry`), instanced dome rivets, interior glazed Kashan star tiles, spinning clockwork gears, retracting spring-loaded locking bolts, and a lid that stays **coaxially attached to its rear barrel hinges** as it swings open 102°.
- **Pure Clockwork Escapement Audio (`Web Audio API`):** Every dial turn synthesizes authentic mechanical brass tick/tock escapement transients, pawl catches, and tumbler pin drops—no electronic beeps—followed by a latch-release cascade and Hijaz chord when the lid opens.
- **Explicit Blue-Gem Release Gesture:** Aligning all 8 cylinders illuminates the central sapphire cabochon gem while keeping the box latched. Pushing the gem (directly in 3D or via the prompt button) depresses it with a lock-release click—acting as an intentional **browser user-gesture gate** for autoplaying audio, video, or navigating to the next chapter.
- **Responsive Desktop & Mobile Controls:** Orbit with mouse drag or 1-finger touch, pinch to zoom, click/tap directly on any 3D outer or inner ring (right-click to reverse), or use the collapsible bottom control dock (`H` to toggle) with precision stepper buttons, camera angle presets (`3/4`, `Top`, `Side`), live metal finish swatches (`Brass`, `Bronze`, `Silver`), and an optional Abjad Alignment Key.
- **No-Code Puzzle Designer Studio:** Create, reorder, publish, and delete chapters. Visually choose target and starting Abjad combinations, attach **external webpage URLs** or drag-and-drop **audio, video, and artwork files** (up to 25 MB via the Express upload API), and preview rewards live.
- **Multi-Chapter Progression & Analytics Dashboard:** Tracks completions, best move counts, solve times, hints used, and auto-solves across chapters. Guest progress persists in `localStorage`, while signed-in players sync to **Cloud Firestore**. Administrators view completion funnels, daily trends (`Recharts`), per-chapter breakdowns, and exportable **CSV** reports.

---

## Use Cases

| Audience | How They Use Isfahan Archive |
| :--- | :--- |
| **Online Puzzle Hunts & ARGs** | Embed a tactile 3D gatekeeper puzzle between story acts; reveal hidden URLs, secret audio transmissions, or archival clues when solved. |
| **Escape Rooms (Digital & Hybrid)** | Use on tablets or companion web apps to unlock video briefings, trigger audio cues via the blue gem gesture, and monitor solve rates & bottlenecks per chapter. |
| **Museum & Heritage Experiences** | Let visitors manipulate a faithful digital twin of Muhammad ibn Hamid al-Asturlabi's 1200 AD mechanism while learning about Seljuk metalwork and Abjad numerals. |
| **Game Makers & Technical Producers** | Fork as a reusable React + Three.js artifact module with pluggable media destinations, clean modular architecture, and backend completion telemetry. |
| **Hiring Managers & Design Reviewers** | Showcases end-to-end engineering: procedural 3D PBR rendering, raycast kinematics, synthesized Web Audio, full-stack Express uploads, hardened Firestore security rules, and responsive UX design. |

---

## Instructions for Use

### Playing the Puzzle
1. **Inspect & Orbit:** Drag anywhere on the canvas to rotate the 3D casket; scroll or pinch to zoom. Use `3/4`, `Top`, or `Side` in the bottom dock to jump between camera angles.
2. **Turn the Concentric Rings:** Click or tap any **outer** or **inner** Abjad ring to rotate it clockwise one notch (right-click to reverse). On mobile, you can also use the dock's **Dial / Outer–Inner / ◀ ▶** precision stepper.
3. **Align All 8 Symbols:** Watch each dial bezel warm with golden sheen as pairs align beneath their 12-o'clock brass pointer. Toggle **Key** in the dock anytime to reveal the chapter's cipher hint.
4. **Push the Illuminated Blue Gem:** Once all 8 cylinders seat, the central sapphire gem glows bright blue. Click or tap the gem (or select **Push Blue Gem to Open**) to depress the latch, retract the internal bolts, swing open the hinged lid, and reveal the destination reward.
5. **Advance Through Chapters:** Switch to **Chapters** to replay unlocked seals or move forward through the campaign.

### Designing Puzzles & Reviewing Analytics
1. Click **Sign In** with your configured admin Google account (see [SETUP.md](SETUP.md)).
2. Open **Designer** to load starter chapters, create new ones, pick custom 4-dial Abjad combinations, switch metal finishes, and attach destination URLs or uploaded audio, video, and art files.
3. Open **Analytics** to inspect starts vs. completions, completion rates, average solve times, hint usage, and export filtered CSV logs.

---

## Quick Start (Local Development)

> **Before pushing to GitHub:** Real secrets, `.env`, `firebase-applet-config.json`, and uploaded runtime media in `data/uploads/` are excluded by `.gitignore`. Follow [SETUP.md](SETUP.md) to configure your own Firebase project and optional API keys.

```bash
# 1. Install dependencies
npm install

# 2. Copy safe configuration templates
cp .env.example .env
cp firebase-applet-config.example.json firebase-applet-config.json

# 3. Fill in your own Firebase credentials (and optional keys) — see SETUP.md

# 4. Run Express + Vite full-stack server on http://localhost:3000
npm run dev
```

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Express backend + Vite middleware on port `3000` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `NODE_ENV=production npm start` | Serves the compiled production app & upload API |

---

## Architecture & Technical Highlights

```text
├── src/
│   ├── three/
│   │   ├── textures.ts           # Procedural 1024px PBR diffuse, bump, roughness & Abjad dial maps
│   │   └── buildCasket.ts        # Composite 3D casket, rear hinges, gears, bolts & blue gem latch
│   ├── audio/
│   │   └── soundEngine.ts        # Procedural Web Audio clockwork ticks, latch release & Hijaz score
│   ├── components/
│   │   ├── SeljukCanvas.tsx      # Three.js lifecycle, RoomEnvironment, damping & raycast controller
│   │   ├── UnlockRevealModal.tsx # Multi-format reward viewer (URL, audio, video, artwork)
│   │   ├── ChaptersView.tsx      # Multi-chapter progression board
│   │   ├── DesignerStudio.tsx    # Chapter editor, dial picker & drag-and-drop media uploader
│   │   ├── AnalyticsDashboard.tsx# Recharts completion funnel, trends & CSV export
│   │   └── ProceduralArtwork.tsx # Twelve-fold Seljuk girih rosette SVG plate
│   ├── lib/
│   │   ├── firebase.ts           # Firebase SDK init, Google Auth & structured error reporting
│   │   └── storage.ts            # Firestore CRUD, localStorage guest fallback & validation
│   └── types/puzzle.ts           # 16 Abjad glyphs, chapter schema & starter campaign
├── server.ts                     # Express server with validated MIME/size media upload API
├── firestore.rules               # Hardened RBAC, PII isolation & strict schema validation rules
├── firebase-blueprint.json       # Data model blueprint
├── security_spec.md              # Security invariants & adversarial payload specs
└── SETUP.md                      # Step-by-step connector, API & deployment guide
```

### Security Notes
- **Zero Secrets in Git:** `.env*` (except `.env.example`), `firebase-applet-config.json`, private keys, and `data/uploads/*` are ignored in `.gitignore`.
- **Hardened Firestore Rules:** Enforces strict allowlisted keys, server timestamps (`request.time`), PII isolation (`/users/{uid}/profile/info`), append-only analytics events, and verified-email admin gating. Always review and adapt `firestore.rules` before launching publicly.
- **Safe Media Uploads:** `server.ts` enforces strict MIME allowlists, 25 MB size caps, randomized filenames, `X-Content-Type-Options: nosniff`, and CSP sandboxing on served SVGs.

---

## Credits & Historical Sources

<img width="1371" height="1060" alt="Screenshot 2026-12-18 at 11 09 05 AM" src="https://github.com/user-attachments/assets/72def536-0d73-4798-a246-6733ab18f1ec" />

- Historical Inspiration: **Muhammad ibn Hamid al-Asturlabi al-Isfahani**, *Combination Lockbox*, 597 AH / 1200–1201 AD.
- Related Mechanical Tradition: **Ismail al-Jazari**, *The Book of Knowledge of Ingenious Mechanical Devices* (1206 AD).
- License: SPDX `Apache-2.0` (verify rights before redistributing third-party museum imagery or custom chapter media).
