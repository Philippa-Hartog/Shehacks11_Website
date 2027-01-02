import fs from "node:fs";
import path from "node:path";
import { PKPass } from "passkit-generator";

const TEMPLATE_DIR = path.join(process.cwd(), "pass-template");

// Every file that goes inside the .pkpass bundle.
const ASSET_FILES = [
  "icon.png", "icon@2x.png", "icon@3x.png",
  "logo.png", "logo@2x.png", "logo@3x.png",
  "primaryLogo.png", "primaryLogo@2x.png", "primaryLogo@3x.png",
  "secondaryLogo.png", "secondaryLogo@2x.png", "secondaryLogo@3x.png",
  "background.png", "background@2x.png", "background@3x.png",
];

function pem(envVar) {
  const raw = process.env[envVar];
  if (!raw) throw new Error(`Missing env var ${envVar}`);
  // Accept either raw PEM or base64-encoded PEM (easier to paste into Vercel).
  return raw.includes("-----BEGIN")
    ? Buffer.from(raw)
    : Buffer.from(raw, "base64");
}

function loadTemplate() {
  const buffers = {};
  for (const name of ASSET_FILES) {
    const file = path.join(TEMPLATE_DIR, name);
    if (fs.existsSync(file)) buffers[name] = fs.readFileSync(file);
  }
  if (!buffers["icon.png"]) {
    throw new Error(`No icon.png found in ${TEMPLATE_DIR}`);
  }
  return buffers;
}

/**
 * Build a signed .pkpass for one participant.
 * @param {{id: string, name: string, email: string}} participant
 * @param {string} token  the signed ticket token (goes in the QR)
 * @returns {Promise<Buffer>}
 */
export async function buildTicketPass(participant, token) {
  const passTypeIdentifier = process.env.PASS_TYPE_IDENTIFIER;
  const teamIdentifier = process.env.APPLE_TEAM_ID;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://shehacks.ca";

  if (!passTypeIdentifier || !teamIdentifier) {
    throw new Error("PASS_TYPE_IDENTIFIER and APPLE_TEAM_ID must be set");
  }

  const pass = new PKPass(
    loadTemplate(),
    {
      wwdr: pem("APPLE_WWDR_PEM"),
      signerCert: pem("PASS_CERT_PEM"),
      signerKey: pem("PASS_KEY_PEM"),
      signerKeyPassphrase: process.env.PASS_KEY_PASSPHRASE || undefined,
    },
    {
      passTypeIdentifier,
      teamIdentifier,
      organizationName: "SheHacks+",
      description: "SheHacks 11 Entry Ticket",
      serialNumber: participant.id,
      backgroundColor: "rgb(110, 65, 183)",
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(226, 214, 252)",
      semantics: {
        eventName: "SheHacks 11",
        eventType: "PKEventTypeGeneric",
        eventStartDate: "2027-01-08T09:00:00-05:00",
        eventEndDate: "2027-01-10T17:00:00-05:00",
        venueName: "Western University",
        venueLocation: { latitude: 43.0096, longitude: -81.2737 },
      },
    }
  );

  pass.type = "eventTicket";

  // Top right, beside the logo. The logo already says SheHacks 11.
  pass.headerFields.push({
    key: "date",
    label: "DATE",
    value: "Jan 8–10, 2027",
  });

  pass.primaryFields.push({
    key: "name",
    label: "NAME",
    value: participant.name,
  });

  pass.secondaryFields.push({
    key: "email",
    label: "EMAIL",
    value: participant.email || "—",
  });

  pass.auxiliaryFields.push(
    { key: "venue", label: "VENUE", value: "Western University" },
    { key: "type", label: "TYPE", value: participant.type || "Hacker" }
  );

  pass.backFields.push(
    { key: "ticket-id", label: "Ticket ID", value: participant.id },
    {
      key: "instructions",
      label: "Check-in",
      value:
        "Show this pass at the registration desk. A volunteer will scan the QR code to sign you in.",
    },
    {
      key: "contact",
      label: "Questions?",
      value: "shehacks@uwo.ca",
    }
  );

  // Wallet draws the QR itself — never ship a barcode as an image.
  pass.setBarcodes({
    message: `${baseUrl}/t/${token}`,
    format: "PKBarcodeFormatQR",
    messageEncoding: "iso-8859-1",
  });

  return pass.getAsBuffer();
}
