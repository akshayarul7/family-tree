import { NextResponse } from "next/server";
import { getSessionUser, readDb } from "@/lib/server/db";

export async function GET() {
  const db = await readDb();
  const user = await getSessionUser();
  return NextResponse.json({
    user,
    needsSetup: db.users.length === 0,
  });
}
