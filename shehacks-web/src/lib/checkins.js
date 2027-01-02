/**
 * Records who has been scanned in.
 *
 * Uses Upstash Redis when configured (atomic "first scan wins" via SET NX),
 * and degrades to a warning if it isn't — the pass still verifies, but
 * duplicate scans won't be detected.
 *
 * Set up in Vercel: Storage -> Upstash Redis. It injects
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN automatically.
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN_ = process.env.UPSTASH_REDIS_REST_TOKEN;

export const storeConfigured = Boolean(URL_ && TOKEN_);

async function redis(command) {
  const res = await fetch(URL_, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN_}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis error ${res.status}`);
  return (await res.json()).result;
}

/**
 * @returns {Promise<{first: boolean, at: string|null, tracked: boolean}>}
 *   first   — true if this is the first time the ticket has been scanned
 *   at      — ISO timestamp of the original scan, when it's a repeat
 *   tracked — false when no store is configured
 */
export async function recordCheckIn(participantId) {
  const now = new Date().toISOString();

  if (!storeConfigured) {
    return { first: true, at: null, tracked: false };
  }

  const key = `checkin:${participantId}`;

  // SET key value NX -> "OK" on first write, null if it already exists.
  const wrote = await redis(["SET", key, now, "NX"]);

  if (wrote === "OK") {
    return { first: true, at: now, tracked: true };
  }

  const existing = await redis(["GET", key]);
  return { first: false, at: existing, tracked: true };
}

/** Everyone scanned in so far — for a live count at the desk. */
export async function checkInCount() {
  if (!storeConfigured) return null;
  const keys = await redis(["KEYS", "checkin:*"]);
  return Array.isArray(keys) ? keys.length : 0;
}
