// Generate a test ticket and copy the check-in link to the clipboard.
//
//   node scripts/dev-token.mjs                      -> default test person
//   node scripts/dev-token.mjs "Name" email@x.com   -> named person
//   node scripts/dev-token.mjs "Name" email@x.com pass  -> copy the Wallet link instead
import fs from "node:fs";
import crypto from "node:crypto";
import { execSync } from "node:child_process";

for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0 && !line.startsWith("#")) {
    process.env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
}

const { createTicketToken } = await import("../src/lib/tickets.js");

const name = process.argv[2] || "Test Participant";
const email = process.argv[3] || "test@uwo.ca";
const which = (process.argv[4] || "checkin").toLowerCase();

const id = crypto.randomBytes(6).toString("hex");
const token = createTicketToken({ id, name, email });
const base = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

const walletUrl = `${base}/api/pass/${token}`;
const checkinUrl = `${base}/t/${token}`;
const chosen = which === "pass" ? walletUrl : checkinUrl;

try {
  execSync("pbcopy", { input: chosen });
  var copied = true;
} catch {
  copied = false;
}

console.log(`
  Participant   ${name}
  Ticket ID     ${id}

  Add to Wallet
${walletUrl}

  Check-in page
${checkinUrl}

  ${copied ? `✓ Copied the ${which === "pass" ? "Wallet" : "check-in"} link to your clipboard — just paste it in the browser.` : "(clipboard copy unavailable)"}
`);
