import { applyAddPerson, applyUpdatePerson } from "@/lib/treeMutations";
import type {
  AddPersonPayload,
  EditSuggestion,
  FamilyTreeData,
  Person,
} from "@/types/family";

/**
 * Overlays the current user's pending suggestions onto the canonical tree so
 * newly suggested people appear immediately (translucent) and can have more
 * relatives suggested on top of them before admin approval.
 */
export function overlayPendingSuggestions(
  baseTree: FamilyTreeData,
  suggestions: EditSuggestion[],
  currentUserId: string
): {
  displayTree: FamilyTreeData;
  pendingPersonToSuggestionId: Map<string, string>;
} {
  const pendingOwn = suggestions
    .filter((s) => s.status === "pending" && s.submittedByUserId === currentUserId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const pendingPersonToSuggestionId = new Map<string, string>();
  if (pendingOwn.length === 0) {
    return { displayTree: baseTree, pendingPersonToSuggestionId };
  }

  let tree: FamilyTreeData = {
    ...baseTree,
    people: [...baseTree.people],
    unions: [...baseTree.unions],
    parentChild: [...baseTree.parentChild],
    customLabels: [...baseTree.customLabels],
  };

  for (const s of pendingOwn) {
    if (s.type === "add_person") {
      const payload = s.payload as AddPersonPayload;
      const provisionalId = payload.provisionalPersonId ?? `pending-${s.id}`;
      const res = applyAddPerson(tree, {
        ...payload,
        provisionalPersonId: provisionalId,
      });
      tree = res.nextTree;
      pendingPersonToSuggestionId.set(res.newPersonId, s.id);
    } else if (s.type === "update_person") {
      const updated = s.payload as Person;
      tree = applyUpdatePerson(tree, updated);
    }
  }

  return { displayTree: tree, pendingPersonToSuggestionId };
}
