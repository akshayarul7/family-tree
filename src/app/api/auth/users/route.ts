import { NextResponse } from "next/server";
import {
  createUserRecord,
  getSessionUser,
  readDb,
  toPublicUser,
  writeDb,
} from "@/lib/server/db";

export async function GET() {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await readDb();
  return NextResponse.json({ users: db.users.map(toPublicUser) });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    email?: string;
    password?: string;
    personId?: string;
    role?: "admin" | "member";
  };

  const email = body.email?.trim().toLowerCase();
  if (!email || !body.password || body.password.length < 4 || !body.personId) {
    return NextResponse.json(
      { error: "Email, password (min 4 chars), and family member link are required." },
      { status: 400 }
    );
  }

  const db = await readDb();
  if (db.users.some((u) => u.email === email)) {
    return NextResponse.json({ error: "A user with this email already exists." }, { status: 400 });
  }

  const person = db.tree.people.find((p) => p.id === body.personId);
  if (!person) {
    return NextResponse.json({ error: "Selected person not found in tree." }, { status: 400 });
  }

  const newUser = createUserRecord({
    email,
    name: person.name,
    password: body.password,
    role: body.role === "admin" ? "admin" : "member",
    personId: person.id,
  });

  db.users.push(newUser);
  await writeDb(db);

  return NextResponse.json({ user: toPublicUser(newUser) });
}

export async function DELETE(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId || userId === session.id) {
    return NextResponse.json({ error: "Cannot delete current admin user." }, { status: 400 });
  }

  const db = await readDb();
  db.users = db.users.filter((u) => u.id !== userId);
  await writeDb(db);

  return NextResponse.json({ ok: true });
}
