import { NextResponse } from "next/server";
import { getSessionUser, readDb, writeDb } from "@/lib/server/db";
import type { AddPersonPayload, EditSuggestion, Person } from "@/types/family";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const suggestions =
    session.role === "admin"
      ? db.suggestions
      : db.suggestions.filter((s) => s.submittedByUserId === session.id);

  return NextResponse.json({
    suggestions: [...suggestions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as
    | { type: "add_person"; payload: AddPersonPayload }
    | { type: "update_person"; targetPersonId: string; payload: Person }
    | { type: "delete_person"; targetPersonId: string };

  const db = await readDb();
  let summary = "";

  if (body.type === "add_person") {
    const anchor = body.payload.anchorPersonId
      ? db.tree.people.find((p) => p.id === body.payload.anchorPersonId)?.name
      : undefined;
    summary = anchor && body.payload.role
      ? `Add ${body.payload.role} of ${anchor}: ${body.payload.name}`
      : `Add person: ${body.payload.name}`;
  } else if (body.type === "update_person") {
    const target = db.tree.people.find((p) => p.id === body.targetPersonId);
    summary = `Update details for ${target?.name ?? body.payload.name}`;
  } else if (body.type === "delete_person") {
    const target = db.tree.people.find((p) => p.id === body.targetPersonId);
    summary = `Remove ${target?.name ?? "person"} from tree`;
  } else {
    return NextResponse.json({ error: "Invalid suggestion type." }, { status: 400 });
  }

  const suggestion: EditSuggestion = {
    id: `sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    submittedByUserId: session.id,
    submittedByName: session.name,
    type: body.type,
    targetPersonId: "targetPersonId" in body ? body.targetPersonId : undefined,
    payload:
      body.type === "delete_person"
        ? { personId: body.targetPersonId }
        : body.payload,
    summary,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  db.suggestions.push(suggestion);
  await writeDb(db);

  return NextResponse.json({ suggestion });
}
