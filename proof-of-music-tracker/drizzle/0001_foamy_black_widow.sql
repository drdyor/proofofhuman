CREATE TABLE `activity_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int NOT NULL,
	`type` enum('human','ai') NOT NULL,
	`action` varchar(100) NOT NULL,
	`category` enum('melody','harmony','lyrics','tempo','recording','editing','arrangement','mixing','mastering','other') NOT NULL,
	`description` text,
	`details` json,
	`source` varchar(100),
	`duration` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activity_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `certificates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int NOT NULL,
	`certificateNumber` varchar(100) NOT NULL,
	`trackTitle` varchar(255) NOT NULL,
	`artistName` varchar(255) NOT NULL,
	`genre` varchar(100),
	`humanPercentage` decimal(5,2) NOT NULL,
	`aiPercentage` decimal(5,2) NOT NULL,
	`contributionBreakdown` json,
	`issuedAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp,
	`status` enum('active','expired','revoked') NOT NULL DEFAULT 'active',
	`proSubmitted` boolean DEFAULT false,
	`proSubmittedAt` timestamp,
	`proReference` varchar(100),
	`certificatePdfUrl` varchar(500),
	`certificateJsonUrl` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `certificates_id` PRIMARY KEY(`id`),
	CONSTRAINT `certificates_certificateNumber_unique` UNIQUE(`certificateNumber`)
);
--> statement-breakpoint
CREATE TABLE `compliance_checklists` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int NOT NULL,
	`hasHumanMelody` boolean DEFAULT false,
	`hasHumanLyrics` boolean DEFAULT false,
	`hasHumanRecording` boolean DEFAULT false,
	`hasHumanArrangement` boolean DEFAULT false,
	`hasActivityLog` boolean DEFAULT false,
	`minimumHumanPercentage` decimal(5,2) DEFAULT '30',
	`actualHumanPercentage` decimal(5,2) DEFAULT '0',
	`completedAt` timestamp,
	`notes` text,
	`status` enum('incomplete','pending_review','approved','rejected') NOT NULL DEFAULT 'incomplete',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_checklists_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integration_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`platform` enum('suno','udio','ableton','logic_pro','fl_studio','reaper','cubase','studio_one') NOT NULL,
	`displayName` varchar(100) NOT NULL,
	`description` text,
	`icon` varchar(100),
	`apiEndpoint` varchar(500),
	`webhookSupported` boolean DEFAULT false,
	`requiresApiKey` boolean DEFAULT true,
	`requiresApiSecret` boolean DEFAULT false,
	`setupInstructions` text,
	`documentationUrl` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `integration_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `integration_templates_platform_unique` UNIQUE(`platform`)
);
--> statement-breakpoint
CREATE TABLE `music_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`genre` varchar(100),
	`status` enum('active','paused','completed','archived') NOT NULL DEFAULT 'active',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`endedAt` timestamp,
	`humanPercentage` decimal(5,2) DEFAULT '0',
	`aiPercentage` decimal(5,2) DEFAULT '0',
	`totalActivities` int DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `music_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_integrations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`platform` enum('suno','udio','ableton','logic_pro','fl_studio','reaper','cubase','studio_one') NOT NULL,
	`status` enum('connected','pending','error','disconnected') NOT NULL DEFAULT 'pending',
	`apiKey` text,
	`apiSecret` text,
	`webhookUrl` varchar(500),
	`lastSyncedAt` timestamp,
	`errorMessage` text,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_integrations_id` PRIMARY KEY(`id`)
);
