import { NextResponse } from "next/server";
import { getSessionUser, readDb, writeDb } from "@/lib/server/db";
import type { AddPersonPayload, Gender, Person } from "@/types/family";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    name?: string;
    gender?: Gender;
    birthDate?: string;
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }

  const db = await readDb();
  const idx = db.suggestions.findIndex((s) => s.id === id);
  if (idx < 0) {
    return NextResponse.json({ error: "Suggestion not found." }, { status: 404 });
  }

  const existing = db.suggestions[idx];
  if (existing.submittedByUserId !== session.id && session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (existing.status !== "pending") {
    return NextResponse.json(
      { error: "Only pending suggestions can be edited." },
      { status: 400 }
    );
  }

  const trimmedName = body.name.trim();
  const derivedYear = body.birthDate ? Number(body.birthDate.slice(0, 4)) : undefined;

  if (existing.type === "add_person") {
    const prevPayload = existing.payload as AddPersonPayload;
    const nextPayload: AddPersonPayload = {
      ...prevPayload,
      name: trimmedName,
      gender: body.gender ?? prevPayload.gender,
      birthDate: body.birthDate || undefined,
      birthYear: Number.isFinite(derivedYear) ? derivedYear : undefined,
    };

    const anchorId = prevPayload.anchorPersonId;
    const anchorName = anchorId
      ? db.tree.people.find((p) => p.id === anchorId)?.name ??
        (
          db.suggestions.find(
            (s) =>
              s.status === "pending" &&
              s.type === "add_person" &&
              (s.payload as AddPersonPayload).provisionalPersonId === anchorId
          )?.payload as AddPersonPayload | undefined
        )?.name
      : undefined;

    const summary =
      anchorName && prevPayload.role
        ? `Add ${prevPayload.role} of ${anchorName}: ${trimmedName}`
        : `Add person: ${trimmedName}`;

    db.suggestions[idx] = { ...existing, payload: nextPayload, summary };
  } else if (existing.type === "update_person") {
    const prevPayload = existing.payload as Person;
    const nextPayload: Person = {
      ...prevPayload,
      name: trimmedName,
      gender: body.gender ?? prevPayload.gender,
      birthDate: body.birthDate || undefined,
      birthYear: Number.isFinite(derivedYear) ? derivedYear : undefined,
    };
    db.suggestions[idx] = {
      ...existing,
      payload: nextPayload,
      summary: `Update details for ${trimmedName}`,
    };
  } else {
    return NextResponse.json(
      { error: "Removal suggestions cannot be edited." },
      { status: 400 }
    );
  }

  await writeDb(db);
  return NextResponse.json({ suggestion: db.suggestions[idx] });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await readDb();
  const existing = db.suggestions.find((s) => s.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Suggestion not found." }, { status: 404 });
  }
  if (existing.submittedByUserId !== session.id && session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (existing.status !== "pending") {
    return NextResponse.json(
      { error: "Only pending suggestions can be deleted." },
      { status: 400 }
    );
  }

  // Cascade-remove any dependent pending add_person suggestions anchored on this provisional person
  const toDeleteIds = new Set<string>([id]);
  if (existing.type === "add_person") {
    const removedPersonIds = new Set<string>();
    const provId = (existing.payload as AddPersonPayload).provisionalPersonId;
    if (provId) removedPersonIds.add(provId);

    let changed = true;
    while (changed) {
      changed = false;
      for (const s of db.suggestions) {
        if (
          s.status === "pending" &&
          s.type === "add_person" &&
          !toDeleteIds.has(s.id)
        ) {
          const p = s.payload as AddPersonPayload;
          if (p.anchorPersonId && removedPersonIds.has(p.anchorPersonId)) {
            toDeleteIds.add(s.id);
            if (p.provisionalPersonId) removedPersonIds.add(p.provisionalPersonId);
            changed = true;
          }
        }
      }
    }
  }

  db.suggestions = db.suggestions.filter((s) => !toDeleteIds.has(s.id));
  await writeDb(db);

  return NextResponse.json({ deletedIds: Array.from(toDeleteIds) });
}
