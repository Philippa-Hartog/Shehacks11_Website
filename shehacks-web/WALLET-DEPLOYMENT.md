# Wallet tickets — deployment handoff

Everything here is for whoever administers the Vercel project. The code is
merged and working locally; it needs environment variables to run in
production.

**Nothing works until these are set.** Tickets cannot be generated before
the live domain is confirmed, because each QR code permanently encodes the
URL it was created with.

---

## 1. Environment variables

Vercel → Project → **Settings → Environment Variables**. Set all of these for
**Production** (and Preview, if you want PR deploys to work).

| Variable | Where it comes from |
|---|---|
| `PASS_TYPE_IDENTIFIER` | `pass.ca.shehacks.ticket` |
| `APPLE_TEAM_ID` | `JXQBY4WKVK` |
| `PASS_CERT_PEM` | base64 of the Apple pass certificate — ask Winnie |
| `PASS_KEY_PEM` | base64 of the signing private key — ask Winnie |
| `APPLE_WWDR_PEM` | base64 of Apple's WWDR G4 intermediate — ask Winnie |
| `PASS_KEY_PASSPHRASE` | leave **empty** |
| `TICKET_SECRET` | 64-char hex — ask Winnie (must match what tickets were generated with) |
| `STAFF_PASSCODE` | pick one; volunteers type it once at `/staff` |
| `NEXT_PUBLIC_BASE_URL` | `https://www.shehacks.ca` — **no trailing slash** |

### About the three PEM values

They are signing credentials issued under the **Philippa Hartog** Apple
Developer team. Anyone holding `PASS_KEY_PEM` can issue passes that look
genuine. Transfer them through a password manager, not Slack or email, and
don't commit them to the repo.

### About `TICKET_SECRET`

This signs the ticket tokens. It must be **identical** between whoever
generates the ticket list and production — otherwise every QR fails at the
door with "Invalid ticket". Set it once and don't change it after tickets
have gone out.

---

## 2. Check-in storage

Vercel → **Storage** → add **Upstash Redis**. It injects
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` automatically.

Without it the system still works, but a ticket can be scanned repeatedly
without being flagged, and `/staff` shows no running count.

---

## 3. Domain — confirmed

`https://www.shehacks.ca`

This is baked into every QR code at generation time and cannot be changed
afterwards without reissuing every ticket.

**One thing to check:** if the site canonicalises to the apex
(`shehacks.ca` without `www`), a scan still works — the redirect carries the
path through — but it's cleaner if `NEXT_PUBLIC_BASE_URL` matches whichever
form Vercel actually serves. Confirm before tickets go out.

---

## 4. Verify after deploying

1. Open `https://<domain>/staff` — the passcode form should appear
2. Enter `STAFF_PASSCODE` — it should say "This device can check people in"
3. Ask Winnie for one test ticket URL
4. Open it — name and QR code should render
5. On an iPhone, tap **Add to Apple Wallet** — the pass should install
6. Scan that QR with a phone camera — full-screen green "Checked in"
7. Scan it again — amber "Already checked in" (only if Upstash is connected)

If step 5 fails, the certificate variables are wrong. If step 6 says "Invalid
ticket", `TICKET_SECRET` doesn't match the one used to generate it.

---

## What the routes do

| Route | Who uses it |
|---|---|
| `/ticket/<token>` | Participants — QR code plus Add to Wallet button. This is what gets emailed. |
| `/api/pass/<token>` | Returns the signed `.pkpass`. The button above points here. |
| `/t/<token>` | What the QR encodes. Volunteers land here when they scan. |
| `/staff` | Volunteers enable scanning on their device once. |

---

## Notes

- Apple Wallet is iPhone only. The `/ticket/` page shows a plain QR so Android
  participants work the same way. A separate Google Wallet build is in
  progress; it must encode the **same** `/t/<token>` URL or check-ins will be
  split across two systems.
- The ticket link is a bearer token — whoever holds it can check in. Fine for
  a hackathon; check ID at the door if it matters.
- The signing certificate expires **29 January 2028**. Next year's team will
  need to reissue it.
