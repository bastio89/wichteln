import { budgetText, VARIANTS } from "@/lib/constants";
import { bescherungEvent, buildIcs } from "@/lib/ics";
import { currentRound, memberByToken } from "@/lib/wichtel";

/** Bescherung als Kalender-Eintrag (iPhone, Outlook, Android) – mit Erinnerung einen Tag vorher. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await memberByToken(token);
  const round = found ? await currentRound(found.group.id) : null;
  if (!found || !round?.eventAt) return new Response("Kein Termin", { status: 404 });
  const ics = buildIcs(
    bescherungEvent(found.group, {
      ...round,
      eventAt: round.eventAt,
      budget: budgetText(round.budgetMin, round.budgetMax),
      variant: VARIANTS.find((v) => v.id === round.variant)?.label ?? null,
    }),
  );
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="wichteln.ics"',
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
