# SheHacks 11 — Apple Wallet entry tickets

Signed `.pkpass` tickets, scanned at the door to sign people in.

```
accepted.csv ──> make-tickets.mjs ──> pass_url per person
                                           │
                        participant opens on iPhone
                                           │
                                   /api/pass/<token>
                                           │
                                  signed .pkpass ──> Wallet
                                           │
                            volunteer scans QR at the door
                                           │
                                     /t/<token>
                                           │
                            green "Checked in" / amber "Already checked in"
```

---

## 1. Install

Copy into `shehacks-web/`:

| From this bundle | Goes to |
|---|---|
| `pass-template/` | `shehacks-web/pass-template/` |
| `src/lib/*.js` | `shehacks-web/src/lib/` |
| `src/app/api/pass/[token]/route.js` | same path under `src/app/` |
| `src/app/t/[token]/page.js` | same path |
| `src/app/staff/page.js` | same path |
| `scripts/make-tickets.mjs` | `shehacks-web/scripts/` |

```bash
cd shehacks-web
npm install passkit-generator
```

Merge `next.config.additions.mjs` into your existing `next.config.mjs`.
**Don't skip this** — without it the build strips `pass-template/` out of the
serverless bundle, and pass generation fails only in production.

Check `jsconfig.json` maps `@/*` to `./src/*`. It already does in this repo.

---

## 2. Apple Developer — create the Pass Type ID

1. developer.apple.com → **Certificates, Identifiers & Profiles**
2. **Identifiers** → `+` → **Pass Type IDs** → Continue
3. Description `SheHacks 11 Ticket`, Identifier `pass.ca.shehacks.ticket`
4. Register

Then the certificate for it:

5. **Certificates** → `+` → **Pass Type ID Certificate**
6. Pick the Pass Type ID you just made
7. It asks for a CSR. On your Mac: **Keychain Access** → menu
   **Certificate Assistant** → *Request a Certificate From a Certificate
   Authority*. Enter your email, leave CA Email blank, choose **Saved to
   disk**. That gives you a `.certSigningRequest` file.
8. Upload it, download the resulting `.cer`

Your **Team ID** is on the Membership page — a 10-character string.

---

## 3. Convert the certificate to PEM

Double-click the `.cer` to add it to Keychain. In Keychain Access find
*Pass Type ID: pass.ca.shehacks.ticket*, expand it so the private key shows,
select **both rows**, right-click → **Export 2 items** → save as
`shehacks.p12`. Set a password and remember it.

You also need Apple's intermediate certificate — download **Worldwide
Developer Relations G4** from
<https://www.apple.com/certificateauthority/> (file: `AppleWWDRCAG4.cer`).

Then, in Terminal:

```bash
# split the .p12 into certificate + private key
openssl pkcs12 -in shehacks.p12 -clcerts -nokeys -out pass-cert.pem -legacy
openssl pkcs12 -in shehacks.p12 -nocerts -out pass-key.pem -legacy

# Apple's intermediate, DER -> PEM
openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem

# base64 so they can live in environment variables
base64 -i pass-cert.pem | pbcopy   # paste into PASS_CERT_PEM
base64 -i pass-key.pem   | pbcopy  # paste into PASS_KEY_PEM
base64 -i wwdr.pem       | pbcopy  # paste into APPLE_WWDR_PEM
```

`openssl pkcs12 -nocerts` asks for the import password (what you set in
Keychain) and then a PEM passphrase — whatever you choose there goes in
`PASS_KEY_PASSPHRASE`.

> **The `.p12` and `.pem` files are signing keys. Never commit them.**
> Add `*.p12`, `*.pem`, `*.cer` to `.gitignore` before you put them anywhere
> near the repo. Anyone holding them can issue tickets that look genuine.

---

## 4. Environment variables

Copy `.env.example` to `.env.local` for local work, and add the same keys in
Vercel under **Settings → Environment Variables**.

```bash
openssl rand -hex 32    # -> TICKET_SECRET
```

`STAFF_PASSCODE` is whatever you'll tell volunteers on the day.

For duplicate detection, add **Storage → Upstash Redis** in Vercel. It
injects `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for you.
Without it everything still works, but a ticket can be scanned twice.

---

## 5. Issue tickets

```bash
# accepted.csv:  name,email
node scripts/make-tickets.mjs accepted.csv > tickets.csv
```

Each row gets a `pass_url`. Email it to that participant — opening it on an
iPhone drops the pass straight into Wallet. Mail-merge from the CSV, or
import it into whatever you use for participant email.

---

## 6. On the day

1. Each volunteer opens `shehacks.ca/staff` once and enters the passcode.
   That sets a cookie good for four days.
2. They point their phone camera at a participant's QR. It opens a
   full-screen result — **green** checked in, **amber** already checked in,
   **red** invalid.
3. `/staff` shows a running count.

No app to install, and it works on Android volunteer phones too.

---

## Swapping in the real design

Everything in `pass-template/` is a placeholder. Replace at these exact sizes
(each needs `@2x` and `@3x`; the `@1x` is the base size below):

| File | Size (@1x) | Where it shows |
|---|---|---|
| `icon.png` | 38 × 38 | Notifications, Mail, pass list |
| `primaryLogo.png` | 30 tall, 30–126 wide | Top left (iOS 18+) |
| `logo.png` | 50 tall, 50–160 wide | Top left (pre-iOS 18) |
| `secondaryLogo.png` | 12 tall, up to 135 wide | Bottom right (iOS 18+) |
| `background.png` | 180 × 220 | Full-card art (iOS 18+) |
| `thumbnail.png` | 90 tall, 60–90 wide | Beside fields (pre-iOS 26) |

Your blueprint design becomes `background.png`. Export it **without** the
wordmark, the NAME/EMAIL text or the QR — Wallet draws all three on top.

Colours live in `src/lib/pass.js`: `backgroundColor`, `foregroundColor`,
`labelColor`. Three colourways means three template folders and a pick in
`buildTicketPass`.

---

## Testing without an iPhone

```bash
npm run dev
node -e "
  process.env.TICKET_SECRET='<your secret>';
  import('./src/lib/tickets.js').then(m =>
    console.log(m.createTicketToken({id:'test01',name:'Test User',email:'t@x.com'})))
"
```

Open `http://localhost:3000/api/pass/<token>` — it downloads a `.pkpass`.
On macOS, double-clicking opens it in the Wallet simulator.
`/t/<token>` shows the check-in screen.

---

## Known gaps

- **Android participants can't use this.** They need the same QR somewhere
  else — a web page showing their code works, and `/t/<token>` already
  verifies it. Google Wallet is a separate API if you want parity.
- **Passes don't update after issue.** Changing a name means reissuing.
  Live updates need a web service endpoint and APNs — out of scope here.
- A ticket link is a bearer token: anyone holding it can add the pass. Fine
  for a hackathon; don't post them publicly.
