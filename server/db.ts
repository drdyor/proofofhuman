import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, 
  users, 
  projects, 
  audioTracks, 
  editEvents, 
  certificates,
  InsertProject,
  InsertAudioTrack,
  InsertEditEvent,
  InsertCertificate
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod", "publicKey"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function updateUserPublicKey(userId: number, publicKey: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(users).set({ publicKey }).where(eq(users.id, userId));
}

// ============================================================================
// Project Management
// ============================================================================

export async function createProject(project: InsertProject) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(projects).values(project);
  return result[0].insertId;
}

export async function getProjectById(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getProjectsByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(projects).where(eq(projects.userId, userId)).orderBy(desc(projects.createdAt));
}

export async function updateProject(projectId: number, updates: Partial<InsertProject>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(projects).set(updates).where(eq(projects.id, projectId));
}

// ============================================================================
// Track Management
// ============================================================================

export async function createTrack(track: InsertAudioTrack) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(audioTracks).values(track);
  return result[0].insertId;
}

export async function getTrackById(trackId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(audioTracks).where(eq(audioTracks.id, trackId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getTracksByProjectId(projectId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(audioTracks).where(eq(audioTracks.projectId, projectId)).orderBy(desc(audioTracks.createdAt));
}

export async function updateTrack(trackId: number, updates: Partial<InsertAudioTrack>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(audioTracks).set(updates).where(eq(audioTracks.id, trackId));
}

// ============================================================================
// Edit Event Management
// ============================================================================

export async function createEditEvent(event: InsertEditEvent) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(editEvents).values(event);
  return result[0].insertId;
}

export async function getEditEventsByTrackId(trackId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(editEvents).where(eq(editEvents.trackId, trackId)).orderBy(editEvents.timestamp);
}

export async function getEditEventCount(trackId: number) {
  const db = await getDb();
  if (!db) return 0;

  const events = await db.select().from(editEvents).where(eq(editEvents.trackId, trackId));
  return events.length;
}

// ============================================================================
// Certificate Management
// ============================================================================

export async function createCertificate(certificate: InsertCertificate) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(certificates).values(certificate);
  return result[0].insertId;
}

export async function getCertificateById(certificateId: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(certificates).where(eq(certificates.certificateId, certificateId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getCertificateByProjectId(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(certificates).where(eq(certificates.projectId, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}
