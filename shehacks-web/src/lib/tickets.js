import crypto from "node:crypto";

/**
 * A ticket token carries the participant's details AND its own signature,
 * so neither pass generation nor check-in needs a database lookup.
 *
 *   token = base64url(payload) + "." + base64url(hmac)
 *
 * Only the check-in RECORD needs storage (see checkins.js).
 */

const SECRET = process.env.TICKET_SECRET;

function secret() {
  if (!SECRET || SECRET.length < 32) {
    throw new Error(
      "TICKET_SECRET is missing or too short. Generate one with: openssl rand -hex 32"
    );
  }
  return SECRET;
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64url");
}

function sign(payloadB64) {
  return b64url(
    crypto.createHmac("sha256", secret()).update(payloadB64).digest().subarray(0, 16)
  );
}

/**
 * @param {{id: string, name: string, email: string, type?: string}} participant
 * @returns {string} the token to embed in the QR code
 */
export function createTicketToken({ id, name, email, type }) {
  if (!id || !name) throw new Error("id and name are required");
  const payloadB64 = b64url(
    JSON.stringify({ i: id, n: name, e: email || "", t: type || "Hacker" })
  );
  return `${payloadB64}.${sign(payloadB64)}`;
}

/**
 * @returns {{ok: true, participant: {id,name,email,type}} | {ok: false, reason: string}}
 */
export function verifyTicketToken(token) {
  if (typeof token !== "string" || !token.includes(".")) {
    return { ok: false, reason: "malformed" };
  }
  const [payloadB64, providedSig] = token.split(".");
  const expectedSig = sign(payloadB64);

  // Constant-time compare so the signature can't be guessed byte by byte.
  const a = Buffer.from(providedSig || "");
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "bad-signature" };
  }

  try {
    const { i, n, e, t } = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString()
    );
    // `t` is absent on tokens made before ticket types existed.
    return { ok: true, participant: { id: i, name: n, email: e, type: t || "Hacker" } };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}
