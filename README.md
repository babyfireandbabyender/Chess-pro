# Cheater's Chess on GitHub Pages

Everything runs from static files, so GitHub Pages can host it.

| File | What it is |
|---|---|
| `index.html` | The whole game |
| `stockfish-18-asm.js` | Stockfish 18 engine (about 10 MB), loaded only when you open a game review. Keep it next to `index.html`. |
| `config.js` | Your two Firebase settings |
| `firestore.rules` | Security rules to paste into Firestore |
| `THIRD-PARTY.md` | Stockfish licence and credits (GPL-3.0) |
| `.nojekyll` | Tells GitHub Pages not to process the files |

## Works with no setup

Bots (30, plus the Cheat Bot), pass and play, clocks, castling, en passant, premoves vs bots, game review with Stockfish 18, pasted-game review. Accounts also work, but only in the browser that created them.

## Needs Firebase Firestore (free plan)

Worldwide accounts, unique names, online rooms, fog of war and online premoves need a small online database, because GitHub Pages cannot store anything.

### Step 1: put the site on GitHub Pages

1. Create a new public repository on GitHub.
2. Upload every file from this folder (**Add file > Upload files**; include `.nojekyll`).
3. **Settings > Pages > Build and deployment**: Source **Deploy from a branch**, branch `main`, folder `/ (root)`, Save.
4. After about a minute the game is at `https://YOUR-NAME.github.io/YOUR-REPO/`.

### Step 2: create the Firebase project

1. https://console.firebase.google.com > **Add project** (turn Analytics off).
2. **Build > Authentication > Get started > Sign-in method**: enable **Anonymous**. (Gives each browser a private ID. Players never see it.)
3. **Build > Firestore Database > Create database**: pick a location, choose **Production mode**.
4. Open the **Rules** tab, delete what is there, paste the whole of `firestore.rules`, click **Publish**.
5. **Project settings (gear) > General**: copy the **Project ID**. Under **Your apps** click the `</>` web icon, register an app, and copy the `apiKey`.

6. **Authorized domains (usually not needed, but harmless):** **Authentication > Settings > Authorized domains > Add domain**, and enter `YOUR-NAME.github.io` (only the domain: no `https://`, no path). Firebase requires this for sign-in methods that open a popup or redirect, such as Google sign-in. This game only uses anonymous sign-in, which doesn't use either, so it normally works without it. Add it if the browser console shows `auth/unauthorized-domain` or "not authorized for OAuth operations".

### Step 3: tell the game about it

Edit `config.js` on GitHub (pencil icon), fill in the two values, and commit:

```js
window.CHESS_CONFIG = {
  firebase: {
    apiKey: "AIza...",
    projectId: "my-chess-1234"
  }
};
```

Wait a minute for Pages to redeploy, then hard-refresh. The first time you use accounts or online play the page downloads the Firebase browser SDK from Google (about 300 KB).

Optional: in Google Cloud console, **APIs & Services > Credentials**, restrict the API key to the HTTP referrer `https://YOUR-NAME.github.io/*`. A Firebase web key is not a secret; the rules protect the data.

## Checking that it works

1. **Mode > Online**. The Account box should not say "Local account". Create an account.
2. Create a room (try **Fog of war**). In a private window create a second account and join from the room list.
3. Play a few moves. While it is the other player's turn, tap a piece and a square to queue a premove.

## How it works

* **Accounts:** one account per name worldwide. Only a salted PBKDF2 hash (100,000 rounds) of the password is stored, and it is checked in the browser. Use a strong password. No password reset. Only the device that created an account can delete it.
* **Rooms:** each open tab keeps one small record in `rooms/<room>/peers` (name, seat, move list). Other tabs get changes live through Firestore listeners. Records of tabs that stop updating for 20 seconds are ignored.
* **Fog of war:** chosen by the room creator. Each player only sees their own pieces and the squares those pieces can move to. No check; capture the king to win. Everything is revealed at the end.
* **Premoves online:** while it is your opponent's turn, tap a piece and a square, as many times as you like. They play in order after each opponent move; the queue clears if one becomes illegal.

## Free plan limits (Firestore Spark)

About 50,000 reads and 20,000 writes per day. A two-player game uses roughly 1,500 reads and 700 writes per hour, so a small group of friends is fine. If you hit the limit the game keeps working, but accounts and rooms pause until the next day.

## Troubleshooting

* **"Room error: not_granted"**: the rules weren't published, or Anonymous sign-in is off. Redo step 2.2 and 2.4.
* **Account box says "Local account"**: `config.js` is empty or wrong, or Anonymous sign-in is off. Open the browser console (F12): `auth/unauthorized-domain` means add your domain in step 2.6; `auth/api-key-not-valid` means the `apiKey` in `config.js` is wrong; `auth/operation-not-allowed` means Anonymous sign-in isn't enabled.
* Leftover room records of crashed browsers are tiny. You can delete the `rooms` and `lobby` collections in the Firestore console any time.
* The code lock on a room is a soft lock, not real security.
* Fog of war games can't be rated by the review (no check, so engines can't judge them). You can still replay them.
