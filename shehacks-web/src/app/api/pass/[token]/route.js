import { verifyTicketToken } from "@/lib/tickets";
import { buildTicketPass } from "@/lib/pass";

// Signing needs Node crypto — Edge runtime can't do this.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { token } = await params;

  const result = verifyTicketToken(token);
  if (!result.ok) {
    return new Response("Invalid ticket", { status: 404 });
  }

  try {
    const buffer = await buildTicketPass(result.participant, token);

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": `attachment; filename="shehacks11-${result.participant.id}.pkpass"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Pass generation failed:", err);
    return new Response("Could not generate pass", { status: 500 });
  }
}
