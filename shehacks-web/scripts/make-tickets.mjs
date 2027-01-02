#!/usr/bin/env node
/**
 * Turn the accepted-participants list into one ticket link per person.
 *
 *   node scripts/make-tickets.mjs accepted.csv > tickets.csv
 *
 * Input CSV needs a header row containing "email", and ideally "name".
 * Column order doesn't matter; extra columns are ignored.
 *
 * Output CSV: name,email,ticket_id,ticket_url
 * Mail-merge ticket_url to each person — that page shows their QR and an
 * Add to Apple Wallet button.
 */
import fs from "node:fs";
import crypto from "node:crypto";

// Load .env.local so TICKET_SECRET and the base URL are available.
try {
  for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
    const i = line.indexOf("=");
    if (i > 0 && !line.startsWith("#")) {
      const k = line.slice(0, i).trim();
      // Don't clobber anything already set on the command line.
      if (process.env[k] === undefined) process.env[k] = line.slice(i + 1).trim();
    }
  }
} catch {
  console.error("Run this from the shehacks-web folder (needs .env.local)");
  process.exit(1);
}

const { createTicketToken } = await import("../src/lib/tickets.js");

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/make-tickets.mjs <accepted.csv>");
  process.exit(1);
}

const BASE = process.env.NEXT_PUBLIC_BASE_URL || "";
if (BASE.includes("localhost")) {
  console.error("");
  console.error("  STOP: NEXT_PUBLIC_BASE_URL is still localhost.");
  console.error("  Tickets generated now would be useless at the door.");
  console.error("  Set it to the live domain first.");
  console.error("");
  process.exit(1);
}

// Minimal CSV parsing that copes with quoted fields containing commas.
function splitRow(row) {
  const out = [];
  let cur = "", inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (c === '"') {
      if (inQuotes && row[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (c === "," && !inQuotes) {
      out.push(cur); cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const rows = fs.readFileSync(file, "utf8").trim().split(/\r?\n/);
const header = splitRow(rows.shift()).map((h) => h.toLowerCase());
const emailIdx = header.findIndex((h) => h.includes("email"));
const nameIdx = header.findIndex((h) => h.includes("name"));
const typeIdx = header.findIndex((h) => h.includes("type") || h.includes("role"));

if (emailIdx === -1) {
  console.error(`No "email" column found. Header was: ${header.join(", ")}`);
  process.exit(1);
}

const seen = new Set();
let issued = 0, skipped = 0;

console.log("name,email,type,ticket_id,ticket_url");

for (const row of rows) {
  if (!row.trim()) continue;
  const cells = splitRow(row);
  const email = (cells[emailIdx] || "").toLowerCase();
  const name = nameIdx === -1 ? "" : cells[nameIdx] || "";

  if (!email.includes("@")) { skipped++; continue; }
  if (seen.has(email)) { skipped++; continue; }   // one ticket per person
  seen.add(email);

  const id = crypto.randomBytes(6).toString("hex");
  const type = typeIdx === -1 ? "Hacker" : (cells[typeIdx] || "Hacker");
  const token = createTicketToken({
    id, name: name || email.split("@")[0], email, type,
  });

  console.log(`"${name}",${email},${type},${id},${BASE}/ticket/${token}`);
  issued++;
}

console.error(`\n  ${issued} tickets issued${skipped ? `, ${skipped} rows skipped (no email or duplicate)` : ""}\n`);
