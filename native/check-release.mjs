// Looks inside Android's release build: `node native/check-release.mjs`, after `./gradlew assembleRelease` in native/android. The release build throws away
// code it thinks nobody uses. Some of ours is only ever called by name: the plugins' methods, from the page, and Google's part of sign-in, by Android.
// Without it the app would open and look fine, and sign-in or saving would fail. (The debug build throws nothing away, so other tests can't tell.)
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), apk = process.argv[2] || join(here, "android/app/build/outputs/apk/release/app-release-unsigned.apk");
if (!existsSync(apk)) { console.log(`${apk} isn't there: build it first`); process.exit(1); }
const sdk = process.env.ANDROID_HOME || join(homedir(), "Library/Android/sdk"), tools = join(sdk, "build-tools", readdirSync(join(sdk, "build-tools")).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).pop());
const dir = mkdtempSync(join(tmpdir(), "yt-apk-")); execFileSync("unzip", ["-qo", apk, "classes*.dex", "-d", dir]);
const dump = readdirSync(dir).map((f) => execFileSync(join(tools, "dexdump"), [join(dir, f)], { encoding: "utf8", maxBuffer: 1e9 })).join("\n");
const ID = "io/github/zhuhy1994/yumtum", classes = new Map(); // class -> the names of its methods
for (const part of dump.split(/\nClass #\d+ +-\n/).slice(1)) { const c = /Class descriptor\s+: 'L([^;]+);'/.exec(part); if (c) classes.set(c[1], [...part.matchAll(/\n\s+name\s+: '([^']+)'/g)].map((m) => m[1])); }
const want = { [`${ID}/KeepPlugin`]: ["all", "set", "remove", "aside"], [`${ID}/SignInPlugin`]: ["google", "forget"], "androidx/credentials/playservices/CredentialProviderPlayServicesImpl": [], "com/google/android/libraries/identity/googleid/GoogleIdTokenCredential": ["createFrom", "getIdToken"] };
let bad = 0;
for (const [c, methods] of Object.entries(want)) { const has = classes.get(c), gone = has ? methods.filter((m) => !has.includes(m)) : []; const ok = has && !gone.length; if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${c.split("/").pop()}${!has ? ": thrown away or renamed" : gone.length ? ": without " + gone.join(", ") : methods.length ? " with " + methods.join(", ") : ""}`); }
console.log(bad ? `${bad} missing: see native/android/app/proguard-rules.pro` : `the release build keeps what's called by name (${classes.size} classes in all)`);
process.exit(bad ? 1 : 0);
