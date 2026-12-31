// Build one pass locally and verify the bundle. node scripts/test-pass.mjs
import fs from "node:fs";
for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0 && !line.startsWith("#")) process.env[line.slice(0,i).trim()] = line.slice(i+1).trim();
}
const { createTicketToken } = await import("../src/lib/tickets.js");
const { buildTicketPass } = await import("../src/lib/pass.js");

const p = { id: "test01", name: "Winnie Zhang", email: "winnie@uwo.ca" };
const buf = await buildTicketPass(p, createTicketToken(p));
fs.writeFileSync("test.pkpass", buf);
console.log("SIGNED OK —", buf.length, "bytes -> test.pkpass");
