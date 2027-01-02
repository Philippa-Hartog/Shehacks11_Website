import QRCode from "qrcode";
import { verifyTicketToken } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * What participants receive by email. Shows their QR code so any phone works,
 * plus an Add to Apple Wallet button for iPhones.
 */
export default async function TicketPage({ params }) {
  const { token } = await params;
  const result = verifyTicketToken(token);

  if (!result.ok) {
    return (
      <Shell>
        <h1 style={{ fontSize: 26, margin: "0 0 10px" }}>Ticket not found</h1>
        <p style={{ opacity: 0.75, fontSize: 15 }}>
          This link isn&apos;t valid. Check you opened the most recent email, or
          contact us at shehacks@uwo.ca.
        </p>
      </Shell>
    );
  }

  const { participant } = result;
  const base = process.env.NEXT_PUBLIC_BASE_URL || "";
  const scanUrl = `${base}/t/${token}`;

  // Same URL the Wallet pass encodes, so either scans identically.
  const qr = await QRCode.toString(scanUrl, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#14122e", light: "#ffffff" },
  });

  return (
    <Shell>
      <p style={{ textTransform: "uppercase", letterSpacing: "0.12em",
        fontSize: 12, opacity: 0.6, margin: "0 0 6px" }}>
        SheHacks 11 · Jan 8–10, 2027
      </p>
      <h1 style={{ fontSize: 28, margin: "0 0 4px" }}>{participant.name}</h1>
      <p style={{ opacity: 0.7, fontSize: 14, margin: "0 0 24px" }}>
        {participant.email}
      </p>

      <div
        style={{ background: "#fff", padding: 16, borderRadius: 16, width: 240,
          height: 240, margin: "0 auto 24px" }}
        dangerouslySetInnerHTML={{ __html: qr }}
      />

      <a
        href={`${base}/api/pass/${token}`}
        style={{ display: "block", background: "#fff", color: "#14122e",
          padding: "14px 18px", borderRadius: 10, textDecoration: "none",
          fontWeight: 600, fontSize: 16, marginBottom: 14 }}
      >
         Add to Apple Wallet
      </a>

      <p style={{ opacity: 0.6, fontSize: 13, lineHeight: 1.6, margin: 0 }}>
        On iPhone, tap the button to keep this in Wallet. On Android, screenshot
        the QR or bookmark this page. Show it at the registration desk.
      </p>

      <p style={{ opacity: 0.4, fontSize: 11, marginTop: 20 }}>
        Ticket {participant.id}
      </p>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <main style={{ minHeight: "100dvh",
      background: "radial-gradient(ellipse 58% 57% at 50% 43%, #C2A0FA 0%, #9772D5 50%, #7F52CA 75%, #6E41B7 100%)",
      color: "#fff",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "system-ui, sans-serif", padding: 28 }}>
      <div style={{ maxWidth: 340, width: "100%", textAlign: "center" }}>
        {children}
      </div>
    </main>
  );
}
