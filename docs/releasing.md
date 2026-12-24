# Releasing a YumTum update (live app)

The app (code) and the ledger (data) are separate. An update replaces the code. It never touches your entries, unless a change says it migrates data, and then it's backed up and verified first.

## Each release, in order
1. **Read the notes:** `node scripts/feedback.mjs` lists what you both reported.
2. **Change locally:** the code on the Mac, with tests written first, then the full gate (Chrome, and Safari on iOS).
3. **Back up the live data:** `node scripts/backup-firebase.mjs <version>` saves it to `backups/<date>-firebase-<version>/`.
4. **Build:** `node build.mjs`. It refuses to build if a core test fails, or if a test hook would ship.
5. **Rules, if they changed:** run the rules checks (91 in Dec 2026) on the emulator, then deploy.
6. **Deploy:** `npx firebase deploy --only hosting` (plus `,firestore:rules` when the rules changed). It's live for everyone within about a minute.
7. **Check the live site:** open it signed in, check a save lands, and check the trace (`diag/weekmove`) has no new errors.
8. **Finish:** commit, mark the notes done (`node scripts/feedback.mjs done <id> "<reply>"`), update the docs and memory.

## What you'll notice on your phones
- **Updates arrive on the next open.** The page is served with `no-cache`, so the next time YumTum opens (or you pull down to reload) it's the new version. Nothing to reinstall, and the home-screen icon stays.
- **An open app keeps the old version** until it reloads. That's harmless: both versions read and write the same data.
- **You stay signed in.** Updates don't sign you out.

## If an update goes wrong
- **The code:** Firebase keeps every earlier release. Roll back in the console (Hosting → Release history → the previous one → Rollback), or tell me and I'll run it. It takes a minute and doesn't touch the data.
- **The data:** the app's own Backup and restore (Settings) goes back to the end of the previous day, and the Mac backups go back further (`scripts/migrate-firebase.mjs <folder> --write --force`, only on purpose: it also removes months added since that backup, so take a fresh backup and do a dry run with `--force` first).
- **The rules:** an earlier `firestore.rules` from git, built (`node build.mjs` writes `firestore.deploy.rules` from `members.json`) and deployed again.

## Other things worth knowing
- **Costs:** the free plan. Usage is far under the limits; the Firebase console shows it under Usage and billing.
- **Who can get in:** only the two Google accounts in `members.json` (built into `firestore.deploy.rules`). Adding a person means a rule change plus a `config/people` entry, done by me.
- **Keys:** the admin key (`~/.yumtum/admin-key.json`) can do anything to the data. Keep it on the Mac only; if it ever leaks, delete it in Project settings → Service accounts and make a new one.
- **Google sign-in settings:** the allowed address list (Google Cloud → Credentials → Web client) must include any new domain, as `yumtum-ledger.web.app` needed.
