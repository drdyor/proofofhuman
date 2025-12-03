import { 
  int, 
  mysqlEnum, 
  mysqlTable, 
  text, 
  timestamp, 
  varchar,
  decimal,
  boolean,
  json
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Music sessions - tracks individual music creation projects
 */
export const musicSessions = mysqlTable("music_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  genre: varchar("genre", { length: 100 }),
  status: mysqlEnum("status", ["active", "paused", "completed", "archived"]).default("active").notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  endedAt: timestamp("endedAt"),
  humanPercentage: decimal("humanPercentage", { precision: 5, scale: 2 }).default("0"),
  aiPercentage: decimal("aiPercentage", { precision: 5, scale: 2 }).default("0"),
  totalActivities: int("totalActivities").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MusicSession = typeof musicSessions.$inferSelect;
export type InsertMusicSession = typeof musicSessions.$inferInsert;

/**
 * Activity logs - tracks individual human and AI actions within a session
 */
export const activityLogs = mysqlTable("activity_logs", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["human", "ai"]).notNull(),
  action: varchar("action", { length: 100 }).notNull(), // e.g., "added_melody", "generated_harmony", "adjusted_tempo"
  category: mysqlEnum("category", [
    "melody",
    "harmony",
    "lyrics",
    "tempo",
    "recording",
    "editing",
    "arrangement",
    "mixing",
    "mastering",
    "other"
  ]).notNull(),
  description: text("description"),
  details: json("details"), // Store additional metadata as JSON
  source: varchar("source", { length: 100 }), // e.g., "suno", "udio", "ableton", "logic_pro", "fl_studio", "manual"
  duration: int("duration"), // Duration in seconds if applicable
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = typeof activityLogs.$inferInsert;

/**
 * User integrations - tracks connected platforms and API keys
 */
export const userIntegrations = mysqlTable("user_integrations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  platform: mysqlEnum("platform", [
    "suno",
    "udio",
    "ableton",
    "logic_pro",
    "fl_studio",
    "reaper",
    "cubase",
    "studio_one"
  ]).notNull(),
  status: mysqlEnum("status", ["connected", "pending", "error", "disconnected"]).default("pending").notNull(),
  apiKey: text("apiKey"), // Encrypted in production
  apiSecret: text("apiSecret"), // Encrypted in production
  webhookUrl: varchar("webhookUrl", { length: 500 }),
  lastSyncedAt: timestamp("lastSyncedAt"),
  errorMessage: text("errorMessage"),
  metadata: json("metadata"), // Store platform-specific config
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserIntegration = typeof userIntegrations.$inferSelect;
export type InsertUserIntegration = typeof userIntegrations.$inferInsert;

/**
 * Compliance checklist - defines requirements for royalty verification
 */
export const complianceChecklists = mysqlTable("compliance_checklists", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  userId: int("userId").notNull(),
  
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
  status: mysqlEnum("status", ["incomplete", "pending_review", "approved", "rejected"]).default("incomplete").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ComplianceChecklist = typeof complianceChecklists.$inferSelect;
export type InsertComplianceChecklist = typeof complianceChecklists.$inferInsert;

/**
 * Certificates - generated human authorship certificates for royalty purposes
 */
export const certificates = mysqlTable("certificates", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  userId: int("userId").notNull(),
  certificateNumber: varchar("certificateNumber", { length: 100 }).notNull().unique(),
  
  // Certificate details
  trackTitle: varchar("trackTitle", { length: 255 }).notNull(),
  artistName: varchar("artistName", { length: 255 }).notNull(),
  genre: varchar("genre", { length: 100 }),
  
  // Contribution breakdown
  humanPercentage: decimal("humanPercentage", { precision: 5, scale: 2 }).notNull(),
  aiPercentage: decimal("aiPercentage", { precision: 5, scale: 2 }).notNull(),
  
  // Breakdown by category
  contributionBreakdown: json("contributionBreakdown"), // Store detailed breakdown
  
  // Certificate metadata
  issuedAt: timestamp("issuedAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt"),
  status: mysqlEnum("status", ["active", "expired", "revoked"]).default("active").notNull(),
  
  // PRO submission info
  proSubmitted: boolean("proSubmitted").default(false),
  proSubmittedAt: timestamp("proSubmittedAt"),
  proReference: varchar("proReference", { length: 100 }),
  
  // Files
  certificatePdfUrl: varchar("certificatePdfUrl", { length: 500 }),
  certificateJsonUrl: varchar("certificateJsonUrl", { length: 500 }),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Certificate = typeof certificates.$inferSelect;
export type InsertCertificate = typeof certificates.$inferInsert;

/**
 * Integration templates - pre-configured settings for each platform
 */
export const integrationTemplates = mysqlTable("integration_templates", {
  id: int("id").autoincrement().primaryKey(),
  platform: mysqlEnum("platform", [
    "suno",
    "udio",
    "ableton",
    "logic_pro",
    "fl_studio",
    "reaper",
    "cubase",
    "studio_one"
  ]).notNull().unique(),
  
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
