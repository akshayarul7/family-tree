import type {
  AddPersonPayload,
  FamilyTreeData,
  Person,
} from "@/types/family";

export function applyAddPerson(
  prev: FamilyTreeData,
  payload: AddPersonPayload
): { nextTree: FamilyTreeData; newPersonId: string } {
  const newId =
    payload.provisionalPersonId ||
    `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const derivedYear = payload.birthDate
    ? Number(payload.birthDate.slice(0, 4))
    : payload.birthYear;
  const newPerson: Person = {
    id: newId,
    name: payload.name,
    gender: payload.gender,
    birthDate: payload.birthDate,
    birthYear: Number.isFinite(derivedYear) ? derivedYear : undefined,
    photoUrl: payload.photoUrl,
  };

  const nextUnions = [...prev.unions];
  const nextPc = [...prev.parentChild];
  const anchorId = payload.anchorPersonId;
  const role = payload.role;

  if (anchorId && role === "spouse") {
    const unionId = `u-${newId}`;
    const hadPriorUnion = prev.unions.some(
      (u) => u.partner1Id === anchorId || u.partner2Id === anchorId
    );
    nextUnions.push({
      id: unionId,
      partner1Id: anchorId,
      partner2Id: newId,
      status: "married",
    });

    // If this is their first union, link any existing single-parent children to both partners
    if (!hadPriorUnion) {
      let addedIdx = 0;
      for (let i = 0; i < nextPc.length; i++) {
        const pc = nextPc[i];
        if (pc.parentId === anchorId && !pc.unionId) {
          nextPc[i] = { ...pc, unionId };
          const alreadyLinked = nextPc.some(
            (other) => other.parentId === newId && other.childId === pc.childId
          );
          if (!alreadyLinked) {
            addedIdx++;
            nextPc.push({
              id: `pc-${newId}-sp-${addedIdx}`,
              parentId: newId,
              childId: pc.childId,
              unionId,
              kind: pc.kind,
            });
          }
        }
      }
    }
  } else if (anchorId && role === "child") {
    const union = prev.unions.find(
      (u) => u.partner1Id === anchorId || u.partner2Id === anchorId
    );
    if (union) {
      nextPc.push(
        {
          id: `pc-${newId}-1`,
          parentId: union.partner1Id,
          childId: newId,
          unionId: union.id,
          kind: "biological",
        },
        {
          id: `pc-${newId}-2`,
          parentId: union.partner2Id,
          childId: newId,
          unionId: union.id,
          kind: "biological",
        }
      );
    } else {
      nextPc.push({
        id: `pc-${newId}`,
        parentId: anchorId,
        childId: newId,
        kind: "biological",
      });
    }
  } else if (anchorId && role === "parent") {
    const existingParentEdges = prev.parentChild.filter((pc) => pc.childId === anchorId);
    if (existingParentEdges.length === 1) {
      const existingParentEdge = existingParentEdges[0];
      const unionId = existingParentEdge.unionId ?? `u-${newId}`;
      if (!existingParentEdge.unionId) {
        nextUnions.push({
          id: unionId,
          partner1Id: existingParentEdge.parentId,
          partner2Id: newId,
          status: "married",
        });
        for (let i = 0; i < nextPc.length; i++) {
          if (nextPc[i].id === existingParentEdge.id) {
            nextPc[i] = { ...nextPc[i], unionId };
          }
        }
      }
      nextPc.push({
        id: `pc-${newId}`,
        parentId: newId,
        childId: anchorId,
        unionId,
        kind: "biological",
      });
    } else {
      nextPc.push({
        id: `pc-${newId}`,
        parentId: newId,
        childId: anchorId,
        kind: "biological",
      });
    }
  } else if (anchorId && role === "sibling") {
    const parentEdges = prev.parentChild.filter((pc) => pc.childId === anchorId);
    parentEdges.forEach((pe, idx) => {
      nextPc.push({
        id: `pc-${newId}-${idx}`,
        parentId: pe.parentId,
        childId: newId,
        unionId: pe.unionId,
        kind: "biological",
      });
    });
  }

  const isFirstPerson = prev.people.length === 0;
  return {
    newPersonId: newId,
    nextTree: {
      ...prev,
      defaultViewerId: isFirstPerson ? newId : prev.defaultViewerId,
      people: [...prev.people, newPerson],
      unions: nextUnions,
      parentChild: nextPc,
    },
  };
}

export function applyUpdatePerson(
  prev: FamilyTreeData,
  updated: Person
): FamilyTreeData {
  return {
    ...prev,
    people: prev.people.map((p) => (p.id === updated.id ? updated : p)),
  };
}

export function applyDeletePerson(
  prev: FamilyTreeData,
  personId: string
): FamilyTreeData {
  return {
    ...prev,
    people: prev.people.filter((p) => p.id !== personId),
    unions: prev.unions.filter(
      (u) => u.partner1Id !== personId && u.partner2Id !== personId
    ),
    parentChild: prev.parentChild.filter(
      (pc) => pc.parentId !== personId && pc.childId !== personId
    ),
    customLabels: prev.customLabels.filter(
      (c) => c.viewerId !== personId && c.targetPersonId !== personId
    ),
  };
}
