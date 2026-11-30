import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";
import { Pool } from "pg";
import { BLANK_FAMILY_DATA } from "@/data/seedFamily";
import type {
  EditSuggestion,
  FamilyTreeData,
  PublicAccountRequest,
  PublicUser,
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

async function ensurePgTable(pool: Pool): Promise<void> {
  if (pgInitialized) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS kudumbam_store (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL
    )
  `);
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

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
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
    await ensurePgTable(pool);
    const res = await pool.query<{ data: Partial<FamilyDatabase> }>(
      "SELECT data FROM kudumbam_store WHERE id = 'main'"
    );
    if (res.rows.length === 0) {
      const initial = emptyDb();
      await pool.query(
        "INSERT INTO kudumbam_store (id, data) VALUES ('main', $1::jsonb)",
        [JSON.stringify(initial)]
      );
      return initial;
    }
    return normalizeDb(res.rows[0].data);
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
    await ensurePgTable(pool);
    await pool.query(
      `INSERT INTO kudumbam_store (id, data) VALUES ('main', $1::jsonb)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [JSON.stringify(db)]
    );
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
