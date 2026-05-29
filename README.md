# Baseball Games

A mobile-first web app for playing pick-up baseball-side-games with friends. Two games to start:

- **Moundball** — guess Dirt or Grass each pitch.
- **Mini Fantasy** — snake-draft a 9-batter lineup and score at-bats.

Two play modes:

- **Single device** — pass one phone around. No backend, works offline.
- **Invite others** — share a link, each player joins on their own phone. Needs a free Firebase project.

---

## 1. Run it locally

```bash
npm install
npm run dev
```

Open the URL it prints (usually `http://localhost:5173`). Single-device mode works immediately. Invite mode requires the Firebase setup below.

---

## 2. Enable invite-mode multiplayer (optional, free)

You only need this if you want players to join from their own phones. Single-device mode works without it.

### a. Create a Firebase project

1. Go to <https://console.firebase.google.com>, click **Add project**, give it any name (e.g. "baseball-games"). You can decline Google Analytics.
2. In the left sidebar, open **Build → Realtime Database**. Click **Create Database**, pick a location, then choose **Start in locked mode** (we'll set rules in step c).
3. In the left sidebar, click the gear ⚙️ → **Project settings** → scroll to **Your apps** → click the `</>` web icon. Register the app (any nickname), skip the SDK snippet — you only need the config object.
4. Copy the `firebaseConfig` values.

### b. Add your config to `.env`

```bash
cp .env.example .env
```

Open `.env` and paste each value. The DB URL looks like `https://your-project-default-rtdb.firebaseio.com`.

### c. Apply database rules

The repo includes `database.rules.json` with open read/write rules limited to the `/games` path. You can deploy these via the Firebase CLI (`firebase deploy --only database`) or paste them into the Firebase console under **Realtime Database → Rules**.

> **About security**: these rules let anyone with your project URL read/write game data. Since games are ephemeral and the URLs are random codes, this is fine for casual use. If the app gets popular, lock it down with Firebase Auth.

Restart `npm run dev` and the "Invite Others" button is now active.

---

## 3. Deploy (pick one)

All three options are free for casual use and serve a static build of the app.

### Option A — Vercel (easiest, recommended)

1. Push this folder to a GitHub repo (`git init && git add . && git commit -m "init"`, then create a repo on github.com and follow their push instructions).
2. Go to <https://vercel.com>, sign in with GitHub, click **Add New… → Project**, pick the repo.
3. Vercel auto-detects Vite. Before clicking Deploy, expand **Environment Variables** and paste every `VITE_FIREBASE_*` key from your `.env`.
4. Click **Deploy**. You get a `*.vercel.app` URL. Every `git push` re-deploys.

### Option B — Netlify

1. Push to GitHub like above.
2. <https://app.netlify.com> → **Add new site → Import from Git** → pick the repo.
3. Build command and publish dir are filled in by `netlify.toml`. Add the same `VITE_FIREBASE_*` env vars under **Site settings → Environment variables**.
4. Deploy.

Or drag-and-drop: `npm run build`, then drag the `dist/` folder onto <https://app.netlify.com/drop>. (You lose env-var support this way, so only suitable for single-device-only builds.)

### Option C — Firebase Hosting

Stays inside the Google ecosystem.

```bash
npm install -g firebase-tools
firebase login
firebase use --add        # pick the project you created above
npm run build
firebase deploy
```

This deploys `dist/` to Firebase Hosting (config in `firebase.json`) and the database rules from `database.rules.json`. You get a `*.web.app` URL.

> Note: with this option, the Firebase env vars need to be embedded at build time. Put them in `.env` before running `npm run build`.

---

## How the games work

### Moundball
1. Host enters point values for **Dirt** and **Grass** (different values let you weight the rarer call).
2. Each round, every player picks Dirt or Grass. In single-device mode the host taps each pick on a shared grid. In invite mode each player picks on their own phone, and others' picks reveal only after you've locked yours.
3. The host can submit the actual **Result** at any time. Correct guesses earn the right number of points.
4. New round starts automatically. Continues until the host taps **End Game**.

### Mini Fantasy
1. Host sets **picks per player** (capped by 9 ÷ players) and adjusts point values for each at-bat outcome.
2. Draft order is randomized; the draft snakes through `picksPerPlayer` rounds.
3. Each player drafts from the 9 batting-order slots (Batter 1–9). Some slots may go undrafted if there aren't enough picks.
4. During the game, the host taps the result for the current batter (Strike Out, Single, Home Run, …). The batter advances 1→2→…→9→1.
5. Whoever drafted the batter gets the points for that at-bat. Undrafted batters score for no one.
6. Ends when the host taps **End Game**.

---

## Adding a new game later

1. Create `src/games/YourGame.jsx` modeled on `Moundball.jsx` or `MiniFantasy.jsx`.
2. Add empty-state and reducer-style mutations to both `src/store/LocalStore.js` and `src/store/RemoteStore.js` (and any shared logic in `src/store/gameLogic.js`).
3. Add it to the game-pick screens (`LocalGameSelect.jsx`, `Lobby.jsx`).
4. Route it from `LocalPlay.jsx` and `RemoteGame.jsx`.

That's it — the rest of the app (players, scoring frame, lobby/invite, ending) is shared.
