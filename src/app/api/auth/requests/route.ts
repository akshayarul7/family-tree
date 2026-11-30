import { NextResponse } from "next/server";
import {
  getSessionUser,
  readDb,
  toPublicAccountRequest,
} from "@/lib/server/db";

export async function GET() {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await readDb();
  const requests = db.accountRequests
    .map(toPublicAccountRequest)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({ requests });
}
