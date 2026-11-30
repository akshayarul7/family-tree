import { NextResponse } from "next/server";
import { BLANK_FAMILY_DATA } from "@/data/seedFamily";
import { getSessionUser, readDb, writeDb } from "@/lib/server/db";
import {
  applyAddPerson,
  applyDeletePerson,
  applyUpdatePerson,
} from "@/lib/treeMutations";
import type { AddPersonPayload, FamilyTreeData, Person } from "@/types/family";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Only the admin can edit the tree directly." }, { status: 403 });
  }

  const body = (await req.json()) as
    | { action: "add_person"; payload: AddPersonPayload }
    | { action: "update_person"; payload: Person }
    | { action: "delete_person"; personId: string }
    | { action: "import_tree"; tree: FamilyTreeData }
    | { action: "clear_tree" };

  const db = await readDb();
  let newPersonId: string | undefined;

  switch (body.action) {
    case "add_person": {
      const res = applyAddPerson(db.tree, body.payload);
      db.tree = res.nextTree;
      newPersonId = res.newPersonId;
      break;
    }
    case "update_person": {
      db.tree = applyUpdatePerson(db.tree, body.payload);
      break;
    }
    case "delete_person": {
      if (body.personId === session.personId) {
        return NextResponse.json(
          { error: "Cannot delete your own linked person." },
          { status: 400 }
        );
      }
      db.tree = applyDeletePerson(db.tree, body.personId);
      break;
    }
    case "import_tree": {
      if (!body.tree || !Array.isArray(body.tree.people)) {
        return NextResponse.json({ error: "Invalid tree data." }, { status: 400 });
      }
      db.tree = body.tree;
      break;
    }
    case "clear_tree": {
      db.tree = BLANK_FAMILY_DATA;
      break;
    }
    default:
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  await writeDb(db);
  return NextResponse.json({ tree: db.tree, newPersonId });
}
