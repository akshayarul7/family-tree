import { NextResponse } from "next/server";
import { getSessionUser, readDb } from "@/lib/server/db";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await readDb();
  return NextResponse.json({ tree: db.tree });
}
