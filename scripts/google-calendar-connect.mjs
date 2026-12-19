/**
 * One-off: connect the booking calendar. Waits for the downloaded OAuth client
 * file, runs Google's sign-in on a localhost redirect (PKCE), and writes the
 * three values into .env.development. Secrets are never printed.
 *
 *   node scripts/google-calendar-connect.mjs
 */
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";

const ENV_FILE = ".env.development";
const PROJECT = "physioonclick-booking";
const URL_FILE = process.env.AUTH_URL_FILE;
const SCOPES = "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy";
const DEADLINE = Date.now() + 60 * 60 * 1000;

function findClient() {
  const dir = join(homedir(), "Downloads");
  const files = readdirSync(dir)
    .filter((f) => f.startsWith("client_secret") && f.endsWith(".json"))
    .map((f) => join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  for (const file of files) {
    try {
      const c = JSON.parse(readFileSync(file, "utf8")).installed;
      if (c?.project_id === PROJECT && c.client_id && c.client_secret) return c;
    } catch {
      /* half-downloaded or unrelated file */
    }
  }
  return null;
}

function writeEnv(values) {
  let text = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const pattern = new RegExp(`^${key}=.*$`, "m");
    text = pattern.test(text) ? text.replace(pattern, () => line) : `${text}\n${line}\n`;
  }
  writeFileSync(ENV_FILE, text);
  chmodSync(ENV_FILE, 0o600);
}

let client = findClient();
console.log("Waiting for the downloaded key file…");
while (!client) {
  if (Date.now() > DEADLINE) throw new Error("Timed out waiting for the key file.");
  await new Promise((r) => setTimeout(r, 3000));
  client = findClient();
}

const verifier = randomBytes(48).toString("base64url");
const state = randomBytes(16).toString("hex");

const server = createServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const redirect = `http://127.0.0.1:${server.address().port}`;

const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: client.client_id,
  redirect_uri: redirect,
  response_type: "code",
  scope: SCOPES,
  access_type: "offline",
  prompt: "consent",
  login_hint: "physioonclick@gmail.com",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  code_challenge_method: "S256",
  state,
})}`;
if (URL_FILE) writeFileSync(URL_FILE, authUrl);
console.log("Key file found. Waiting for Google approval…");

const code = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("Timed out waiting for approval.")), DEADLINE - Date.now());
  server.on("request", (req, res) => {
    const params = new URL(req.url, redirect).searchParams;
    if (params.get("state") !== state) return res.writeHead(404).end();
    clearTimeout(timer);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<h1>Calendar connected. You can close this tab.</h1>");
    params.get("code") ? resolve(params.get("code")) : reject(new Error("Approval was declined."));
  });
});
server.close();

const res = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({
    client_id: client.client_id,
    client_secret: client.client_secret,
    code,
    code_verifier: verifier,
    grant_type: "authorization_code",
    redirect_uri: redirect,
  }),
});
const token = await res.json();
if (!res.ok || !token.refresh_token) throw new Error(`Google did not return a refresh token (${res.status} ${token.error ?? ""}).`);

writeEnv({
  GOOGLE_CLIENT_ID: client.client_id,
  GOOGLE_CLIENT_SECRET: client.client_secret,
  GOOGLE_REFRESH_TOKEN: token.refresh_token,
});

// Prove it works with a harmless read.
const check = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
  method: "POST",
  headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ timeMin: new Date().toISOString(), timeMax: new Date(Date.now() + 86400000).toISOString(), items: [{ id: "primary" }] }),
});
console.log(`Saved to ${ENV_FILE}. Calendar read test: ${check.ok ? "OK" : `failed (${check.status})`}`);
