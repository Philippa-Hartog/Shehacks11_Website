// Round-trip test: generate a token, verify it, and verify anything you paste.
// Usage: node scripts/check-token.mjs            -> self test
//        node scripts/check-token.mjs "<token>"  -> check one token or URL
import fs from "node:fs";

for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0 && !line.startsWith("#")) {
    process.env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
}

const { createTicketToken, verifyTicketToken } = await import("../src/lib/tickets.js");

const secret = process.env.TICKET_SECRET || "";
console.log(`\nTICKET_SECRET: ${secret.length} chars, starts ${secret.slice(0, 8)}…`);

const fresh = createTicketToken({ id: "selftest", name: "Self Test", email: "a@b.c" });
const r1 = verifyTicketToken(fresh);
console.log(`self test    : ${r1.ok ? "PASS — generation and verification agree" : "FAIL — " + r1.reason}`);

let arg = process.argv[2];
if (arg) {
  arg = arg.trim();
  const slash = arg.lastIndexOf("/");
  const token = slash >= 0 ? arg.slice(slash + 1) : arg;
  console.log(`\nyour token   : ${token.length} chars`);
  console.log(`               ${token}`);
  const r2 = verifyTicketToken(token);
  if (r2.ok) {
    console.log(`result       : VALID — ${r2.participant.name} <${r2.participant.email}>`);
  } else {
    console.log(`result       : INVALID — ${r2.reason}`);
    if (r2.reason === "bad-signature") {
      console.log(`               (token was made with a different TICKET_SECRET,`);
      console.log(`                or characters were lost when copying)`);
    }
  }
}
console.log();
