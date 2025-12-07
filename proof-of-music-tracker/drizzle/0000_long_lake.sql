CREATE TYPE "public"."activity_category" AS ENUM('melody', 'harmony', 'lyrics', 'tempo', 'recording', 'editing', 'arrangement', 'mixing', 'mastering', 'other');--> statement-breakpoint
CREATE TYPE "public"."activity_source" AS ENUM('HUMAN_INPUT', 'AI_GENERATION', 'HYBRID_COLLABORATION', 'SYSTEM_AUTOMATION');--> statement-breakpoint
CREATE TYPE "public"."certificate_status" AS ENUM('active', 'expired', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."collaborator_role" AS ENUM('owner', 'collaborator', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."collaborator_status" AS ENUM('pending', 'accepted', 'declined', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."comment_status" AS ENUM('open', 'resolved', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."comment_type" AS ENUM('comment', 'flag');--> statement-breakpoint
CREATE TYPE "public"."compliance_status" AS ENUM('incomplete', 'pending_review', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."integration_platform" AS ENUM('suno', 'udio', 'ableton', 'logic_pro', 'fl_studio', 'reaper', 'cubase', 'studio_one');--> statement-breakpoint
CREATE TYPE "public"."integration_status" AS ENUM('connected', 'pending', 'error', 'disconnected');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('active', 'paused', 'completed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TABLE "activity_comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"activityId" integer NOT NULL,
	"sessionId" integer NOT NULL,
	"userId" integer NOT NULL,
	"body" text NOT NULL,
	"type" "comment_type" DEFAULT 'comment' NOT NULL,
	"status" "comment_status" DEFAULT 'open' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"sessionId" integer NOT NULL,
	"userId" integer NOT NULL,
	"type" varchar(100) NOT NULL,
	"source" "activity_source" NOT NULL,
	"action" varchar(100) NOT NULL,
	"category" "activity_category" NOT NULL,
	"description" text,
	"details" jsonb,
	"platform" varchar(100),
	"duration" integer,
	"eventTimestamp" timestamp NOT NULL,
	"contentHash" varchar(88),
	"signature" text,
	"nonce" varchar(32),
	"algorithm" varchar(50) DEFAULT 'ED25519',
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "certificates" (
	"id" serial PRIMARY KEY NOT NULL,
	"sessionId" integer NOT NULL,
	"userId" integer NOT NULL,
	"certificateNumber" varchar(100) NOT NULL,
	"trackTitle" varchar(255) NOT NULL,
	"artistName" varchar(255) NOT NULL,
	"genre" varchar(100),
	"humanPercentage" numeric(5, 2) NOT NULL,
	"aiPercentage" numeric(5, 2) NOT NULL,
	"contributionBreakdown" jsonb,
	"sessionHash" varchar(64) NOT NULL,
	"passLegal" boolean DEFAULT false NOT NULL,
	"certSignature" text,
	"algorithm" varchar(50) DEFAULT 'ED25519',
	"issuedAt" timestamp DEFAULT now() NOT NULL,
	"expiresAt" timestamp,
	"status" "certificate_status" DEFAULT 'active' NOT NULL,
	"proSubmitted" boolean DEFAULT false,
	"proSubmittedAt" timestamp,
	"proReference" varchar(100),
	"certificatePdfUrl" varchar(500),
	"certificateJsonUrl" varchar(500),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "certificates_certificateNumber_unique" UNIQUE("certificateNumber")
);
--> statement-breakpoint
CREATE TABLE "compliance_checklists" (
	"id" serial PRIMARY KEY NOT NULL,
	"sessionId" integer NOT NULL,
	"userId" integer NOT NULL,
	"hasHumanMelody" boolean DEFAULT false,
	"hasHumanLyrics" boolean DEFAULT false,
	"hasHumanRecording" boolean DEFAULT false,
	"hasHumanArrangement" boolean DEFAULT false,
	"hasActivityLog" boolean DEFAULT false,
	"minimumHumanPercentage" numeric(5, 2) DEFAULT '30',
	"actualHumanPercentage" numeric(5, 2) DEFAULT '0',
	"completedAt" timestamp,
	"notes" text,
	"status" "compliance_status" DEFAULT 'incomplete' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "integration_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"platform" "integration_platform" NOT NULL,
	"displayName" varchar(100) NOT NULL,
	"description" text,
	"icon" varchar(100),
	"apiEndpoint" varchar(500),
	"webhookSupported" boolean DEFAULT false,
	"requiresApiKey" boolean DEFAULT true,
	"requiresApiSecret" boolean DEFAULT false,
	"setupInstructions" text,
	"documentationUrl" varchar(500),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "integration_templates_platform_unique" UNIQUE("platform")
);
--> statement-breakpoint
CREATE TABLE "music_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"genre" varchar(100),
	"status" "session_status" DEFAULT 'active' NOT NULL,
	"startedAt" timestamp DEFAULT now() NOT NULL,
	"endedAt" timestamp,
	"humanPercentage" numeric(5, 2) DEFAULT '0',
	"aiPercentage" numeric(5, 2) DEFAULT '0',
	"totalActivities" integer DEFAULT 0,
	"humanSeedHash" varchar(64),
	"finalHash" varchar(64),
	"sessionSecret" varchar(64),
	"passLegal" boolean DEFAULT false,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session_collaborators" (
	"id" serial PRIMARY KEY NOT NULL,
	"sessionId" integer NOT NULL,
	"userId" integer NOT NULL,
	"role" "collaborator_role" NOT NULL,
	"invitedBy" integer NOT NULL,
	"invitedAt" timestamp DEFAULT now() NOT NULL,
	"acceptedAt" timestamp,
	"status" "collaborator_status" DEFAULT 'pending' NOT NULL,
	"permissions" jsonb,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_integrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"platform" "integration_platform" NOT NULL,
	"status" "integration_status" DEFAULT 'pending' NOT NULL,
	"apiKey" text,
	"apiSecret" text,
	"webhookUrl" varchar(500),
	"lastSyncedAt" timestamp,
	"errorMessage" text,
	"metadata" jsonb,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"openId" varchar(64) NOT NULL,
	"name" text,
	"email" varchar(320),
	"loginMethod" varchar(64),
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"publicKey" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"lastSignedIn" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_openId_unique" UNIQUE("openId")
);
