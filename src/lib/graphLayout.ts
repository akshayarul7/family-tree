import ELK from "elkjs/lib/elk.bundled.js";
import type { Edge, Node } from "@xyflow/react";
import type { FamilyTreeData, Person, Union } from "@/types/family";
import { resolveRelationshipLabel, type ResolvedRelationship } from "@/lib/kinship";

export interface PersonNodeData extends Record<string, unknown> {
  person: Person;
  relationship: ResolvedRelationship;
  isViewer: boolean;
  isSelected: boolean;
  isOnActivePath: boolean;
  isDimmed: boolean;
  isPendingSuggestion?: boolean;
  hiddenInLawCount: number;
  isInLawExpanded: boolean;
  onToggleInLaw: (personId: string) => void;
}

export interface UnionNodeData extends Record<string, unknown> {
  status: string;
  isOnActivePath: boolean;
  isDimmed: boolean;
}

const elk = new ELK();

export const PERSON_NODE_WIDTH = 220;
export const PERSON_NODE_HEIGHT = 92;
export const UNION_NODE_SIZE = 22;
export const COUPLE_GAP = 44;

function getSortYear(p: Person): number {
  if (p.birthDate) {
    const y = Number(p.birthDate.slice(0, 4));
    if (Number.isFinite(y)) return y;
  }
  return p.birthYear ?? 9999;
}

function comparePeople(a: Person, b: Person): number {
  const ya = getSortYear(a);
  const yb = getSortYear(b);
  if (ya !== yb) return ya - yb;
  if (a.birthDate && b.birthDate && a.birthDate !== b.birthDate) {
    return a.birthDate.localeCompare(b.birthDate);
  }
  return a.name.localeCompare(b.name);
}

/**
 * Computes which people belong to the viewer's core tree (blood relatives + their direct spouses),
 * and which people belong to collapsible in-law branches attached to a specific spouse.
 */
export function computeVisibility(
  data: FamilyTreeData,
  viewerId: string,
  expandedInLawIds: Set<string>,
  expandAllInLaws: boolean,
  forcedVisibleIds: Set<string>
): {
  visibleIds: Set<string>;
  inLawBranchBySpouse: Map<string, Set<string>>;
} {
  const bloodSet = new Set<string>();
  const pcAdj = new Map<string, string[]>();
  const addPc = (a: string, b: string) => {
    if (!pcAdj.has(a)) pcAdj.set(a, []);
    pcAdj.get(a)!.push(b);
  };

  for (const pc of data.parentChild) {
    addPc(pc.parentId, pc.childId);
    addPc(pc.childId, pc.parentId);
  }

  // BFS over blood edges only starting from viewerId
  const queue = [viewerId];
  bloodSet.add(viewerId);
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const nxt of pcAdj.get(curr) ?? []) {
      if (!bloodSet.has(nxt)) {
        bloodSet.add(nxt);
        queue.push(nxt);
      }
    }
  }

  // Direct spouses of blood relatives
  const visibleIds = new Set<string>(bloodSet);
  const directSpouses: string[] = [];
  for (const u of data.unions) {
    if (bloodSet.has(u.partner1Id) && !bloodSet.has(u.partner2Id)) {
      visibleIds.add(u.partner2Id);
      directSpouses.push(u.partner2Id);
    }
    if (bloodSet.has(u.partner2Id) && !bloodSet.has(u.partner1Id)) {
      visibleIds.add(u.partner1Id);
      directSpouses.push(u.partner1Id);
    }
  }

  // For each direct spouse, collect their extended blood/in-law component not already in visibleIds
  const inLawBranchBySpouse = new Map<string, Set<string>>();
  for (const spouseId of directSpouses) {
    const branch = new Set<string>();
    const q = [spouseId];
    const seen = new Set<string>([spouseId]);

    while (q.length > 0) {
      const curr = q.shift()!;
      for (const nxt of pcAdj.get(curr) ?? []) {
        if (!seen.has(nxt) && !visibleIds.has(nxt)) {
          seen.add(nxt);
          branch.add(nxt);
          q.push(nxt);
        }
      }
      for (const u of data.unions) {
        const other =
          u.partner1Id === curr ? u.partner2Id : u.partner2Id === curr ? u.partner1Id : null;
        if (other && !seen.has(other) && !visibleIds.has(other)) {
          seen.add(other);
          branch.add(other);
          q.push(other);
        }
      }
    }

    if (branch.size > 0) {
      inLawBranchBySpouse.set(spouseId, branch);
      const hasForced = Array.from(branch).some((id) => forcedVisibleIds.has(id));
      if (expandAllInLaws || expandedInLawIds.has(spouseId) || hasForced) {
        for (const id of branch) visibleIds.add(id);
      }
    }
  }

  // Ensure any unconnected/newly added people are still visible so nothing disappears
  for (const p of data.people) {
    const isInAnyBranch = Array.from(inLawBranchBySpouse.values()).some((b) => b.has(p.id));
    if (!isInAnyBranch) {
      visibleIds.add(p.id);
    }
  }

  return { visibleIds, inLawBranchBySpouse };
}

export async function buildLayoutedGraph(params: {
  data: FamilyTreeData;
  viewerId: string;
  selectedPersonId: string | null;
  expandedInLawIds: Set<string>;
  expandAllInLaws: boolean;
  pendingPersonIds?: Set<string>;
  onToggleInLaw: (personId: string) => void;
}): Promise<{
  nodes: Node[];
  edges: Edge[];
  activePathIds: Set<string>;
}> {
  const {
    data,
    viewerId,
    selectedPersonId,
    expandedInLawIds,
    expandAllInLaws,
    pendingPersonIds,
    onToggleInLaw,
  } = params;

  if (data.people.length === 0 || !viewerId) {
    return {
      nodes: [],
      edges: [],
      activePathIds: new Set<string>(),
    };
  }

  const selectedRel = selectedPersonId
    ? resolveRelationshipLabel(data, viewerId, selectedPersonId)
    : null;

  const activePathNodeIds = new Set<string>();
  const activePathEdgeIds = new Set<string>();
  if (selectedPersonId && selectedRel?.path) {
    activePathNodeIds.add(viewerId);
    for (const step of selectedRel.path) {
      activePathNodeIds.add(step.fromId);
      activePathNodeIds.add(step.toId);
      activePathEdgeIds.add(step.edgeId);
      if (step.relation === "sibling") {
        // Highlight the shared parent/union -> child edges on the canvas
        const fromPc = data.parentChild.filter((pc) => pc.childId === step.fromId);
        const toPc = data.parentChild.filter((pc) => pc.childId === step.toId);
        for (const a of fromPc) {
          for (const b of toPc) {
            if (a.parentId === b.parentId || (a.unionId && a.unionId === b.unionId)) {
              activePathEdgeIds.add(a.id);
              activePathEdgeIds.add(b.id);
            }
          }
        }
      }
    }
  } else if (selectedPersonId === viewerId) {
    activePathNodeIds.add(viewerId);
  }

  const hasActiveHighlight = Boolean(selectedPersonId && activePathNodeIds.size > 0);

  const forcedVisible = new Set<string>(activePathNodeIds);
  if (selectedPersonId) forcedVisible.add(selectedPersonId);

  const { visibleIds, inLawBranchBySpouse } = computeVisibility(
    data,
    viewerId,
    expandedInLawIds,
    expandAllInLaws,
    forcedVisible
  );

  // Sort people deterministically so layout never depends on insertion order
  const visiblePeople = data.people
    .filter((p) => visibleIds.has(p.id))
    .sort(comparePeople);
  const peopleMap = new Map(visiblePeople.map((p) => [p.id, p]));

  const visibleUnions = data.unions.filter(
    (u) => visibleIds.has(u.partner1Id) && visibleIds.has(u.partner2Id)
  );

  // Group each person into at most one primary couple box so spouses ALWAYS sit adjacent
  const personToCoupleNodeId = new Map<string, string>();
  const coupleUnions: Union[] = [];
  const secondaryUnions: Union[] = [];

  for (const u of visibleUnions) {
    if (!personToCoupleNodeId.has(u.partner1Id) && !personToCoupleNodeId.has(u.partner2Id)) {
      const coupleId = `couple:${u.id}`;
      personToCoupleNodeId.set(u.partner1Id, coupleId);
      personToCoupleNodeId.set(u.partner2Id, coupleId);
      coupleUnions.push(u);
    } else {
      secondaryUnions.push(u);
    }
  }

  const getElkUnitId = (personId: string) =>
    personToCoupleNodeId.get(personId) ?? `person:${personId}`;

  const elkChildren: { id: string; width: number; height: number }[] = [];
  const elkEdges: { id: string; sources: string[]; targets: string[] }[] = [];
  const seenElkEdges = new Set<string>();

  for (const u of coupleUnions) {
    elkChildren.push({
      id: `couple:${u.id}`,
      width: PERSON_NODE_WIDTH * 2 + COUPLE_GAP,
      height: PERSON_NODE_HEIGHT,
    });
  }

  for (const p of visiblePeople) {
    if (!personToCoupleNodeId.has(p.id)) {
      elkChildren.push({
        id: `person:${p.id}`,
        width: PERSON_NODE_WIDTH,
        height: PERSON_NODE_HEIGHT,
      });
    }
  }

  // Sort parent-child edges deterministically by child's birthYear/name
  const sortedPc = [...data.parentChild]
    .filter((pc) => visibleIds.has(pc.parentId) && visibleIds.has(pc.childId))
    .sort((a, b) => {
      const ca = peopleMap.get(a.childId);
      const cb = peopleMap.get(b.childId);
      if (ca && cb) return comparePeople(ca, cb);
      return a.id.localeCompare(b.id);
    });

  for (const pc of sortedPc) {
    const sourceUnit = getElkUnitId(pc.parentId);
    const targetUnit = getElkUnitId(pc.childId);
    if (sourceUnit === targetUnit) continue;
    const key = `${sourceUnit}->${targetUnit}`;
    if (seenElkEdges.has(key)) continue;
    seenElkEdges.add(key);
    elkEdges.push({
      id: `elk-${key}`,
      sources: [sourceUnit],
      targets: [targetUnit],
    });
  }

  const layout = await elk.layout({
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "DOWN",
      "elk.spacing.nodeNode": "42",
      "elk.layered.spacing.nodeNodeBetweenLayers": "72",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
    },
    children: elkChildren,
    edges: elkEdges,
  });

  const unitPosMap = new Map<string, { x: number; y: number; width: number }>();
  for (const child of layout.children ?? []) {
    unitPosMap.set(child.id, {
      x: child.x ?? 0,
      y: child.y ?? 0,
      width: child.width ?? PERSON_NODE_WIDTH,
    });
  }

  // Build parent lookup to orient partners left/right toward their own parents
  const parentsOf = new Map<string, string[]>();
  for (const pc of sortedPc) {
    if (!parentsOf.has(pc.childId)) parentsOf.set(pc.childId, []);
    parentsOf.get(pc.childId)!.push(pc.parentId);
  }

  const avgParentCenterX = (personId: string): number | null => {
    const pids = parentsOf.get(personId);
    if (!pids || pids.length === 0) return null;
    let sum = 0;
    let count = 0;
    for (const pid of pids) {
      const unit = unitPosMap.get(getElkUnitId(pid));
      if (unit) {
        sum += unit.x + unit.width / 2;
        count++;
      }
    }
    return count > 0 ? sum / count : null;
  };

  const personPosMap = new Map<string, { x: number; y: number }>();
  const coupleOrderMap = new Map<string, { leftId: string; rightId: string }>();

  for (const p of visiblePeople) {
    if (!personToCoupleNodeId.has(p.id)) {
      const pos = unitPosMap.get(`person:${p.id}`) ?? { x: 0, y: 0 };
      personPosMap.set(p.id, { x: pos.x, y: pos.y });
    }
  }

  for (const u of coupleUnions) {
    const box = unitPosMap.get(`couple:${u.id}`) ?? { x: 0, y: 0, width: PERSON_NODE_WIDTH * 2 + COUPLE_GAP };
    const p1ParentX = avgParentCenterX(u.partner1Id);
    const p2ParentX = avgParentCenterX(u.partner2Id);
    const boxCenterX = box.x + box.width / 2;

    let leftId = u.partner1Id;
    let rightId = u.partner2Id;

    if (p1ParentX !== null && p2ParentX !== null) {
      if (p2ParentX < p1ParentX) {
        leftId = u.partner2Id;
        rightId = u.partner1Id;
      }
    } else if (p1ParentX !== null && p1ParentX > boxCenterX) {
      leftId = u.partner2Id;
      rightId = u.partner1Id;
    } else if (p2ParentX !== null && p2ParentX < boxCenterX) {
      leftId = u.partner2Id;
      rightId = u.partner1Id;
    }

    coupleOrderMap.set(u.id, { leftId, rightId });
    personPosMap.set(leftId, { x: box.x, y: box.y });
    personPosMap.set(rightId, { x: box.x + PERSON_NODE_WIDTH + COUPLE_GAP, y: box.y });
  }

  const flowNodes: Node[] = [];
  const flowEdges: Edge[] = [];

  for (const p of visiblePeople) {
    const pos = personPosMap.get(p.id) ?? { x: 0, y: 0 };
    const relationship = resolveRelationshipLabel(data, viewerId, p.id);
    const branch = inLawBranchBySpouse.get(p.id);
    const hiddenInLawCount = branch ? branch.size : 0;
    const isInLawExpanded =
      expandAllInLaws ||
      expandedInLawIds.has(p.id) ||
      Boolean(branch && Array.from(branch).some((id) => forcedVisible.has(id)));

    const isOnActivePath = activePathNodeIds.has(p.id);

    const nodeData: PersonNodeData = {
      person: p,
      relationship,
      isViewer: p.id === viewerId,
      isSelected: p.id === selectedPersonId,
      isOnActivePath,
      isDimmed: hasActiveHighlight && !isOnActivePath,
      isPendingSuggestion: Boolean(pendingPersonIds?.has(p.id)),
      hiddenInLawCount,
      isInLawExpanded,
      onToggleInLaw,
    };

    flowNodes.push({
      id: p.id,
      type: "person",
      position: pos,
      data: nodeData,
    });
  }

  const unionById = new Map(visibleUnions.map((u) => [u.id, u]));

  for (const u of coupleUnions) {
    const box = unitPosMap.get(`couple:${u.id}`) ?? { x: 0, y: 0 };
    const { leftId, rightId } = coupleOrderMap.get(u.id)!;
    const unionNodeId = `union:${u.id}`;

    const isUnionOnPath =
      activePathEdgeIds.has(u.id) ||
      (activePathNodeIds.has(u.partner1Id) && activePathNodeIds.has(u.partner2Id));

    const unionData: UnionNodeData = {
      status: u.status,
      isOnActivePath: isUnionOnPath,
      isDimmed: hasActiveHighlight && !isUnionOnPath,
    };

    flowNodes.push({
      id: unionNodeId,
      type: "union",
      position: {
        x: box.x + PERSON_NODE_WIDTH + (COUPLE_GAP - UNION_NODE_SIZE) / 2,
        y: box.y + (PERSON_NODE_HEIGHT - UNION_NODE_SIZE) / 2,
      },
      draggable: false,
      selectable: false,
      data: unionData,
    });

    const spouseEdgeStyle = (highlighted: boolean) => ({
      stroke: highlighted ? "#e11d48" : "#cbd5e1",
      strokeWidth: highlighted ? 2.5 : 1.5,
      opacity: hasActiveHighlight && !highlighted ? 0.25 : 1,
    });

    flowEdges.push({
      id: `e-${leftId}-${unionNodeId}`,
      source: leftId,
      sourceHandle: "right",
      target: unionNodeId,
      targetHandle: "left",
      type: "straight",
      animated: isUnionOnPath,
      style: spouseEdgeStyle(isUnionOnPath),
    });

    flowEdges.push({
      id: `e-${rightId}-${unionNodeId}`,
      source: rightId,
      sourceHandle: "left",
      target: unionNodeId,
      targetHandle: "right",
      type: "straight",
      animated: isUnionOnPath,
      style: spouseEdgeStyle(isUnionOnPath),
    });
  }

  for (const u of secondaryUnions) {
    const isUnionOnPath =
      activePathEdgeIds.has(u.id) ||
      (activePathNodeIds.has(u.partner1Id) && activePathNodeIds.has(u.partner2Id));
    flowEdges.push({
      id: `e-sec-${u.id}`,
      source: u.partner1Id,
      sourceHandle: "bottom",
      target: u.partner2Id,
      targetHandle: "top",
      type: "smoothstep",
      animated: isUnionOnPath,
      style: {
        stroke: isUnionOnPath ? "#e11d48" : "#cbd5e1",
        strokeWidth: isUnionOnPath ? 2.5 : 1.5,
        strokeDasharray: "4 4",
        opacity: hasActiveHighlight && !isUnionOnPath ? 0.25 : 1,
      },
    });
  }

  // Parent-child edges
  const coupleUnionIds = new Set(coupleUnions.map((u) => u.id));
  const handledChildFromUnion = new Set<string>();

  for (const pc of sortedPc) {
    if (pc.unionId && coupleUnionIds.has(pc.unionId)) {
      const unionEdgeKey = `${pc.unionId}->${pc.childId}`;
      if (handledChildFromUnion.has(unionEdgeKey)) continue;
      handledChildFromUnion.add(unionEdgeKey);

      const unionNodeId = `union:${pc.unionId}`;
      const union = unionById.get(pc.unionId)!;
      const isHighlighted =
        (activePathNodeIds.has(pc.childId) &&
          (activePathNodeIds.has(union.partner1Id) || activePathNodeIds.has(union.partner2Id))) ||
        activePathEdgeIds.has(pc.id);

      flowEdges.push({
        id: `e-${unionNodeId}-${pc.childId}`,
        source: unionNodeId,
        sourceHandle: "bottom",
        target: pc.childId,
        targetHandle: "top",
        type: "smoothstep",
        animated: isHighlighted,
        style: {
          stroke: isHighlighted ? "#0f766e" : "#94a3b8",
          strokeWidth: isHighlighted ? 3 : 1.5,
          opacity: hasActiveHighlight && !isHighlighted ? 0.22 : 1,
        },
      });
    } else {
      const isHighlighted = activePathEdgeIds.has(pc.id);
      flowEdges.push({
        id: `e-${pc.id}`,
        source: pc.parentId,
        sourceHandle: "bottom",
        target: pc.childId,
        targetHandle: "top",
        type: "smoothstep",
        animated: isHighlighted,
        style: {
          stroke: isHighlighted ? "#0f766e" : "#94a3b8",
          strokeWidth: isHighlighted ? 3 : 1.5,
          opacity: hasActiveHighlight && !isHighlighted ? 0.22 : 1,
        },
      });
    }
  }

  return {
    nodes: flowNodes,
    edges: flowEdges,
    activePathIds: activePathNodeIds,
  };
}
