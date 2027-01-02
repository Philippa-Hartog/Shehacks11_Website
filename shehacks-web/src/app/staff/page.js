import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkInCount, storeConfigured } from "@/lib/checkins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function signIn(formData) {
  "use server";
  const entered = String(formData.get("passcode") || "");
  if (entered && entered === process.env.STAFF_PASSCODE) {
    (await cookies()).set("shehacks_staff", entered, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 4, // the length of the event
      path: "/",
    });
    redirect("/staff");
  }
  redirect("/staff?bad=1");
}

export default async function StaffPage({ searchParams }) {
  const jar = await cookies();
  const isStaff = jar.get("shehacks_staff")?.value === process.env.STAFF_PASSCODE;
  const count = isStaff && storeConfigured ? await checkInCount() : null;
  const params = await searchParams;
  const failed = params?.bad === "1";

  return (
    <main
      style={{
        minHeight: "100dvh",
        background: "#14122e",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "system-ui, sans-serif",
        padding: 32,
      }}
    >
      <div style={{ maxWidth: 380, width: "100%", textAlign: "center" }}>
        <h1 style={{ fontSize: 28, marginBottom: 8 }}>SheHacks 11 — check-in</h1>

        {isStaff ? (
          <>
            <p style={{ color: "#9ae6b4", fontSize: 18 }}>
              ✓ This device can check people in.
            </p>
            {count !== null && (
              <>
                <p style={{ fontSize: 48, fontWeight: 700, margin: "24px 0 4px" }}>
                  {count}
                </p>
                <p style={{ opacity: 0.7 }}>checked in so far</p>
              </>
            )}
            {count === null && (
              <p style={{ opacity: 0.6, fontSize: 14, marginTop: 20 }}>
                No check-in store configured — scans will work, but repeat scans
                won&apos;t be flagged.
              </p>
            )}
            <p style={{ opacity: 0.6, fontSize: 14, marginTop: 32 }}>
              Point your camera at a participant&apos;s QR code. It opens a
              full-screen green or amber result.
            </p>
          </>
        ) : (
          <form action={signIn}>
            <p style={{ opacity: 0.75, fontSize: 15, marginBottom: 20 }}>
              Enter the volunteer passcode to enable scanning on this device.
            </p>

            {failed && (
              <p style={{ color: "#ff9b9b", fontSize: 14, marginBottom: 12 }}>
                That passcode didn&apos;t match. Try again.
              </p>
            )}

            <input
              name="passcode"
              type="password"
              autoComplete="off"
              autoFocus
              placeholder="Passcode"
              style={{
                width: "100%",
                padding: "12px 14px",
                fontSize: 16,
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.25)",
                background: "#ffffff",
                color: "#14122e",
                marginBottom: 12,
                boxSizing: "border-box",
                display: "block",
              }}
            />

            <button
              type="submit"
              style={{
                width: "100%",
                padding: "12px 14px",
                fontSize: 16,
                borderRadius: 8,
                border: "none",
                background: "#7a5cf0",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Enable scanning
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
