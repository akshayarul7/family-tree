import { NextResponse } from "next/server";
import { getSessionUser, readDb, writeDb } from "@/lib/server/db";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    targetPersonId: string;
    label?: string;
    clear?: boolean;
    viewerId?: string;
  };

  if (!body.targetPersonId) {
    return NextResponse.json({ error: "targetPersonId is required." }, { status: 400 });
  }

  // Non-admins can ONLY edit their own personal labels
  const effectiveViewerId =
    session.role === "admin" && body.viewerId ? body.viewerId : session.personId;

  const db = await readDb();

  if (body.clear || body.label === undefined) {
    db.tree.customLabels = db.tree.customLabels.filter(
      (c) => !(c.viewerId === effectiveViewerId && c.targetPersonId === body.targetPersonId)
    );
  } else {
    const trimmed = body.label.trim();
    const idx = db.tree.customLabels.findIndex(
      (c) => c.viewerId === effectiveViewerId && c.targetPersonId === body.targetPersonId
    );
    if (idx >= 0) {
      db.tree.customLabels[idx] = { ...db.tree.customLabels[idx], label: trimmed };
    } else {
      db.tree.customLabels.push({
        id: `cl-${Date.now()}`,
        viewerId: effectiveViewerId,
        targetPersonId: body.targetPersonId,
        label: trimmed,
      });
    }
  }

  await writeDb(db);
  return NextResponse.json({ customLabels: db.tree.customLabels });
}
