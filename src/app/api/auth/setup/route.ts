import { NextResponse } from "next/server";
import {
  createUserRecord,
  readDb,
  SESSION_COOKIE_NAME,
  signSessionToken,
  toPublicUser,
  writeDb,
} from "@/lib/server/db";
import type { FamilyTreeData, Gender } from "@/types/family";

export async function POST(req: Request) {
  const db = await readDb();
  if (db.users.length > 0) {
    return NextResponse.json(
      { error: "Admin account already exists. Please sign in." },
      { status: 400 }
    );
  }

  const body = (await req.json()) as {
    name?: string;
    email?: string;
    password?: string;
    personId?: string;
    gender?: Gender;
    initialTree?: FamilyTreeData;
  };

  if (!body.name?.trim() || !body.email?.trim() || !body.password || body.password.length < 4) {
    return NextResponse.json(
      { error: "Name, email, and a password (at least 4 characters) are required." },
      { status: 400 }
    );
  }

  if (body.initialTree && Array.isArray(body.initialTree.people)) {
    db.tree = body.initialTree;
  }

  let personId = body.personId;
  if (!personId || !db.tree.people.some((p) => p.id === personId)) {
    personId = `p-${Date.now()}`;
    db.tree.people.push({
      id: personId,
      name: body.name.trim(),
      gender: body.gender ?? "other",
    });
    if (!db.tree.defaultViewerId) {
      db.tree.defaultViewerId = personId;
    }
  }

  const adminUser = createUserRecord({
    email: body.email,
    name: body.name,
    password: body.password,
    role: "admin",
    personId,
  });

  db.users.push(adminUser);
  await writeDb(db);

  const token = signSessionToken(adminUser.id);
  const res = NextResponse.json({ user: toPublicUser(adminUser), tree: db.tree });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
