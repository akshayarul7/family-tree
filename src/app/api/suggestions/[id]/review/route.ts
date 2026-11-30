import { NextResponse } from "next/server";
import { getSessionUser, readDb, writeDb } from "@/lib/server/db";
import {
  applyAddPerson,
  applyDeletePerson,
  applyUpdatePerson,
} from "@/lib/treeMutations";
import type { AddPersonPayload, Person } from "@/types/family";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    action: "approve" | "reject";
    reviewNote?: string;
  };

  const db = await readDb();
  const idx = db.suggestions.findIndex((s) => s.id === id);
  if (idx < 0) {
    return NextResponse.json({ error: "Suggestion not found." }, { status: 404 });
  }

  const suggestion = db.suggestions[idx];
  if (suggestion.status !== "pending") {
    return NextResponse.json({ error: "Suggestion already reviewed." }, { status: 400 });
  }

  if (body.action === "approve") {
    if (suggestion.type === "add_person") {
      const res = applyAddPerson(db.tree, suggestion.payload as AddPersonPayload);
      db.tree = res.nextTree;
    } else if (suggestion.type === "update_person") {
      db.tree = applyUpdatePerson(db.tree, suggestion.payload as Person);
    } else if (suggestion.type === "delete_person" && suggestion.targetPersonId) {
      db.tree = applyDeletePerson(db.tree, suggestion.targetPersonId);
    }
    db.suggestions[idx] = {
      ...suggestion,
      status: "approved",
      reviewedAt: new Date().toISOString(),
      reviewNote: body.reviewNote,
    };
  } else if (body.action === "reject") {
    db.suggestions[idx] = {
      ...suggestion,
      status: "rejected",
      reviewedAt: new Date().toISOString(),
      reviewNote: body.reviewNote,
    };
  } else {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  await writeDb(db);
  return NextResponse.json({
    suggestion: db.suggestions[idx],
    tree: db.tree,
  });
}
