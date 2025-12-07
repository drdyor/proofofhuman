import { eq, and, desc, asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import {
  InsertUser,
  users,
  musicSessions,
  sessionCollaborators,
  activityComments,
  activityLogs,
  userIntegrations,
  complianceChecklists,
  certificates,
  integrationTemplates,
  type MusicSession,
  type SessionCollaborator,
  type InsertSessionCollaborator,
  type ActivityComment,
  type InsertActivityComment,
  type ActivityLog,
  type UserIntegration,
  type ComplianceChecklist,
  type Certificate,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;
let _pool: pg.Pool | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
      });
      _db = drizzle(_pool);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============= USER QUERIES =============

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

    const textFields = ["name", "email", "loginMethod"] as const;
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

    await db.insert(users).values(values)
      .onConflictDoUpdate({
        target: users.openId,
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

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function createUser(user: InsertUser) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot create user: database not available");
    throw new Error("Database not available");
  }

  const result = await db.insert(users).values(user).returning();
  return result[0];
}

export async function updateUserLastSignedIn(userId: number): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot update user: database not available");
    return;
  }

  await db.update(users)
    .set({ lastSignedIn: new Date() })
    .where(eq(users.id, userId));
}

export async function updateUserOpenId(userId: number, openId: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot update user: database not available");
    return;
  }

  await db.update(users)
    .set({ openId })
    .where(eq(users.id, userId));
}

export async function updateUserPublicKey(userId: number, publicKey: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot update user: database not available");
    return;
  }

  await db.update(users)
    .set({ publicKey, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

// ============= MUSIC SESSION QUERIES =============

export async function createMusicSession(userId: number, data: {
  title: string;
  description?: string;
  genre?: string;
  humanSeedHash?: string;
  sessionSecret?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(musicSessions).values({
    userId,
    title: data.title,
    description: data.description,
    genre: data.genre,
    status: "active",
    humanSeedHash: data.humanSeedHash,
    sessionSecret: data.sessionSecret,
  });

  return result;
}

export async function getMusicSession(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(musicSessions).where(eq(musicSessions.id, sessionId)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getUserMusicSessions(userId: number, limit = 50) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(musicSessions)
    .where(eq(musicSessions.userId, userId))
    .orderBy(desc(musicSessions.createdAt))
    .limit(limit);
}

export async function updateMusicSession(sessionId: number, data: Partial<MusicSession>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(musicSessions)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(musicSessions.id, sessionId));
}

// ============= COLLABORATOR QUERIES =============

export async function addCollaborator(data: InsertSessionCollaborator) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(sessionCollaborators).values(data);
}

export async function getSessionCollaborators(sessionId: number): Promise<SessionCollaborator[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(sessionCollaborators)
    .where(eq(sessionCollaborators.sessionId, sessionId))
    .orderBy(asc(sessionCollaborators.createdAt));
}

export async function getUserCollaborations(userId: number): Promise<SessionCollaborator[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(sessionCollaborators)
    .where(and(
      eq(sessionCollaborators.userId, userId),
      eq(sessionCollaborators.status, "accepted")
    ))
    .orderBy(desc(sessionCollaborators.acceptedAt));
}

export async function updateCollaborator(collaboratorId: number, data: Partial<SessionCollaborator>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(sessionCollaborators)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(sessionCollaborators.id, collaboratorId));
}

export async function getCollaboratorById(collaboratorId: number): Promise<SessionCollaborator | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select()
    .from(sessionCollaborators)
    .where(eq(sessionCollaborators.id, collaboratorId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function removeCollaborator(collaboratorId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.delete(sessionCollaborators)
    .where(eq(sessionCollaborators.id, collaboratorId));
}

export async function hasSessionAccess(sessionId: number, userId: number): Promise<{ hasAccess: boolean; role?: string }> {
  const db = await getDb();
  if (!db) return { hasAccess: false };

  // Check if user is owner
  const session = await db.select()
    .from(musicSessions)
    .where(eq(musicSessions.id, sessionId))
    .limit(1);

  if (session.length > 0 && session[0].userId === userId) {
    return { hasAccess: true, role: 'owner' };
  }

  // Check if user is collaborator
  const collaboration = await db.select()
    .from(sessionCollaborators)
    .where(and(
      eq(sessionCollaborators.sessionId, sessionId),
      eq(sessionCollaborators.userId, userId),
      eq(sessionCollaborators.status, "accepted")
    ))
    .limit(1);

  if (collaboration.length > 0) {
    return { hasAccess: true, role: collaboration[0].role };
  }

  return { hasAccess: false };
}

// ============= COMMENT QUERIES =============

export async function addActivityComment(data: InsertActivityComment) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(activityComments).values(data);
}

export async function getCommentsForActivity(activityId: number): Promise<ActivityComment[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(activityComments)
    .where(eq(activityComments.activityId, activityId))
    .orderBy(desc(activityComments.createdAt));
}

export async function getCommentsForSession(sessionId: number, filters?: { type?: string; status?: string }): Promise<ActivityComment[]> {
  const db = await getDb();
  if (!db) return [];

  const conditions = [eq(activityComments.sessionId, sessionId)];

  if (filters?.type) {
    conditions.push(eq(activityComments.type, filters.type as any));
  }
  if (filters?.status) {
    conditions.push(eq(activityComments.status, filters.status as any));
  }

  return db.select()
    .from(activityComments)
    .where(and(...conditions))
    .orderBy(desc(activityComments.createdAt));
}

export async function updateCommentStatus(commentId: number, status: 'open' | 'resolved' | 'dismissed') {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(activityComments)
    .set({ status, updatedAt: new Date() })
    .where(eq(activityComments.id, commentId));
}

export async function getCommentById(commentId: number): Promise<ActivityComment | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select()
    .from(activityComments)
    .where(eq(activityComments.id, commentId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ============= ACTIVITY LOG QUERIES =============

export async function logActivity(data: {
  sessionId: number;
  userId: number;
  type: string;
  action: string;
  category: string;
  description?: string;
  details?: Record<string, unknown>;
  source?: string;
  duration?: number;
  // Phase 2: Cryptographic fields
  eventTimestamp?: Date;
  contentHash?: string;
  signature?: string;
  nonce?: string;
  algorithm?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(activityLogs).values({
    sessionId: data.sessionId,
    userId: data.userId,
    type: data.type,
    source: data.source as any || 'HUMAN_INPUT',
    action: data.action,
    category: data.category as any,
    description: data.description,
    details: data.details,
    platform: data.source,
    duration: data.duration,
    // Cryptographic fields
    eventTimestamp: data.eventTimestamp || new Date(),
    contentHash: data.contentHash,
    signature: data.signature,
    nonce: data.nonce,
    algorithm: data.algorithm || 'ED25519',
  });
}

export async function getSessionActivities(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(activityLogs)
    .where(eq(activityLogs.sessionId, sessionId))
    .orderBy(asc(activityLogs.createdAt));
}

export async function getActivityById(activityId: number): Promise<ActivityLog | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select()
    .from(activityLogs)
    .where(eq(activityLogs.id, activityId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getActivityStats(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const activities = await db.select().from(activityLogs)
    .where(eq(activityLogs.sessionId, sessionId));

  const humanCount = activities.filter(a => a.type === "human").length;
  const aiCount = activities.filter(a => a.type === "ai").length;
  const total = humanCount + aiCount;

  return {
    humanCount,
    aiCount,
    total,
    humanPercentage: total > 0 ? (humanCount / total) * 100 : 0,
    aiPercentage: total > 0 ? (aiCount / total) * 100 : 0,
  };
}

// ============= USER INTEGRATION QUERIES =============

export async function createUserIntegration(userId: number, data: {
  platform: string;
  apiKey?: string;
  apiSecret?: string;
  webhookUrl?: string;
  metadata?: Record<string, unknown>;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(userIntegrations).values({
    userId,
    platform: data.platform as any,
    status: "pending",
    apiKey: data.apiKey,
    apiSecret: data.apiSecret,
    webhookUrl: data.webhookUrl,
    metadata: data.metadata,
  });
}

export async function getUserIntegrations(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(userIntegrations)
    .where(eq(userIntegrations.userId, userId));
}

export async function updateUserIntegration(integrationId: number, data: Partial<UserIntegration>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(userIntegrations)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(userIntegrations.id, integrationId));
}

export async function getUserIntegration(userId: number, platform: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(userIntegrations)
    .where(and(
      eq(userIntegrations.userId, userId),
      eq(userIntegrations.platform, platform as any)
    ))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

// ============= COMPLIANCE CHECKLIST QUERIES =============

export async function createComplianceChecklist(sessionId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(complianceChecklists).values({
    sessionId,
    userId,
    status: "incomplete",
  });
}

export async function getComplianceChecklist(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(complianceChecklists)
    .where(eq(complianceChecklists.sessionId, sessionId))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function updateComplianceChecklist(checklistId: number, data: Partial<ComplianceChecklist>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(complianceChecklists)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(complianceChecklists.id, checklistId));
}

// ============= CERTIFICATE QUERIES =============

export async function createCertificate(data: {
  sessionId: number;
  userId: number;
  certificateNumber: string;
  trackTitle: string;
  artistName: string;
  genre?: string;
  humanPercentage: number;
  aiPercentage: number;
  contributionBreakdown?: Record<string, unknown>;
  certificatePdfUrl?: string;
  certificateJsonUrl?: string;
  // Phase 3: Cryptographic fields
  sessionHash?: string;
  passLegal?: boolean;
  certSignature?: string;
  algorithm?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(certificates).values({
    sessionId: data.sessionId,
    userId: data.userId,
    certificateNumber: data.certificateNumber,
    trackTitle: data.trackTitle,
    artistName: data.artistName,
    genre: data.genre,
    humanPercentage: data.humanPercentage.toString() as any,
    aiPercentage: data.aiPercentage.toString() as any,
    contributionBreakdown: data.contributionBreakdown,
    certificatePdfUrl: data.certificatePdfUrl,
    certificateJsonUrl: data.certificateJsonUrl,
    // Cryptographic fields
    sessionHash: data.sessionHash || '',
    passLegal: data.passLegal || false,
    certSignature: data.certSignature,
    algorithm: data.algorithm || 'ED25519',
    status: "active",
  });
}

export async function getUserCertificates(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(certificates)
    .where(eq(certificates.userId, userId))
    .orderBy(desc(certificates.createdAt));
}

export async function getCertificate(certificateId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(certificates)
    .where(eq(certificates.id, certificateId))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

// ============= INTEGRATION TEMPLATE QUERIES =============

export async function getIntegrationTemplates() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(integrationTemplates);
}

export async function getIntegrationTemplate(platform: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(integrationTemplates)
    .where(eq(integrationTemplates.platform, platform as any))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}
