import { describe, expect, it } from "vitest";
import { findShortestPath, resolveRelationshipLabel } from "@/lib/kinship";
import { SEED_FAMILY_DATA } from "@/data/seedFamily";

describe("kinship engine", () => {
  it("resolves self as Me", () => {
    const res = resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "arjun");
    expect(res.label).toBe("Me");
    expect(res.path).toEqual([]);
  });

  it("resolves Tamil paternal and maternal labels accurately", () => {
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "sundar").label).toBe("Appa");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "kavitha").label).toBe("Amma");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "rajaram").label).toBe("Periyappa");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "padma").label).toBe("Periyamma");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "revathi").label).toBe("Athai");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "senthil").label).toBe("Mama");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "anitha").label).toBe("Mami");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "priya").label).toBe("Chithi");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "divya").label).toBe("Thangai");
  });

  it("resolves in-law labels through spouse", () => {
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "meera").label).toBe("Manaivi");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "rajan").label).toBe("Mamanar");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "lakshmi").label).toBe("Mamiyar");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "karthik").label).toContain("Machan");
  });

  it("prioritizes manual custom label overrides", () => {
    const res = resolveRelationshipLabel(SEED_FAMILY_DATA, "arjun", "vikram");
    expect(res.isCustom).toBe(true);
    expect(res.label).toBe("Vikram Anna");
  });

  it("flips perspective when switching viewerId", () => {
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "meera", "arjun").label).toBe("Kanavar");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "meera", "rajan").label).toBe("Appa");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "meera", "sundar").label).toBe("Mamanar");
    expect(resolveRelationshipLabel(SEED_FAMILY_DATA, "divya", "arjun").label).toBe("Anna");
  });

  it("finds shortest path through in-laws", () => {
    const path = findShortestPath(SEED_FAMILY_DATA, "arjun", "rajan");
    expect(path).not.toBeNull();
    expect(path?.map((s) => s.relation)).toEqual(["spouse", "parent"]);
  });

  it("includes sibling as part of the connection path", () => {
    const sibPath = findShortestPath(SEED_FAMILY_DATA, "arjun", "divya");
    expect(sibPath?.map((s) => s.relation)).toEqual(["sibling"]);

    const unclePath = findShortestPath(SEED_FAMILY_DATA, "arjun", "rajaram");
    expect(unclePath?.map((s) => s.relation)).toEqual(["parent", "sibling"]);

    const inLawSibPath = findShortestPath(SEED_FAMILY_DATA, "arjun", "karthik");
    expect(inLawSibPath?.map((s) => s.relation)).toEqual(["spouse", "sibling"]);
  });

  it("supports an explicit blank custom label (call by name)", () => {
    const withBlank = {
      ...SEED_FAMILY_DATA,
      customLabels: [
        ...SEED_FAMILY_DATA.customLabels,
        { id: "cl-blank", viewerId: "arjun", targetPersonId: "divya", label: "" },
      ],
    };
    const res = resolveRelationshipLabel(withBlank, "arjun", "divya");
    expect(res.isCustom).toBe(true);
    expect(res.label).toBe("");
  });
});
