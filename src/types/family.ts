export type Gender = "male" | "female" | "other";

export type UnionStatus = "married" | "partner" | "divorced";

export type ParentChildKind = "biological" | "adopted" | "step";

export interface Person {
  id: string;
  name: string;
  nickname?: string;
  gender: Gender;
  birthDate?: string;
  birthYear?: number;
  photoUrl?: string;
  location?: string;
  bio?: string;
  authUserId?: string;
}

export interface Union {
  id: string;
  partner1Id: string;
  partner2Id: string;
  status: UnionStatus;
}

export interface ParentChild {
  id: string;
  parentId: string;
  childId: string;
  unionId?: string;
  kind: ParentChildKind;
}

export interface CustomLabel {
  id: string;
  viewerId: string;
  targetPersonId: string;
  label: string;
  notes?: string;
}

export interface FamilyTreeData {
  people: Person[];
  unions: Union[];
  parentChild: ParentChild[];
  customLabels: CustomLabel[];
  defaultViewerId: string;
}

export type UserRole = "admin" | "member";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  personId: string;
  createdAt: string;
}

export type AccountRequestStatus = "pending" | "approved" | "rejected";

export interface PublicAccountRequest {
  id: string;
  name: string;
  email: string;
  personId?: string;
  note?: string;
  status: AccountRequestStatus;
  createdAt: string;
  reviewedAt?: string;
}

export interface PersonOption {
  id: string;
  name: string;
  hasAccount: boolean;
}

export type EditSuggestionType = "add_person" | "update_person" | "delete_person";
export type EditSuggestionStatus = "pending" | "approved" | "rejected";

export type RelativeRole = "parent" | "spouse" | "child" | "sibling";

export interface AddPersonPayload {
  name: string;
  gender: Gender;
  birthDate?: string;
  birthYear?: number;
  photoUrl?: string;
  anchorPersonId?: string;
  role?: RelativeRole;
  provisionalPersonId?: string;
}

export interface EditSuggestion {
  id: string;
  submittedByUserId: string;
  submittedByName: string;
  type: EditSuggestionType;
  targetPersonId?: string;
  payload: AddPersonPayload | Person | { personId: string };
  summary: string;
  status: EditSuggestionStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewNote?: string;
}
