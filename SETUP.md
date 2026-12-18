# Setup & Connector Guide

This guide explains how to run **Isfahan Archive** locally and connect your own **Firebase**, **Google Authentication**, **media uploads**, and optional **external APIs**. No real secrets are committed to this repository.

---

## 1. Prerequisites

- **Node.js** 20+ (22+ recommended)
- **npm** (or Bun)
- A **Firebase project** with **Cloud Firestore** and **Google Sign-In** enabled (free Spark plan is sufficient)

---

## 2. Install & Configure Environment Variables

```bash
npm install
cp .env.example .env
```

Edit `.env` with your local values:

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `APP_URL` | Yes | Public URL where the app runs (e.g. `http://localhost:3000` or your production domain) |
| `PORT` | No | Express server port (defaults to `3000`) |
| `NODE_ENV` | No | `development` (mounts Vite middleware) or `production` (serves `/dist`) |
| `VITE_ADMIN_EMAIL` | Recommended | Google account email displayed for Designer Studio administration |
| `GEMINI_API_KEY` | Optional | Server-side key if you extend the backend with AI-generated historical clues or narration |
| `MAX_UPLOAD_MB` | No | Maximum media upload size for Designer Studio files (defaults to `25`) |

> **Security rule:** Never prefix private API keys with `VITE_`. Anything starting with `VITE_` is bundled into client-side JavaScript.

---

## 3. Connect Your Own Firebase Project

1. Open the [Firebase Console](https://console.firebase.google.com/) and create (or select) a project.
2. Add a **Web App** inside Project Settings and copy its client config values.
3. Copy the template config file:

   ```bash
   cp firebase-applet-config.example.json firebase-applet-config.json
   ```

4. Paste your project's values into `firebase-applet-config.json`:
   - `projectId`
   - `appId`
   - `apiKey`
   - `authDomain`
   - `firestoreDatabaseId` (use `"(default)"` for standard databases, or your named Enterprise database ID)
   - `storageBucket`
   - `messagingSenderId`
   - `oAuthClientId` (from **Authentication → Sign-in method → Google**)

   > `firebase-applet-config.json` is listed in `.gitignore` so your project config is not accidentally committed.

5. Enable **Google Sign-In** in **Firebase Console → Authentication → Sign-in method → Google**.
6. Add your local and production hostnames (`localhost`, `your-domain.com`) to **Authentication → Settings → Authorized domains**.
7. Create a **Firestore Database** in **Firebase Console → Build → Firestore Database**.

---

## 4. Configure Admin Access & Security Rules

1. Open `firestore.rules` and replace the bootstrapped admin email with your own verified Google account email:

   ```javascript
   function isAdmin() {
     return isVerifiedUser() && (
       request.auth.token.email == 'you@example.com' ||
       exists(/databases/$(database)/documents/admins/$(request.auth.uid))
     );
   }
   ```

2. Update `ADMIN_EMAIL` in `src/types/puzzle.ts` to match your admin email (or read from `import.meta.env.VITE_ADMIN_EMAIL`).
3. Deploy the rules using the Firebase CLI:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use YOUR_FIREBASE_PROJECT_ID
   firebase deploy --only firestore:rules
   ```

4. Optionally grant additional designers access by creating a document at `/admins/{USER_UID}` with fields:
   - `uid`: string (the user's Firebase Auth UID)
   - `grantedAt`: timestamp

5. Sign into the app with your admin Google account, open the **Designer** tab, and click **Load Starter Chapters** to populate the initial three chapters in Firestore.

> See `firebase-blueprint.json` and `security_spec.md` for the complete data schema and threat model.

---

## 5. Media Uploads & External Connectors

The **Designer Studio** accepts two ways to attach destination content (`url`, `audio`, `video`, or `art`) to any puzzle chapter:

1. **Direct Upload (Built-in Express API):**
   - Drag and drop MP3, WAV, OGG, MP4, WebM, PNG, JPG, WebP, or SVG files (up to 25 MB) into the Designer Studio uploader.
   - Files are stored in `data/uploads/` (ignored by git) and served at `/uploads/<filename>`.
   - **Production hosting tip:** For ephemeral serverless hosts (Cloud Run, Render, Fly.io), swap the `multer.diskStorage` adapter in `server.ts` with **Cloudflare R2**, **AWS S3**, **Google Cloud Storage**, or **Firebase Storage** so uploaded media persists across container restarts.

2. **External URLs / CDNs:**
   - Paste any `https://` URL directly into the **Destination URL** field—ideal for Vimeo/YouTube-hosted video embeds, museum archive links, custom ARG microsites, Shopify/itch.io pages, or private escape-room control endpoints.

3. **Optional External Analytics / Webhook Connectors:**
   - To forward solve events to **Discord**, **Slack**, **PostHog**, **Plausible**, or an escape-room **Node-RED / MQTT / Home Assistant** rig, add a `POST /api/events` webhook relay inside `server.ts` and store your webhook secret in `.env` (never in client code).

---

## 6. Run & Build

```bash
# Development server (Express API + Vite middleware on http://localhost:3000)
npm run dev

# Type check
npm run lint

# Production bundle
npm run build

# Start production server
NODE_ENV=production npm start
```
