import type { FamilyTreeData } from "@/types/family";

export const BLANK_FAMILY_DATA: FamilyTreeData = {
  defaultViewerId: "",
  people: [],
  unions: [],
  parentChild: [],
  customLabels: [],
};

export const SEED_FAMILY_DATA: FamilyTreeData = {
  defaultViewerId: "arjun",
  people: [
    // Paternal Grandparents
    {
      id: "muthaiah",
      name: "Muthaiah Natarajan",
      gender: "male",
      birthYear: 1940,
      location: "Madurai, TN",
      bio: "Retired school principal.",
    },
    {
      id: "valliammai",
      name: "Valliammai Muthaiah",
      gender: "female",
      birthYear: 1945,
      location: "Madurai, TN",
    },

    // Maternal Grandparents
    {
      id: "subramanian",
      name: "Subramanian Iyer",
      gender: "male",
      birthYear: 1942,
      location: "Coimbatore, TN",
    },
    {
      id: "kamakshi",
      name: "Kamakshi Subramanian",
      gender: "female",
      birthYear: 1947,
      location: "Coimbatore, TN",
    },

    // Father's Generation (Paternal)
    {
      id: "rajaram",
      name: "Rajaram Muthaiah",
      gender: "male",
      birthYear: 1966,
      location: "Chennai, TN",
      bio: "Father's elder brother (Periyappa).",
    },
    {
      id: "padma",
      name: "Padma Rajaram",
      gender: "female",
      birthYear: 1970,
      location: "Chennai, TN",
    },
    {
      id: "sundar",
      name: "Sundar Muthaiah",
      gender: "male",
      birthYear: 1970,
      location: "Bengaluru, KA",
    },
    {
      id: "revathi",
      name: "Revathi Ganesan",
      gender: "female",
      birthYear: 1973,
      location: "Trichy, TN",
    },
    {
      id: "ganesan",
      name: "Ganesan Pillai",
      gender: "male",
      birthYear: 1971,
      location: "Trichy, TN",
    },

    // Mother's Generation (Maternal)
    {
      id: "kavitha",
      name: "Kavitha Sundar",
      gender: "female",
      birthYear: 1973,
      location: "Bengaluru, KA",
    },
    {
      id: "senthil",
      name: "Senthil Subramanian",
      gender: "male",
      birthYear: 1975,
      location: "Coimbatore, TN",
    },
    {
      id: "anitha",
      name: "Anitha Senthil",
      gender: "female",
      birthYear: 1978,
      location: "Coimbatore, TN",
    },
    {
      id: "priya",
      name: "Priya Subramanian",
      gender: "female",
      birthYear: 1979,
      location: "Hyderabad, TS",
    },

    // Viewer's Generation
    {
      id: "arjun",
      name: "Arjun Sundar",
      nickname: "Arjun",
      gender: "male",
      birthYear: 1998,
      location: "San Francisco, CA",
      bio: "Building the family tree app!",
    },
    {
      id: "divya",
      name: "Divya Sundar",
      gender: "female",
      birthYear: 2001,
      location: "Bengaluru, KA",
    },
    {
      id: "vikram",
      name: "Vikram Rajaram",
      gender: "male",
      birthYear: 1995,
      location: "Chennai, TN",
    },
    {
      id: "harish",
      name: "Harish Ganesan",
      gender: "male",
      birthYear: 1999,
      location: "Trichy, TN",
    },
    {
      id: "nithya",
      name: "Nithya Senthil",
      gender: "female",
      birthYear: 2002,
      location: "Coimbatore, TN",
    },

    // Spouse & In-Law Branch (Collapsible by default!)
    {
      id: "meera",
      name: "Meera Arjun",
      gender: "female",
      birthYear: 1999,
      location: "San Francisco, CA",
    },
    {
      id: "rajan",
      name: "Rajan Venkat",
      gender: "male",
      birthYear: 1969,
      location: "Madurai, TN",
      bio: "Meera's father (Mamanar).",
    },
    {
      id: "lakshmi",
      name: "Lakshmi Rajan",
      gender: "female",
      birthYear: 1972,
      location: "Madurai, TN",
      bio: "Meera's mother (Mamiyar).",
    },
    {
      id: "karthik",
      name: "Karthik Rajan",
      gender: "male",
      birthYear: 2002,
      location: "Chennai, TN",
      bio: "Meera's younger brother (Machan).",
    },
  ],

  unions: [
    { id: "u-pat-gp", partner1Id: "muthaiah", partner2Id: "valliammai", status: "married" },
    { id: "u-mat-gp", partner1Id: "subramanian", partner2Id: "kamakshi", status: "married" },
    { id: "u-periyappa", partner1Id: "rajaram", partner2Id: "padma", status: "married" },
    { id: "u-parents", partner1Id: "sundar", partner2Id: "kavitha", status: "married" },
    { id: "u-athai", partner1Id: "revathi", partner2Id: "ganesan", status: "married" },
    { id: "u-mama", partner1Id: "senthil", partner2Id: "anitha", status: "married" },
    { id: "u-me", partner1Id: "arjun", partner2Id: "meera", status: "married" },
    { id: "u-inlaws", partner1Id: "rajan", partner2Id: "lakshmi", status: "married" },
  ],

  parentChild: [
    // Paternal Grandparents -> Rajaram, Sundar, Revathi
    { id: "pc-1", parentId: "muthaiah", childId: "rajaram", unionId: "u-pat-gp", kind: "biological" },
    { id: "pc-2", parentId: "valliammai", childId: "rajaram", unionId: "u-pat-gp", kind: "biological" },
    { id: "pc-3", parentId: "muthaiah", childId: "sundar", unionId: "u-pat-gp", kind: "biological" },
    { id: "pc-4", parentId: "valliammai", childId: "sundar", unionId: "u-pat-gp", kind: "biological" },
    { id: "pc-5", parentId: "muthaiah", childId: "revathi", unionId: "u-pat-gp", kind: "biological" },
    { id: "pc-6", parentId: "valliammai", childId: "revathi", unionId: "u-pat-gp", kind: "biological" },

    // Maternal Grandparents -> Kavitha, Senthil, Priya
    { id: "pc-7", parentId: "subramanian", childId: "kavitha", unionId: "u-mat-gp", kind: "biological" },
    { id: "pc-8", parentId: "kamakshi", childId: "kavitha", unionId: "u-mat-gp", kind: "biological" },
    { id: "pc-9", parentId: "subramanian", childId: "senthil", unionId: "u-mat-gp", kind: "biological" },
    { id: "pc-10", parentId: "kamakshi", childId: "senthil", unionId: "u-mat-gp", kind: "biological" },
    { id: "pc-11", parentId: "subramanian", childId: "priya", unionId: "u-mat-gp", kind: "biological" },
    { id: "pc-12", parentId: "kamakshi", childId: "priya", unionId: "u-mat-gp", kind: "biological" },

    // Parents -> Arjun, Divya
    { id: "pc-13", parentId: "sundar", childId: "arjun", unionId: "u-parents", kind: "biological" },
    { id: "pc-14", parentId: "kavitha", childId: "arjun", unionId: "u-parents", kind: "biological" },
    { id: "pc-15", parentId: "sundar", childId: "divya", unionId: "u-parents", kind: "biological" },
    { id: "pc-16", parentId: "kavitha", childId: "divya", unionId: "u-parents", kind: "biological" },

    // Cousins
    { id: "pc-17", parentId: "rajaram", childId: "vikram", unionId: "u-periyappa", kind: "biological" },
    { id: "pc-18", parentId: "padma", childId: "vikram", unionId: "u-periyappa", kind: "biological" },
    { id: "pc-19", parentId: "revathi", childId: "harish", unionId: "u-athai", kind: "biological" },
    { id: "pc-20", parentId: "ganesan", childId: "harish", unionId: "u-athai", kind: "biological" },
    { id: "pc-21", parentId: "senthil", childId: "nithya", unionId: "u-mama", kind: "biological" },
    { id: "pc-22", parentId: "anitha", childId: "nithya", unionId: "u-mama", kind: "biological" },

    // In-Laws -> Meera, Karthik
    { id: "pc-23", parentId: "rajan", childId: "meera", unionId: "u-inlaws", kind: "biological" },
    { id: "pc-24", parentId: "lakshmi", childId: "meera", unionId: "u-inlaws", kind: "biological" },
    { id: "pc-25", parentId: "rajan", childId: "karthik", unionId: "u-inlaws", kind: "biological" },
    { id: "pc-26", parentId: "lakshmi", childId: "karthik", unionId: "u-inlaws", kind: "biological" },
  ],

  customLabels: [
    {
      id: "cl-1",
      viewerId: "arjun",
      targetPersonId: "vikram",
      label: "Vikram Anna",
      notes: "Always called him Vikram Anna growing up.",
    },
  ],
};
