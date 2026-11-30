import { NextResponse } from "next/server";
import { getSessionUser, readDb } from "@/lib/server/db";
import type { PersonOption } from "@/types/family";

export async function GET() {
  const db = await readDb();
  const user = await getSessionUser();
  const claimedPersonIds = new Set(db.users.map((u) => u.personId));

  const peopleOptions: PersonOption[] = [...db.tree.people]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({
      id: p.id,
      name: p.name,
      hasAccount: claimedPersonIds.has(p.id),
    }));

  return NextResponse.json({
    user,
    needsSetup: db.users.length === 0,
    peopleOptions,
  });
}
