CREATE TABLE `audioTracks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`fileKey` varchar(512) NOT NULL,
	`fileUrl` text NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`isOriginal` boolean NOT NULL DEFAULT false,
	`duration` int,
	`format` varchar(50),
	`sampleRate` int,
	`bitrate` int,
	`contentHash` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audioTracks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `certificates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`userId` int NOT NULL,
	`certificateId` varchar(64) NOT NULL,
	`sessionHash` varchar(64) NOT NULL,
	`humanPercentage` int NOT NULL,
	`totalEvents` int NOT NULL,
	`humanEvents` int NOT NULL,
	`aiEvents` int NOT NULL,
	`passLegal` boolean NOT NULL,
	`complianceScore` int NOT NULL,
	`certSignature` text NOT NULL,
	`algorithm` varchar(50) DEFAULT 'ED25519',
	`issuedAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp,
	`revokedAt` timestamp,
	`revocationReason` text,
	CONSTRAINT `certificates_id` PRIMARY KEY(`id`),
	CONSTRAINT `certificates_certificateId_unique` UNIQUE(`certificateId`)
);
--> statement-breakpoint
CREATE TABLE `collaborators` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`userId` int NOT NULL,
	`role` enum('owner','collaborator','viewer') NOT NULL,
	`invitedBy` int NOT NULL,
	`invitedAt` timestamp NOT NULL DEFAULT (now()),
	`acceptedAt` timestamp,
	CONSTRAINT `collaborators_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `complianceChecks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`hasMandatorySeed` boolean NOT NULL DEFAULT false,
	`hasMinimumHumanPercentage` boolean NOT NULL DEFAULT false,
	`hasMinimumEditTypes` boolean NOT NULL DEFAULT false,
	`hasMinimumDuration` boolean NOT NULL DEFAULT false,
	`hasFinalApproval` boolean NOT NULL DEFAULT false,
	`passAll` boolean NOT NULL DEFAULT false,
	`score` int NOT NULL DEFAULT 0,
	`humanEventCount` int NOT NULL DEFAULT 0,
	`aiEventCount` int NOT NULL DEFAULT 0,
	`totalDurationMinutes` int NOT NULL DEFAULT 0,
	`distinctEditTypes` int NOT NULL DEFAULT 0,
	`lastCheckedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `complianceChecks_id` PRIMARY KEY(`id`),
	CONSTRAINT `complianceChecks_projectId_unique` UNIQUE(`projectId`)
);
--> statement-breakpoint
CREATE TABLE `editEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`trackId` int,
	`userId` int NOT NULL,
	`eventType` varchar(100) NOT NULL,
	`source` enum('HUMAN_INPUT','AI_GENERATION','HYBRID_COLLABORATION') NOT NULL,
	`category` enum('creation','editing','arrangement','mixing','generation','selection','approval') NOT NULL,
	`action` varchar(255) NOT NULL,
	`parameters` json,
	`timestamp` timestamp NOT NULL,
	`nonce` varchar(32) NOT NULL,
	`contentHash` varchar(88) NOT NULL,
	`signature` text,
	`algorithm` varchar(50) DEFAULT 'ED25519',
	`durationMs` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `editEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`prompt` text NOT NULL,
	`genre` varchar(100),
	`humanSeedHash` varchar(64) NOT NULL,
	`humanSeedType` enum('melody_midi','lyrics','chord_progression','audio_recording','arrangement_sketch') NOT NULL,
	`sessionSecret` varchar(64) NOT NULL,
	`finalHash` varchar(64),
	`passLegal` boolean NOT NULL DEFAULT false,
	`humanPercentage` int NOT NULL DEFAULT 0,
	`status` enum('draft','in_progress','completed','archived') NOT NULL DEFAULT 'draft',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`completedAt` timestamp,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`name` text,
	`email` varchar(320),
	`loginMethod` varchar(64),
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`publicKey` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`)
);
