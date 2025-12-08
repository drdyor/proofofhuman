import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, json, decimal } from "drizzle-orm/mysql-core";

/**
 * Core user table with cryptographic key support
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  publicKey: text("publicKey"), // Ed25519 public key for event signing
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Projects represent music generation sessions with mandatory human seeds
 */
export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  prompt: text("prompt").notNull(), // AI generation prompt
  genre: varchar("genre", { length: 100 }),
  
  // Cryptographic proof fields
  humanSeedHash: varchar("humanSeedHash", { length: 64 }).notNull(), // SHA-256 of mandatory human seed
  humanSeedType: mysqlEnum("humanSeedType", [
    "melody_midi",
    "lyrics",
    "chord_progression",
    "audio_recording",
    "arrangement_sketch"
  ]).notNull(),
  sessionSecret: varchar("sessionSecret", { length: 64 }).notNull(), // Secret for hash chain
  finalHash: varchar("finalHash", { length: 64 }), // Final hash of complete session
  
  // Legal compliance
  passLegal: boolean("passLegal").default(false).notNull(),
  humanPercentage: int("humanPercentage").default(0).notNull(), // 0-100
  
  // Status
  status: mysqlEnum("status", ["draft", "in_progress", "completed", "archived"]).default("draft").notNull(),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

/**
 * Audio tracks with versioning and cryptographic integrity
 */
export const audioTracks = mysqlTable("audioTracks", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  
  // Storage
  fileKey: varchar("fileKey", { length: 512 }).notNull(), // S3 key
  fileUrl: text("fileUrl").notNull(), // S3 URL
  
  // Metadata
  version: int("version").notNull().default(1), // 1 = original, 2+ = edited
  isOriginal: boolean("isOriginal").notNull().default(false),
  duration: int("duration"), // Duration in seconds
  format: varchar("format", { length: 50 }), // mp3, wav, ogg
  sampleRate: int("sampleRate"), // e.g., 44100
  bitrate: int("bitrate"), // e.g., 320
  
  // Cryptographic proof
  contentHash: varchar("contentHash", { length: 64 }), // SHA-256 of audio file
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AudioTrack = typeof audioTracks.$inferSelect;
export type InsertAudioTrack = typeof audioTracks.$inferInsert;

/**
 * Edit events with cryptographic signatures for proof of human contribution
 */
export const editEvents = mysqlTable("editEvents", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  trackId: int("trackId"), // Nullable for project-level events
  userId: int("userId").notNull(),
  
  // Event classification
  eventType: varchar("eventType", { length: 100 }).notNull(),
  source: mysqlEnum("source", ["HUMAN_INPUT", "AI_GENERATION", "HYBRID_COLLABORATION"]).notNull(),
  category: mysqlEnum("category", [
    "creation",
    "editing",
    "arrangement",
    "mixing",
    "generation",
    "selection",
    "approval"
  ]).notNull(),
  
  // Event data
  action: varchar("action", { length: 255 }).notNull(), // Human-readable description
  parameters: json("parameters").$type<Record<string, any>>(), // Action-specific parameters
  
  // Cryptographic proof
  timestamp: timestamp("timestamp").notNull(), // Client-provided timestamp
  nonce: varchar("nonce", { length: 32 }).notNull(), // Prevent replay attacks
  contentHash: varchar("contentHash", { length: 88 }).notNull(), // Base64 SHA-256 of canonical event
  signature: text("signature"), // Ed25519 signature (optional for platform-signed mode)
  algorithm: varchar("algorithm", { length: 50 }).default("ED25519"),
  
  // Metadata
  durationMs: int("durationMs"), // How long the action took
  
  createdAt: timestamp("createdAt").defaultNow().notNull(), // Server timestamp
});

export type EditEvent = typeof editEvents.$inferSelect;
export type InsertEditEvent = typeof editEvents.$inferInsert;

/**
 * Legal compliance checklist for copyright eligibility
 */
export const complianceChecks = mysqlTable("complianceChecks", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().unique(), // One checklist per project
  
  // 5 compliance checks
  hasMandatorySeed: boolean("hasMandatorySeed").default(false).notNull(),
  hasMinimumHumanPercentage: boolean("hasMinimumHumanPercentage").default(false).notNull(), // >= 30%
  hasMinimumEditTypes: boolean("hasMinimumEditTypes").default(false).notNull(), // >= 3 distinct types
  hasMinimumDuration: boolean("hasMinimumDuration").default(false).notNull(), // >= 10 minutes
  hasFinalApproval: boolean("hasFinalApproval").default(false).notNull(),
  
  // Overall status
  passAll: boolean("passAll").default(false).notNull(),
  score: int("score").default(0).notNull(), // 0-5
  
  // Metadata
  humanEventCount: int("humanEventCount").default(0).notNull(),
  aiEventCount: int("aiEventCount").default(0).notNull(),
  totalDurationMinutes: int("totalDurationMinutes").default(0).notNull(),
  distinctEditTypes: int("distinctEditTypes").default(0).notNull(),
  
  lastCheckedAt: timestamp("lastCheckedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ComplianceCheck = typeof complianceChecks.$inferSelect;
export type InsertComplianceCheck = typeof complianceChecks.$inferInsert;

/**
 * Certificates for legally-compliant projects
 */
export const certificates = mysqlTable("certificates", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  userId: int("userId").notNull(),
  
  // Certificate data
  certificateId: varchar("certificateId", { length: 64 }).notNull().unique(), // Public identifier
  sessionHash: varchar("sessionHash", { length: 64 }).notNull(), // Final hash of project
  humanPercentage: int("humanPercentage").notNull(),
  totalEvents: int("totalEvents").notNull(),
  humanEvents: int("humanEvents").notNull(),
  aiEvents: int("aiEvents").notNull(),
  
  // Legal status
  passLegal: boolean("passLegal").notNull(),
  complianceScore: int("complianceScore").notNull(), // 0-5
  
  // Platform signature
  certSignature: text("certSignature").notNull(), // Platform's Ed25519 signature
  algorithm: varchar("algorithm", { length: 50 }).default("ED25519"),
  
  // Metadata
  issuedAt: timestamp("issuedAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt"), // Optional expiration
  revokedAt: timestamp("revokedAt"), // If revoked
  revocationReason: text("revocationReason"),
});

export type Certificate = typeof certificates.$inferSelect;
export type InsertCertificate = typeof certificates.$inferInsert;

/**
 * Collaboration system for multi-user projects
 */
export const collaborators = mysqlTable("collaborators", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ["owner", "collaborator", "viewer"]).notNull(),
  invitedBy: int("invitedBy").notNull(),
  invitedAt: timestamp("invitedAt").defaultNow().notNull(),
  acceptedAt: timestamp("acceptedAt"),
});

export type Collaborator = typeof collaborators.$inferSelect;
export type InsertCollaborator = typeof collaborators.$inferInsert;
