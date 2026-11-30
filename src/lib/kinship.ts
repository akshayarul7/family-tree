import type { FamilyTreeData, Gender, Person } from "@/types/family";

export type StepRelation = "parent" | "child" | "spouse" | "sibling";

export interface PathStep {
  fromId: string;
  toId: string;
  relation: StepRelation;
  edgeId: string;
}

export type FamilySide = "self" | "direct" | "paternal" | "maternal" | "in-law" | "extended";

export interface ResolvedRelationship {
  /** Tamil (or custom) primary label */
  label: string;
  /** Clear English structural description */
  englishLabel: string;
  /** True if the viewer manually overrode this label */
  isCustom: boolean;
  /** Shortest path from viewer to target (empty for self, null if disconnected) */
  path: PathStep[] | null;
  side: FamilySide;
}

interface AdjEdge {
  toId: string;
  relation: StepRelation;
  edgeId: string;
}

/**
 * Builds an undirected adjacency map over blood (parent/child/sibling) and union (spouse) edges.
 * Direct blood/sibling edges are ordered before spouse edges so BFS prefers blood paths on ties.
 */
function buildAdjacency(data: FamilyTreeData): Map<string, AdjEdge[]> {
  const adj = new Map<string, AdjEdge[]>();
  const ensure = (id: string) => {
    if (!adj.has(id)) adj.set(id, []);
    return adj.get(id)!;
  };

  const childrenByParent = new Map<string, Set<string>>();

  for (const pc of data.parentChild) {
    ensure(pc.childId).push({ toId: pc.parentId, relation: "parent", edgeId: pc.id });
    ensure(pc.parentId).push({ toId: pc.childId, relation: "child", edgeId: pc.id });
    if (!childrenByParent.has(pc.parentId)) {
      childrenByParent.set(pc.parentId, new Set());
    }
    childrenByParent.get(pc.parentId)!.add(pc.childId);
  }

  // Add direct sibling edges between any two people sharing a parent
  const seenSiblingPairs = new Set<string>();
  for (const children of childrenByParent.values()) {
    const list = Array.from(children);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (seenSiblingPairs.has(pairKey)) continue;
        seenSiblingPairs.add(pairKey);
        const edgeId = `sib-${pairKey}`;
        ensure(a).push({ toId: b, relation: "sibling", edgeId });
        ensure(b).push({ toId: a, relation: "sibling", edgeId });
      }
    }
  }

  for (const u of data.unions) {
    ensure(u.partner1Id).push({ toId: u.partner2Id, relation: "spouse", edgeId: u.id });
    ensure(u.partner2Id).push({ toId: u.partner1Id, relation: "spouse", edgeId: u.id });
  }

  return adj;
}

/**
 * Finds the shortest path of family steps between `viewerId` and `targetId`.
 * Returns `[]` if `viewerId === targetId`, or `null` if no path exists.
 */
export function findShortestPath(
  data: FamilyTreeData,
  viewerId: string,
  targetId: string
): PathStep[] | null {
  if (viewerId === targetId) return [];

  const adj = buildAdjacency(data);
  const visited = new Set<string>([viewerId]);
  const queue: { nodeId: string; path: PathStep[] }[] = [{ nodeId: viewerId, path: [] }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adj.get(current.nodeId) ?? [];

    for (const edge of neighbors) {
      if (visited.has(edge.toId)) continue;
      const nextPath: PathStep[] = [
        ...current.path,
        {
          fromId: current.nodeId,
          toId: edge.toId,
          relation: edge.relation,
          edgeId: edge.edgeId,
        },
      ];
      if (edge.toId === targetId) {
        return nextPath;
      }
      visited.add(edge.toId);
      queue.push({ nodeId: edge.toId, path: nextPath });
    }
  }

  return null;
}

function getSortableBirth(p?: Person): string | null {
  if (!p) return null;
  if (p.birthDate) return p.birthDate;
  if (p.birthYear !== undefined) return `${String(p.birthYear).padStart(4, "0")}-01-01`;
  return null;
}

function compareAge(a?: Person, b?: Person): "older" | "younger" | "unknown" {
  const ba = getSortableBirth(a);
  const bb = getSortableBirth(b);
  if (!ba || !bb) return "unknown";
  if (ba < bb) return "older";
  if (ba > bb) return "younger";
  return "unknown";
}

function gendered(gender: Gender | undefined, male: string, female: string, fallback: string): string {
  if (gender === "male") return male;
  if (gender === "female") return female;
  return fallback;
}

function inferSide(path: PathStep[], peopleMap: Map<string, Person>): FamilySide {
  if (path.length === 0) return "self";
  if (path[0].relation === "spouse") return "in-law";
  if (path.some((s) => s.relation === "spouse")) return "in-law";
  if (path[0].relation === "sibling" && path.length === 1) return "direct";
  if (path.every((s) => s.relation === "parent") && path.length === 1) return "direct";
  if (path.every((s) => s.relation === "child")) return "direct";
  if (path[0].relation === "parent") {
    const firstParent = peopleMap.get(path[0].toId);
    if (firstParent?.gender === "male") return "paternal";
    if (firstParent?.gender === "female") return "maternal";
  }
  return "extended";
}

function computeDefaultLabels(
  path: PathStep[],
  viewer: Person | undefined,
  target: Person | undefined,
  peopleMap: Map<string, Person>
): { tamil: string; english: string } {
  const sig = path.map((s) => s.relation).join(",");
  const g = target?.gender;

  switch (sig) {
    case "parent":
      return {
        tamil: gendered(g, "Appa", "Amma", "Parent"),
        english: gendered(g, "Father", "Mother", "Parent"),
      };

    case "child":
      return {
        tamil: gendered(g, "Magan", "Magal", "Child"),
        english: gendered(g, "Son", "Daughter", "Child"),
      };

    case "spouse":
      return {
        tamil: gendered(g, "Kanavar", "Manaivi", "Spouse"),
        english: gendered(g, "Husband", "Wife", "Spouse"),
      };

    case "sibling":
    case "parent,child": {
      const age = compareAge(target, viewer);
      if (g === "male") {
        return {
          tamil: age === "older" ? "Anna" : age === "younger" ? "Thambi" : "Anna / Thambi",
          english: age === "older" ? "Elder Brother" : age === "younger" ? "Younger Brother" : "Brother",
        };
      }
      if (g === "female") {
        return {
          tamil: age === "older" ? "Akka" : age === "younger" ? "Thangai" : "Akka / Thangai",
          english: age === "older" ? "Elder Sister" : age === "younger" ? "Younger Sister" : "Sister",
        };
      }
      return { tamil: "Sibling", english: "Sibling" };
    }

    case "parent,parent": {
      const side = peopleMap.get(path[0].toId)?.gender === "female" ? "Maternal" : "Paternal";
      return {
        tamil: gendered(g, "Thatha", "Paati", "Grandparent"),
        english: `${side} ${gendered(g, "Grandfather", "Grandmother", "Grandparent")}`,
      };
    }

    case "child,child":
      return {
        tamil: gendered(g, "Peran", "Pethi", "Grandchild"),
        english: gendered(g, "Grandson", "Granddaughter", "Grandchild"),
      };

    case "parent,sibling":
    case "parent,parent,child": {
      const parent1 = peopleMap.get(path[0].toId);
      const ageVsParent = compareAge(target, parent1);
      if (parent1?.gender === "male") {
        if (g === "male") {
          return {
            tamil:
              ageVsParent === "older"
                ? "Periyappa"
                : ageVsParent === "younger"
                  ? "Chitappa"
                  : "Periyappa / Chitappa",
            english:
              ageVsParent === "older"
                ? "Father's Elder Brother"
                : ageVsParent === "younger"
                  ? "Father's Younger Brother"
                  : "Paternal Uncle",
          };
        }
        if (g === "female") {
          return { tamil: "Athai", english: "Paternal Aunt (Father's Sister)" };
        }
      } else if (parent1?.gender === "female") {
        if (g === "male") {
          return { tamil: "Mama", english: "Maternal Uncle (Mother's Brother)" };
        }
        if (g === "female") {
          return {
            tamil:
              ageVsParent === "older"
                ? "Periyamma"
                : ageVsParent === "younger"
                  ? "Chithi"
                  : "Periyamma / Chithi",
            english:
              ageVsParent === "older"
                ? "Mother's Elder Sister"
                : ageVsParent === "younger"
                  ? "Mother's Younger Sister"
                  : "Maternal Aunt",
          };
        }
      }
      return { tamil: "Uncle / Aunt", english: "Uncle / Aunt" };
    }

    case "parent,sibling,spouse":
    case "parent,parent,child,spouse": {
      const parent1 = peopleMap.get(path[0].toId);
      const auntOrUncle = peopleMap.get(path[path[1].relation === "sibling" ? 1 : 2].toId);
      const ageVsParent = compareAge(auntOrUncle, parent1);

      if (parent1?.gender === "male" && auntOrUncle?.gender === "male") {
        return {
          tamil:
            ageVsParent === "older"
              ? "Periyamma"
              : ageVsParent === "younger"
                ? "Chithi"
                : "Periyamma / Chithi",
          english: "Paternal Uncle's Wife",
        };
      }
      if (parent1?.gender === "male" && auntOrUncle?.gender === "female") {
        return { tamil: "Mama", english: "Paternal Aunt's Husband" };
      }
      if (parent1?.gender === "female" && auntOrUncle?.gender === "male") {
        return { tamil: "Mami", english: "Maternal Uncle's Wife" };
      }
      if (parent1?.gender === "female" && auntOrUncle?.gender === "female") {
        return {
          tamil:
            ageVsParent === "older"
              ? "Periyappa"
              : ageVsParent === "younger"
                ? "Chitappa"
                : "Periyappa / Chitappa",
          english: "Maternal Aunt's Husband",
        };
      }
      return { tamil: "Aunt / Uncle (by marriage)", english: "Aunt / Uncle (by marriage)" };
    }

    case "parent,sibling,child":
    case "parent,parent,child,child": {
      const parent1 = peopleMap.get(path[0].toId);
      const auntOrUncle = peopleMap.get(path[path[1].relation === "sibling" ? 1 : 2].toId);
      const isParallel =
        parent1?.gender && auntOrUncle?.gender && parent1.gender === auntOrUncle.gender;
      const age = compareAge(target, viewer);

      if (isParallel) {
        if (g === "male") {
          return {
            tamil: age === "older" ? "Anna" : age === "younger" ? "Thambi" : "Anna / Thambi",
            english: "Parallel Cousin (Male)",
          };
        }
        if (g === "female") {
          return {
            tamil: age === "older" ? "Akka" : age === "younger" ? "Thangai" : "Akka / Thangai",
            english: "Parallel Cousin (Female)",
          };
        }
      } else {
        if (g === "male") {
          return {
            tamil: age === "older" ? "Athaan / Machan" : "Machan",
            english: "Cross Cousin (Male)",
          };
        }
        if (g === "female") {
          return {
            tamil: age === "older" ? "Madhini / Akka" : "Madhini",
            english: "Cross Cousin (Female)",
          };
        }
      }
      return { tamil: "Cousin", english: "First Cousin" };
    }

    case "spouse,parent":
      return {
        tamil: gendered(g, "Mamanar", "Mamiyar", "Parent-in-law"),
        english: gendered(g, "Father-in-law", "Mother-in-law", "Parent-in-law"),
      };

    case "spouse,sibling":
    case "spouse,parent,child":
      return {
        tamil: gendered(g, "Machan / Kolundhanar", "Naathanaar / Madhini", "Sibling-in-law"),
        english: gendered(g, "Brother-in-law", "Sister-in-law", "Sibling-in-law"),
      };

    case "sibling,spouse":
    case "parent,child,spouse":
      return {
        tamil: gendered(g, "Athimber / Maithunan", "Anni / Madhini", "Sibling's Spouse"),
        english: gendered(g, "Brother-in-law", "Sister-in-law", "Sibling's Spouse"),
      };

    case "child,spouse":
      return {
        tamil: gendered(g, "Marumagan", "Marumagal", "Child's Spouse"),
        english: gendered(g, "Son-in-law", "Daughter-in-law", "Child-in-law"),
      };

    case "sibling,child":
    case "parent,child,child":
      return {
        tamil: gendered(g, "Marumagan", "Marumagal", "Niece / Nephew"),
        english: gendered(g, "Nephew", "Niece", "Niece / Nephew"),
      };

    case "parent,parent,parent":
      return {
        tamil: gendered(g, "Kollu Thatha", "Kollu Paati", "Great-Grandparent"),
        english: gendered(g, "Great-Grandfather", "Great-Grandmother", "Great-Grandparent"),
      };

    default: {
      // Fallback for deeper blood or in-law paths
      const hasSpouse = path.some((s) => s.relation === "spouse");
      const up = path.filter((s) => s.relation === "parent").length;
      const down = path.filter((s) => s.relation === "child").length;

      if (!hasSpouse && up === down && up > 2) {
        const degree = up - 1;
        return { tamil: `${degree}th Cousin`.replace("2th", "2nd").replace("3th", "3rd"), english: `${degree === 2 ? "2nd" : degree === 3 ? "3rd" : `${degree}th`} Cousin` };
      }

      const kind = hasSpouse ? "In-Law / Extended" : "Extended Relative";
      return {
        tamil: kind,
        english: `${kind} (${path.length} steps)`,
      };
    }
  }
}

/**
 * Resolves how `viewerId` ("Me") is related to `targetId`, prioritizing any
 * manual custom label override saved by the viewer.
 */
export function resolveRelationshipLabel(
  data: FamilyTreeData,
  viewerId: string,
  targetId: string
): ResolvedRelationship {
  const peopleMap = new Map(data.people.map((p) => [p.id, p]));
  const viewer = peopleMap.get(viewerId);
  const target = peopleMap.get(targetId);

  if (viewerId === targetId) {
    return {
      label: "Me",
      englishLabel: "Self (Center)",
      isCustom: false,
      path: [],
      side: "self",
    };
  }

  const path = findShortestPath(data, viewerId, targetId);
  const custom = data.customLabels.find(
    (c) => c.viewerId === viewerId && c.targetPersonId === targetId
  );

  if (!path) {
    return {
      label: custom?.label ?? "Unconnected",
      englishLabel: "No connection path yet",
      isCustom: Boolean(custom),
      path: null,
      side: "extended",
    };
  }

  const { tamil, english } = computeDefaultLabels(path, viewer, target, peopleMap);
  const side = inferSide(path, peopleMap);

  return {
    label: custom ? custom.label : tamil,
    englishLabel: english,
    isCustom: Boolean(custom),
    path,
    side,
  };
}
