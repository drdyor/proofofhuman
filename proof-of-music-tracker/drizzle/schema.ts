import {
  pgTable,
  pgEnum,
  serial,
  varchar,
  text,
  timestamp,
  decimal,
  boolean,
  jsonb,
  integer,
} from "drizzle-orm/pg-core";

/**
 * ENUMS - PostgreSQL requires enum definitions before table definitions
 */

// User roles
export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);

// Session status
export const sessionStatusEnum = pgEnum("session_status", [
  "active",
  "paused",
  "completed",
  "archived",
]);

// Activity source
export const activitySourceEnum = pgEnum("activity_source", [
  "HUMAN_INPUT",
  "AI_GENERATION",
  "HYBRID_COLLABORATION",
  "SYSTEM_AUTOMATION",
]);

// Activity category
export const activityCategoryEnum = pgEnum("activity_category", [
  "melody",
  "harmony",
  "lyrics",
  "tempo",
  "recording",
  "editing",
  "arrangement",
  "mixing",
  "mastering",
  "other",
]);

// Collaborator role
export const collaboratorRoleEnum = pgEnum("collaborator_role", [
  "owner",
  "collaborator",
  "viewer",
]);

// Collaborator status
export const collaboratorStatusEnum = pgEnum("collaborator_status", [
  "pending",
  "accepted",
  "declined",
  "revoked",
]);

// Comment type
export const commentTypeEnum = pgEnum("comment_type", ["comment", "flag"]);

// Comment status
export const commentStatusEnum = pgEnum("comment_status", [
  "open",
  "resolved",
  "dismissed",
]);

// Integration platform
export const integrationPlatformEnum = pgEnum("integration_platform", [
  "suno",
  "udio",
  "ableton",
  "logic_pro",
  "fl_studio",
  "reaper",
  "cubase",
  "studio_one",
]);

// Integration status
export const integrationStatusEnum = pgEnum("integration_status", [
  "connected",
  "pending",
  "error",
  "disconnected",
]);

// Compliance status
export const complianceStatusEnum = pgEnum("compliance_status", [
  "incomplete",
  "pending_review",
  "approved",
  "rejected",
]);

// Certificate status
export const certificateStatusEnum = pgEnum("certificate_status", [
  "active",
  "expired",
  "revoked",
]);

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  openId: varchar("openId", { length: 64 }).unique(), // Made nullable for email/password users
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(), // Made unique for email/password login
  password: text("password"), // Hashed password for email/password auth
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: userRoleEnum("role").default("user").notNull(),
  publicKey: text("publicKey"), // Ed25519/ECDSA public key for event signing
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Music sessions - tracks individual music creation projects
 */
export const musicSessions = pgTable("music_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  genre: varchar("genre", { length: 100 }),
  status: sessionStatusEnum("status").default("active").notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  endedAt: timestamp("endedAt"),
  humanPercentage: decimal("humanPercentage", { precision: 5, scale: 2 }).default("0"),
  aiPercentage: decimal("aiPercentage", { precision: 5, scale: 2 }).default("0"),
  totalActivities: integer("totalActivities").default(0),
  // Cryptographic proof fields
  humanSeedHash: varchar("humanSeedHash", { length: 64 }), // SHA-256 hash of mandatory human seed
  finalHash: varchar("finalHash", { length: 64 }), // Final hash chain value (merkle root)
  sessionSecret: varchar("sessionSecret", { length: 64 }), // Session-specific secret for signing
  passLegal: boolean("passLegal").default(false), // Binary legal compliance status
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type MusicSession = typeof musicSessions.$inferSelect;
export type InsertMusicSession = typeof musicSessions.$inferInsert;

/**
 * Session collaborators - manages permissions for shared sessions
 * Enables collaboration and view-only access for legal review
 */
export const sessionCollaborators = pgTable("session_collaborators", {
  id: serial("id").primaryKey(),
  sessionId: integer("sessionId").notNull(),
  userId: integer("userId").notNull(),
  role: collaboratorRoleEnum("role").notNull(),
  invitedBy: integer("invitedBy").notNull(), // User ID who sent the invitation
  invitedAt: timestamp("invitedAt").defaultNow().notNull(),
  acceptedAt: timestamp("acceptedAt"),
  status: collaboratorStatusEnum("status").default("pending").notNull(),
  permissions: jsonb("permissions"), // Future: granular permissions
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type SessionCollaborator = typeof sessionCollaborators.$inferSelect;
export type InsertSessionCollaborator = typeof sessionCollaborators.$inferInsert;

/**
 * Activity comments - enables collaboration via comments and disputes/flags
 * Supports GitHub-style discussions on commits and legal review markers
 */
export const activityComments = pgTable("activity_comments", {
  id: serial("id").primaryKey(),
  activityId: integer("activityId").notNull(),
  sessionId: integer("sessionId").notNull(), // Denormalized for access control checks
  userId: integer("userId").notNull(),
  body: text("body").notNull(),
  type: commentTypeEnum("type").default("comment").notNull(),
  status: commentStatusEnum("status").default("open").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type ActivityComment = typeof activityComments.$inferSelect;
export type InsertActivityComment = typeof activityComments.$inferInsert;

/**
 * Activity logs (Events) - tracks individual human and AI actions within a session
 * Note: This table implements the PoH Event specification with cryptographic proofs
 */
export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  sessionId: integer("sessionId").notNull(),
  userId: integer("userId").notNull(),
  // Event classification
  type: varchar("type", { length: 100 }).notNull(), // Event type (e.g., HUMAN_MELODY_CREATION, AI_GENERATION_UNMODIFIED, AI_OUTPUT_SELECTION)
  source: activitySourceEnum("source").notNull(),
  action: varchar("action", { length: 100 }).notNull(), // e.g., "added_melody", "generated_harmony", "adjusted_tempo"
  category: activityCategoryEnum("category").notNull(),
  description: text("description"),
  details: jsonb("details"), // Store additional metadata as JSON (this is the event 'data' payload)
  platform: varchar("platform", { length: 100 }), // e.g., "suno", "udio", "ableton", "logic_pro", "fl_studio", "manual"
  duration: integer("duration"), // Duration in seconds if applicable
  // Cryptographic proof fields (PoH specification)
  eventTimestamp: timestamp("eventTimestamp").notNull(), // Microsecond precision client-provided timestamp
  contentHash: varchar("contentHash", { length: 88 }), // Base64 SHA-256 hash of canonical event payload
  signature: text("signature"), // User's digital signature over contentHash
  nonce: varchar("nonce", { length: 32 }), // Random nonce for replay attack prevention
  algorithm: varchar("algorithm", { length: 50 }).default("ED25519"), // Signature algorithm (ED25519, RSA-PSS-SHA256)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = typeof activityLogs.$inferInsert;

/**
 * User integrations - tracks connected platforms and API keys
 */
export const userIntegrations = pgTable("user_integrations", {
  id: serial("id").primaryKey(),
  userId: integer("userId").notNull(),
  platform: integrationPlatformEnum("platform").notNull(),
  status: integrationStatusEnum("status").default("pending").notNull(),
  apiKey: text("apiKey"), // Encrypted in production
  apiSecret: text("apiSecret"), // Encrypted in production
  webhookUrl: varchar("webhookUrl", { length: 500 }),
  lastSyncedAt: timestamp("lastSyncedAt"),
  errorMessage: text("errorMessage"),
  metadata: jsonb("metadata"), // Store platform-specific config
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type UserIntegration = typeof userIntegrations.$inferSelect;
export type InsertUserIntegration = typeof userIntegrations.$inferInsert;

/**
 * Compliance checklist - defines requirements for royalty verification
 */
export const complianceChecklists = pgTable("compliance_checklists", {
  id: serial("id").primaryKey(),
  sessionId: integer("sessionId").notNull(),
  userId: integer("userId").notNull(),

  // Core requirements
  hasHumanMelody: boolean("hasHumanMelody").default(false),
  hasHumanLyrics: boolean("hasHumanLyrics").default(false),
  hasHumanRecording: boolean("hasHumanRecording").default(false),
  hasHumanArrangement: boolean("hasHumanArrangement").default(false),
  hasActivityLog: boolean("hasActivityLog").default(false),

  // Verification requirements
  minimumHumanPercentage: decimal("minimumHumanPercentage", { precision: 5, scale: 2 }).default("30"),
  actualHumanPercentage: decimal("actualHumanPercentage", { precision: 5, scale: 2 }).default("0"),

  // Timestamps and metadata
  completedAt: timestamp("completedAt"),
  notes: text("notes"),
  status: complianceStatusEnum("status").default("incomplete").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type ComplianceChecklist = typeof complianceChecklists.$inferSelect;
export type InsertComplianceChecklist = typeof complianceChecklists.$inferInsert;

/**
 * Certificates - generated human authorship certificates for royalty purposes
 * Note: Implements PoH Certificate specification with platform cryptographic signature
 */
export const certificates = pgTable("certificates", {
  id: serial("id").primaryKey(),
  sessionId: integer("sessionId").notNull(),
  userId: integer("userId").notNull(),
  certificateNumber: varchar("certificateNumber", { length: 100 }).notNull().unique(),

  // Certificate details
  trackTitle: varchar("trackTitle", { length: 255 }).notNull(),
  artistName: varchar("artistName", { length: 255 }).notNull(),
  genre: varchar("genre", { length: 100 }),

  // Contribution breakdown
  humanPercentage: decimal("humanPercentage", { precision: 5, scale: 2 }).notNull(),
  aiPercentage: decimal("aiPercentage", { precision: 5, scale: 2 }).notNull(),

  // Breakdown by category
  contributionBreakdown: jsonb("contributionBreakdown"), // Store detailed breakdown

  // Cryptographic proof fields (PoH specification)
  sessionHash: varchar("sessionHash", { length: 64 }).notNull(), // Final session timeline hash (merkle root or chain hash)
  passLegal: boolean("passLegal").default(false).notNull(), // Binary legal compliance status (all 5 checks passed)
  certSignature: text("certSignature"), // Platform's digital signature over certificate data
  algorithm: varchar("algorithm", { length: 50 }).default("ED25519"), // Signature algorithm used by platform

  // Certificate metadata
  issuedAt: timestamp("issuedAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt"),
  status: certificateStatusEnum("status").default("active").notNull(),

  // PRO submission info
  proSubmitted: boolean("proSubmitted").default(false),
  proSubmittedAt: timestamp("proSubmittedAt"),
  proReference: varchar("proReference", { length: 100 }),

  // Files
  certificatePdfUrl: varchar("certificatePdfUrl", { length: 500 }),
  certificateJsonUrl: varchar("certificateJsonUrl", { length: 500 }),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export type Certificate = typeof certificates.$inferSelect;
export type InsertCertificate = typeof certificates.$inferInsert;

/**
 * Integration templates - pre-configured settings for each platform
 */
export const integrationTemplates = pgTable("integration_templates", {
  id: serial("id").primaryKey(),
  platform: integrationPlatformEnum("platform").notNull().unique(),

  // Platform info
  displayName: varchar("displayName", { length: 100 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 100 }),

  // Integration config
  apiEndpoint: varchar("apiEndpoint", { length: 500 }),
  webhookSupported: boolean("webhookSupported").default(false),
  requiresApiKey: boolean("requiresApiKey").default(true),
  requiresApiSecret: boolean("requiresApiSecret").default(false),

  // Instructions
  setupInstructions: text("setupInstructions"),
  documentationUrl: varchar("documentationUrl", { length: 500 }),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type IntegrationTemplate = typeof integrationTemplates.$inferSelect;
export type InsertIntegrationTemplate = typeof integrationTemplates.$inferInsert;
