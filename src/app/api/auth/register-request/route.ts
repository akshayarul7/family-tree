import { NextResponse } from "next/server";
import {
  hashPassword,
  readDb,
  toPublicAccountRequest,
  writeDb,
} from "@/lib/server/db";

export async function POST(req: Request) {
  const db = await readDb();
  if (db.users.length === 0) {
    return NextResponse.json(
      { error: "Admin setup must be completed first." },
      { status: 400 }
    );
  }

  const body = (await req.json()) as {
    personId?: string;
    email?: string;
    password?: string;
  };

  const personId = body.personId?.trim();
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";

  if (!personId || !email || password.length < 4) {
    return NextResponse.json(
      { error: "Please select your name, enter your email, and choose a password (at least 4 characters)." },
      { status: 400 }
    );
  }

  const person = db.tree.people.find((p) => p.id === personId);
  if (!person) {
    return NextResponse.json(
      { error: "Selected family member was not found in the tree." },
      { status: 400 }
    );
  }

  if (db.users.some((u) => u.personId === personId)) {
    return NextResponse.json(
      { error: `${person.name} already has an active account. Try signing in.` },
      { status: 400 }
    );
  }

  if (db.users.some((u) => u.email === email)) {
    return NextResponse.json(
      { error: "An account with this email already exists. Try signing in." },
      { status: 400 }
    );
  }

  if (
    db.accountRequests.some(
      (r) => r.email === email && r.status === "pending"
    )
  ) {
    return NextResponse.json(
      { error: "A request with this email is already pending admin approval." },
      { status: 400 }
    );
  }

  const request = {
    id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: person.name,
    email,
    personId: person.id,
    passwordHash: hashPassword(password),
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };

  db.accountRequests.push(request);
  await writeDb(db);

  return NextResponse.json({ request: toPublicAccountRequest(request) });
}
