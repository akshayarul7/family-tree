import { NextResponse } from "next/server";
import {
  getSessionUser,
  readDb,
  toPublicAccountRequest,
  toPublicUser,
  writeDb,
} from "@/lib/server/db";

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
    personId?: string;
  };

  const db = await readDb();
  const idx = db.accountRequests.findIndex((r) => r.id === id);
  if (idx < 0) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const reqItem = db.accountRequests[idx];
  if (reqItem.status !== "pending") {
    return NextResponse.json({ error: "Request already reviewed." }, { status: 400 });
  }

  if (body.action === "reject") {
    db.accountRequests[idx] = {
      ...reqItem,
      status: "rejected",
      reviewedAt: new Date().toISOString(),
    };
    await writeDb(db);
    return NextResponse.json({
      request: toPublicAccountRequest(db.accountRequests[idx]),
    });
  }

  if (body.action === "approve") {
    if (!body.personId) {
      return NextResponse.json(
        { error: "Please select which person in the tree this user represents." },
        { status: 400 }
      );
    }
    const person = db.tree.people.find((p) => p.id === body.personId);
    if (!person) {
      return NextResponse.json({ error: "Selected person not found." }, { status: 400 });
    }
    if (db.users.some((u) => u.email === reqItem.email)) {
      return NextResponse.json(
        { error: "A user with this email already exists." },
        { status: 400 }
      );
    }

    const newUser = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email: reqItem.email,
      name: person.name,
      role: "member" as const,
      personId: person.id,
      passwordHash: reqItem.passwordHash,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    db.accountRequests[idx] = {
      ...reqItem,
      status: "approved",
      reviewedAt: new Date().toISOString(),
    };
    await writeDb(db);

    return NextResponse.json({
      request: toPublicAccountRequest(db.accountRequests[idx]),
      user: toPublicUser(newUser),
    });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
