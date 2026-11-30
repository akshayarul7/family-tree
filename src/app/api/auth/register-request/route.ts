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
    name?: string;
    email?: string;
    password?: string;
    note?: string;
  };

  const name = body.name?.trim();
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";

  if (!name || !email || password.length < 4) {
    return NextResponse.json(
      { error: "Name, email, and a password (at least 4 characters) are required." },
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
    name,
    email,
    passwordHash: hashPassword(password),
    note: body.note?.trim() || undefined,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };

  db.accountRequests.push(request);
  await writeDb(db);

  return NextResponse.json({ request: toPublicAccountRequest(request) });
}
