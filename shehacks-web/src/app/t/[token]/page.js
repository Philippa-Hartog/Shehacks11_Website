import { cookies } from "next/headers";
import { verifyTicketToken } from "@/lib/tickets";
import { recordCheckIn } from "@/lib/checkins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The QR code points here. Anyone can open it and see whether the ticket is
 * genuine, but it only COUNTS as a check-in when opened on a device that has
 * the staff cookie (set at /staff). That stops participants checking
 * themselves in from home.
 */
export default async function TicketPage({ params }) {
  const { token } = await params;
  const result = verifyTicketToken(token);

  if (!result.ok) {
    return <Screen tone="bad" title="Invalid ticket" detail="This QR code isn't a valid SheHacks 11 pass." />;
  }

  const { participant } = result;
  const jar = await cookies();
  const isStaff = jar.get("shehacks_staff")?.value === process.env.STAFF_PASSCODE;

  if (!isStaff) {
    return (
      <Screen
        tone="info"
        title="Valid ticket"
        name={participant.name}
        detail="A volunteer needs to scan this at the registration desk to sign you in."
      />
    );
  }

  const { first, at, tracked } = await recordCheckIn(participant.id);

  if (!first) {
    return (
      <Screen
        tone="warn"
        title="Already checked in"
        name={participant.name}
        detail={at ? `First scanned ${new Date(at).toLocaleString()}` : "This ticket has been used."}
      />
    );
  }

  return (
    <Screen
      tone="good"
      title="Checked in"
      name={participant.name}
      detail={
        tracked
          ? participant.email
          : "⚠ No check-in store configured — duplicates are not being tracked."
      }
    />
  );
}

const TONES = {
  good: { bg: "#0f7b3f", label: "✓" },
  warn: { bg: "#9a6700", label: "!" },
  bad:  { bg: "#8b1f1f", label: "✕" },
  info: { bg: "#2e2678", label: "i" },
};

function Screen({ tone, title, name, detail }) {
  const t = TONES[tone];
  return (
    <main
      style={{
        minHeight: "100dvh",
        background: t.bg,
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "32px",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 96, lineHeight: 1, marginBottom: 24 }}>{t.label}</div>
      <h1 style={{ fontSize: 40, margin: "0 0 12px", fontWeight: 700 }}>{title}</h1>
      {name && <p style={{ fontSize: 28, margin: "0 0 8px" }}>{name}</p>}
      {detail && <p style={{ fontSize: 16, opacity: 0.85, margin: 0, maxWidth: 420 }}>{detail}</p>}
    </main>
  );
}
