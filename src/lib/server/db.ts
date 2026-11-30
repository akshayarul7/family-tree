import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";
import { Pool } from "pg";
import { BLANK_FAMILY_DATA } from "@/data/seedFamily";
import type {
  EditSuggestion,
  FamilyTreeData,
  Gender,
  ParentChildKind,
  PublicAccountRequest,
  PublicUser,
  UnionStatus,
  UserRole,
} from "@/types/family";

export interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface StoredAccountRequest extends PublicAccountRequest {
  passwordHash: string;
}

export interface FamilyDatabase {
  tree: FamilyTreeData;
  users: StoredUser[];
  suggestions: EditSuggestion[];
  accountRequests: StoredAccountRequest[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "family-db.json");
const SECRET_PATH = path.join(DATA_DIR, ".auth-secret");
export const SESSION_COOKIE_NAME = "kudumbam_session";

let pgPool: Pool | null = null;
let pgInitialized = false;

function getPgPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: url,
      ssl: url.includes("localhost") ? false : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

async function ensurePgTables(pool: Pool): Promise<void> {
  if (pgInitialized) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      nickname TEXT,
      gender TEXT NOT NULL,
      birth_date TEXT,
      birth_year INTEGER,
      location TEXT,
      bio TEXT
    );
    ALTER TABLE people ADD COLUMN IF NOT EXISTS birth_date TEXT;
    CREATE TABLE IF NOT EXISTS unions (
      id TEXT PRIMARY KEY,
      partner1_id TEXT NOT NULL,
      partner2_id TEXT NOT NULL,
      status TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS parent_child (
      id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      union_id TEXT,
      kind TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS custom_labels (
      id TEXT PRIMARY KEY,
      viewer_id TEXT NOT NULL,
      target_person_id TEXT NOT NULL,
      label TEXT NOT NULL,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      person_id TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS account_requests (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      person_id TEXT,
      note TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );
    ALTER TABLE account_requests ADD COLUMN IF NOT EXISTS person_id TEXT;
    CREATE TABLE IF NOT EXISTS suggestions (
      id TEXT PRIMARY KEY,
      submitted_by_user_id TEXT NOT NULL,
      submitted_by_name TEXT NOT NULL,
      type TEXT NOT NULL,
      target_person_id TEXT,
      payload JSONB NOT NULL,
      summary TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      reviewed_at TEXT,
      review_note TEXT
    );
  `);

  // One-time migration from legacy kudumbam_store if normalized tables are empty
  const peopleCount = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM people");
  const usersCount = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM users");
  if (Number(peopleCount.rows[0]?.count ?? 0) === 0 && Number(usersCount.rows[0]?.count ?? 0) === 0) {
    const legacyExists = await pool.query<{ exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'kudumbam_store') AS exists"
    );
    if (legacyExists.rows[0]?.exists) {
      const legacy = await pool.query<{ data: Partial<FamilyDatabase> }>(
        "SELECT data FROM kudumbam_store WHERE id = 'main'"
      );
      if (legacy.rows.length > 0) {
        pgInitialized = true;
        await writeDbPg(pool, normalizeDb(legacy.rows[0].data));
        return;
      }
    }
  }

  pgInitialized = true;
}

function emptyDb(): FamilyDatabase {
  return {
    tree: BLANK_FAMILY_DATA,
    users: [],
    suggestions: [],
    accountRequests: [],
  };
}

function normalizeDb(parsed: Partial<FamilyDatabase>): FamilyDatabase {
  return {
    tree: parsed.tree ?? BLANK_FAMILY_DATA,
    users: parsed.users ?? [],
    suggestions: parsed.suggestions ?? [],
    accountRequests: parsed.accountRequests ?? [],
  };
}

async function readDbPg(pool: Pool): Promise<FamilyDatabase> {
  await ensurePgTables(pool);
  const [settingsRes, peopleRes, unionsRes, pcRes, labelsRes, usersRes, reqRes, sugRes] =
    await Promise.all([
      pool.query<{ value: string }>("SELECT value FROM app_settings WHERE key = 'default_viewer_id'"),
      pool.query<{
        id: string;
        name: string;
        nickname: string | null;
        gender: string;
        birth_date: string | null;
        birth_year: number | null;
        location: string | null;
        bio: string | null;
      }>("SELECT id, name, nickname, gender, birth_date, birth_year, location, bio FROM people"),
      pool.query<{ id: string; partner1_id: string; partner2_id: string; status: string }>(
        "SELECT id, partner1_id, partner2_id, status FROM unions"
      ),
      pool.query<{
        id: string;
        parent_id: string;
        child_id: string;
        union_id: string | null;
        kind: string;
      }>("SELECT id, parent_id, child_id, union_id, kind FROM parent_child"),
      pool.query<{
        id: string;
        viewer_id: string;
        target_person_id: string;
        label: string;
        notes: string | null;
      }>("SELECT id, viewer_id, target_person_id, label, notes FROM custom_labels"),
      pool.query<{
        id: string;
        email: string;
        name: string;
        role: string;
        person_id: string;
        password_hash: string;
        created_at: string;
      }>("SELECT id, email, name, role, person_id, password_hash, created_at FROM users"),
      pool.query<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
        person_id: string | null;
        note: string | null;
        status: string;
        created_at: string;
        reviewed_at: string | null;
      }>("SELECT id, name, email, password_hash, person_id, note, status, created_at, reviewed_at FROM account_requests"),
      pool.query<{
        id: string;
        submitted_by_user_id: string;
        submitted_by_name: string;
        type: string;
        target_person_id: string | null;
        payload: EditSuggestion["payload"];
        summary: string;
        status: string;
        created_at: string;
        reviewed_at: string | null;
        review_note: string | null;
      }>("SELECT id, submitted_by_user_id, submitted_by_name, type, target_person_id, payload, summary, status, created_at, reviewed_at, review_note FROM suggestions"),
    ]);

  return {
    tree: {
      defaultViewerId: settingsRes.rows[0]?.value ?? "",
      people: peopleRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        nickname: r.nickname ?? undefined,
        gender: r.gender as Gender,
        birthDate: r.birth_date ?? undefined,
        birthYear: r.birth_year ?? undefined,
        location: r.location ?? undefined,
        bio: r.bio ?? undefined,
      })),
      unions: unionsRes.rows.map((r) => ({
        id: r.id,
        partner1Id: r.partner1_id,
        partner2Id: r.partner2_id,
        status: r.status as UnionStatus,
      })),
      parentChild: pcRes.rows.map((r) => ({
        id: r.id,
        parentId: r.parent_id,
        childId: r.child_id,
        unionId: r.union_id ?? undefined,
        kind: r.kind as ParentChildKind,
      })),
      customLabels: labelsRes.rows.map((r) => ({
        id: r.id,
        viewerId: r.viewer_id,
        targetPersonId: r.target_person_id,
        label: r.label,
        notes: r.notes ?? undefined,
      })),
    },
    users: usersRes.rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role as UserRole,
      personId: r.person_id,
      passwordHash: r.password_hash,
      createdAt: r.created_at,
    })),
    accountRequests: reqRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      passwordHash: r.password_hash,
      personId: r.person_id ?? undefined,
      note: r.note ?? undefined,
      status: r.status as PublicAccountRequest["status"],
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at ?? undefined,
    })),
    suggestions: sugRes.rows.map((r) => ({
      id: r.id,
      submittedByUserId: r.submitted_by_user_id,
      submittedByName: r.submitted_by_name,
      type: r.type as EditSuggestion["type"],
      targetPersonId: r.target_person_id ?? undefined,
      payload: r.payload,
      summary: r.summary,
      status: r.status as EditSuggestion["status"],
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at ?? undefined,
      reviewNote: r.review_note ?? undefined,
    })),
  };
}

async function writeDbPg(pool: Pool, db: FamilyDatabase): Promise<void> {
  await ensurePgTables(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "TRUNCATE TABLE app_settings, people, unions, parent_child, custom_labels, users, account_requests, suggestions"
    );

    if (db.tree.defaultViewerId) {
      await client.query(
        "INSERT INTO app_settings (key, value) VALUES ('default_viewer_id', $1)",
        [db.tree.defaultViewerId]
      );
    }

    for (const p of db.tree.people) {
      await client.query(
        "INSERT INTO people (id, name, nickname, gender, birth_date, birth_year, location, bio) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        [
          p.id,
          p.name,
          p.nickname ?? null,
          p.gender,
          p.birthDate ?? null,
          p.birthYear ?? null,
          p.location ?? null,
          p.bio ?? null,
        ]
      );
    }

    for (const u of db.tree.unions) {
      await client.query(
        "INSERT INTO unions (id, partner1_id, partner2_id, status) VALUES ($1, $2, $3, $4)",
        [u.id, u.partner1Id, u.partner2Id, u.status]
      );
    }

    for (const pc of db.tree.parentChild) {
      await client.query(
        "INSERT INTO parent_child (id, parent_id, child_id, union_id, kind) VALUES ($1, $2, $3, $4, $5)",
        [pc.id, pc.parentId, pc.childId, pc.unionId ?? null, pc.kind]
      );
    }

    for (const cl of db.tree.customLabels) {
      await client.query(
        "INSERT INTO custom_labels (id, viewer_id, target_person_id, label, notes) VALUES ($1, $2, $3, $4, $5)",
        [cl.id, cl.viewerId, cl.targetPersonId, cl.label, cl.notes ?? null]
      );
    }

    for (const u of db.users) {
      await client.query(
        "INSERT INTO users (id, email, name, role, person_id, password_hash, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [u.id, u.email, u.name, u.role, u.personId, u.passwordHash, u.createdAt]
      );
    }

    for (const r of db.accountRequests) {
      await client.query(
        "INSERT INTO account_requests (id, name, email, password_hash, person_id, note, status, created_at, reviewed_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [
          r.id,
          r.name,
          r.email,
          r.passwordHash,
          r.personId ?? null,
          r.note ?? null,
          r.status,
          r.createdAt,
          r.reviewedAt ?? null,
        ]
      );
    }

    for (const s of db.suggestions) {
      await client.query(
        "INSERT INTO suggestions (id, submitted_by_user_id, submitted_by_name, type, target_person_id, payload, summary, status, created_at, reviewed_at, review_note) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11)",
        [
          s.id,
          s.submittedByUserId,
          s.submittedByName,
          s.type,
          s.targetPersonId ?? null,
          JSON.stringify(s.payload),
          s.summary,
          s.status,
          s.createdAt,
          s.reviewedAt ?? null,
          s.reviewNote ?? null,
        ]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.DATABASE_URL) {
    return crypto.createHash("sha256").update(process.env.DATABASE_URL).digest("hex");
  }
  ensureDataDir();
  if (fs.existsSync(SECRET_PATH)) {
    return fs.readFileSync(SECRET_PATH, "utf8").trim();
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_PATH, generated, "utf8");
  return generated;
}

export async function readDb(): Promise<FamilyDatabase> {
  const pool = getPgPool();
  if (pool) {
    return readDbPg(pool);
  }

  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const initial = emptyDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, "utf8");
  return normalizeDb(JSON.parse(raw) as Partial<FamilyDatabase>);
}

export async function writeDb(db: FamilyDatabase): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    await writeDbPg(pool, db);
    return;
  }

  ensureDataDir();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signSessionToken(userId: string): string {
  const secret = getAuthSecret();
  const payload = Buffer.from(
    JSON.stringify({ userId, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { userId: string } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const secret = getAuthSecret();
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      userId: string;
    };
    return decoded?.userId ? { userId: decoded.userId } : null;
  } catch {
    return null;
  }
}

export function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    personId: u.personId,
    createdAt: u.createdAt,
  };
}

export function toPublicAccountRequest(r: StoredAccountRequest): PublicAccountRequest {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    personId: r.personId,
    note: r.note,
    status: r.status,
    createdAt: r.createdAt,
    reviewedAt: r.reviewedAt,
  };
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const db = await readDb();
  const user = db.users.find((u) => u.id === verified.userId);
  return user ? toPublicUser(user) : null;
}

export function createUserRecord(params: {
  email: string;
  name: string;
  password: string;
  role: UserRole;
  personId: string;
}): StoredUser {
  return {
    id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email: params.email.trim().toLowerCase(),
    name: params.name.trim(),
    role: params.role,
    personId: params.personId,
    passwordHash: hashPassword(params.password),
    createdAt: new Date().toISOString(),
  };
}
