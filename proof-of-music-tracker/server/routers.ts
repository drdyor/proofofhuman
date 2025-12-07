import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { validateHumanSeed, generateSeedEvent, HumanSeedType } from "./_core/seedValidation";
import { generateSessionSecret, verifyEventSignature, appendToHashChain, finalizeSessionHash, clearChainCache, type PoHEvent } from "./_core/proofEngine";
import { calculateLegalScore, getComplianceExplanation, getContributionBreakdown } from "./_core/scoringService";
import { signCertificate, verifyCertificateSignature, type CertificateData } from "./_core/proofEngine";
import bcrypt from "bcryptjs";
import { sdk } from "./_core/sdk";
import { ONE_YEAR_MS } from "@shared/const";

export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),

    // Register user's public key (Phase 1C: Key Management)
    registerPublicKey: protectedProcedure
      .input(z.object({
        publicKey: z.string().min(1, "Public key is required"),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          await db.updateUserPublicKey(ctx.user.id, input.publicKey);
          return {
            success: true,
            message: "Public key registered successfully",
          };
        } catch (error) {
          console.error("Failed to register public key:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to register public key",
          });
        }
      }),

    // Check if user has registered a public key
    hasPublicKey: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          const user = await db.getUserById(ctx.user.id);
          return {
            hasPublicKey: !!user?.publicKey,
            publicKey: user?.publicKey,
          };
        } catch (error) {
          console.error("Failed to check public key:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to check public key",
          });
        }
      }),

    // Email/Password Login
    login: publicProcedure
      .input(z.object({
        email: z.string().email("Invalid email address"),
        password: z.string().min(1, "Password is required"),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          const user = await db.getUserByEmail(input.email);

          if (!user || !user.password) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Invalid email or password",
            });
          }

          const isValid = await bcrypt.compare(input.password, user.password);

          if (!isValid) {
            throw new TRPCError({
              code: "UNAUTHORIZED",
              message: "Invalid email or password",
            });
          }

          // Update last signed in
          await db.updateUserLastSignedIn(user.id);

          // Create session token using SDK (use user ID as openId for email/password users)
          const openId = user.openId || `email:${user.id}`;
          const token = await sdk.createSessionToken(openId, {
            name: user.name || "",
            expiresInMs: ONE_YEAR_MS,
          });
          const cookieOptions = getSessionCookieOptions(ctx.req);
          ctx.res.cookie(COOKIE_NAME, token, cookieOptions);

          return {
            success: true,
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              role: user.role,
            },
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Login error:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to login",
          });
        }
      }),

    // Email/Password Signup
    signup: publicProcedure
      .input(z.object({
        email: z.string().email("Invalid email address"),
        password: z.string().min(8, "Password must be at least 8 characters"),
        name: z.string().min(1, "Name is required"),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Check if user already exists
          const existingUser = await db.getUserByEmail(input.email);
          if (existingUser) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "User with this email already exists",
            });
          }

          // Hash password
          const hashedPassword = await bcrypt.hash(input.password, 10);

          // Create user with synthetic openId for email/password authentication
          // We'll update with the actual openId after getting the user ID
          const newUser = await db.createUser({
            email: input.email,
            password: hashedPassword,
            name: input.name,
            loginMethod: "email",
            role: "user",
            openId: null, // Will update after we have the ID
          });

          // Update user with synthetic openId
          const openId = `email:${newUser.id}`;
          await db.updateUserOpenId(newUser.id, openId);

          // Create session token
          const token = await sdk.createSessionToken(openId, {
            name: newUser.name || "",
            expiresInMs: ONE_YEAR_MS,
          });
          const cookieOptions = getSessionCookieOptions(ctx.req);
          ctx.res.cookie(COOKIE_NAME, token, cookieOptions);

          return {
            success: true,
            user: {
              id: newUser.id,
              email: newUser.email,
              name: newUser.name,
              role: newUser.role,
            },
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Signup error:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to create account",
          });
        }
      }),
  }),

  // ============= MUSIC SESSION PROCEDURES =============
  sessions: router({
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1, "Title is required"),
        description: z.string().optional(),
        genre: z.string().optional(),
        // Seed is optional - platform will auto-generate if not provided
        mandatoryHumanSeed: z.object({
          type: z.enum([
            'melody_midi',
            'lyrics',
            'chord_progression',
            'audio_recording',
            'hummed_melody',
          ]),
          data: z.string().min(1, "Seed data is required"),
          hash: z.string().min(1, "Seed hash is required"),
          metadata: z.object({
            title: z.string().optional(),
            topic: z.string().optional(),
            bars: z.number().optional(),
            duration: z.number().optional(),
            lyrics: z.string().optional(),
            chords: z.array(z.string()).optional(),
          }).optional(),
        }).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Toyota Mode: Auto-generate platform seed if not provided
          let finalSeed = input.mandatoryHumanSeed;

          if (!finalSeed) {
            // Generate simple platform seed
            const platformSeedData = Buffer.from(
              `Session: ${input.title} | User: ${ctx.user.id} | Time: ${Date.now()}`
            ).toString('base64');

            const crypto = await import('crypto');
            const seedHash = crypto.createHash('sha256')
              .update(platformSeedData)
              .digest('hex');

            finalSeed = {
              type: 'lyrics' as any,
              data: platformSeedData,
              hash: seedHash,
              metadata: {
                title: input.title,
                topic: 'Platform-generated session initialization',
              },
            };
          } else {
            // Validate user-provided seed (Ferrari mode)
            const seedValidation = validateHumanSeed({
              type: finalSeed.type as HumanSeedType,
              data: finalSeed.data,
              hash: finalSeed.hash,
              metadata: finalSeed.metadata,
            });

            if (!seedValidation.valid) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: `Invalid human seed: ${seedValidation.errors.join(', ')}`,
              });
            }
          }

          // 2. Generate session secret
          const sessionSecret = generateSessionSecret();

          // 3. Create session with seed hash
          const result = await db.createMusicSession(ctx.user.id, {
            title: input.title,
            description: input.description,
            genre: input.genre,
            humanSeedHash: finalSeed.hash,
            sessionSecret,
          });

          const sessionId = (result as any).insertId;

          // 4. Auto-log SEED_EVENT (initial contribution)
          const seedEvent = generateSeedEvent(
            {
              type: finalSeed.type as HumanSeedType,
              data: finalSeed.data,
              hash: finalSeed.hash,
              metadata: finalSeed.metadata,
            },
            sessionId,
            ctx.user.id
          );

          await db.logActivity({
            sessionId,
            userId: ctx.user.id,
            type: seedEvent.type,
            action: seedEvent.action,
            category: seedEvent.category as any,
            description: seedEvent.description,
            details: seedEvent.details,
            source: seedEvent.platform,
          });

          // 5. Return session info
          return {
            success: true,
            sessionId,
            sessionSecret, // Client needs this for event signing
            message: "Session created successfully",
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to create session:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to create music session",
          });
        }
      }),

    list: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          return await db.getUserMusicSessions(ctx.user.id);
        } catch (error) {
          console.error("Failed to list sessions:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch sessions",
          });
        }
      }),

    get: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await db.getMusicSession(input.sessionId);
          if (!session) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          // Check access: owner, collaborator, or viewer
          const access = await db.hasSessionAccess(input.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You do not have access to this session",
            });
          }

          return session;
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to get session:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch session",
          });
        }
      }),

    update: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        title: z.string().optional(),
        description: z.string().optional(),
        genre: z.string().optional(),
        status: z.enum(["active", "paused", "completed", "archived"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          const session = await db.getMusicSession(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          const { sessionId, ...updateData } = input;

          // Phase 2 & 3: If completing session, finalize hash chain and calculate compliance
          if (input.status === "completed") {
            // Fetch all events
            const events = await db.getSessionActivities(sessionId);

            // Recompute final hash from all events
            const finalHash = finalizeSessionHash(events);

            // Phase 3A: Calculate legal compliance score
            const complianceResult = calculateLegalScore(events);
            const explanation = getComplianceExplanation(complianceResult);

            // Clear cache
            clearChainCache(sessionId);

            // Add finalHash and compliance to update data
            (updateData as any).finalHash = finalHash;
            (updateData as any).passLegal = complianceResult.passesLegal;
            (updateData as any).humanPercentage = complianceResult.humanPercentage.toFixed(2);
            (updateData as any).aiPercentage = complianceResult.aiPercentage.toFixed(2);
            (updateData as any).endedAt = new Date();

            console.log(`[Session Complete] ${sessionId}:`);
            console.log(`  Final hash: ${finalHash}`);
            console.log(`  Legal compliance: ${complianceResult.passesLegal ? 'PASS' : 'FAIL'}`);
            console.log(`  Human: ${complianceResult.humanPercentage.toFixed(1)}%`);
            console.log(`  AI: ${complianceResult.aiPercentage.toFixed(1)}%`);

            await db.updateMusicSession(sessionId, updateData);

            return {
              success: true,
              finalHash,
              passLegal: complianceResult.passesLegal,
              humanPercentage: complianceResult.humanPercentage,
              aiPercentage: complianceResult.aiPercentage,
              checks: complianceResult.checks,
              explanation,
              message: complianceResult.passesLegal
                ? "Session completed - Passes legal compliance"
                : "Session completed - Does not meet legal compliance",
            };
          }

          await db.updateMusicSession(sessionId, updateData);
          return { success: true };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to update session:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to update session",
          });
        }
      }),
  }),

  // ============= COLLABORATOR PROCEDURES =============
  collaborators: router({
    // Add collaborator to session
    add: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        userEmail: z.string().email(),
        role: z.enum(["collaborator", "viewer"]),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Verify session exists and user is owner
          const session = await db.getMusicSession(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Only session owner can add collaborators",
            });
          }

          // Find user by email
          const targetUser = await db.getUserByEmail(input.userEmail);
          if (!targetUser) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "User not found with that email",
            });
          }

          // Check if already collaborator
          const existing = await db.getSessionCollaborators(input.sessionId);
          if (existing.some(c => c.userId === targetUser.id && c.status !== 'declined')) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "User is already a collaborator",
            });
          }

          // Add collaborator
          await db.addCollaborator({
            sessionId: input.sessionId,
            userId: targetUser.id,
            role: input.role,
            invitedBy: ctx.user.id,
            status: "accepted", // Auto-accept for now, can add invitation flow later
            acceptedAt: new Date(),
          });

          return {
            success: true,
            message: `Added ${targetUser.name || targetUser.email} as ${input.role}`,
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to add collaborator:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to add collaborator",
          });
        }
      }),

    // List session collaborators
    list: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          // Check access
          const access = await db.hasSessionAccess(input.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "No access to this session",
            });
          }

          const collaborators = await db.getSessionCollaborators(input.sessionId);

          // Join with user data
          const enriched = await Promise.all(
            collaborators.map(async (collab) => {
              const user = await db.getUserById(collab.userId);
              return {
                ...collab,
                userName: user?.name || "Unknown",
                userEmail: user?.email || "",
              };
            })
          );

          return enriched;
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to list collaborators:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to list collaborators",
          });
        }
      }),

    // Remove collaborator
    remove: protectedProcedure
      .input(z.object({
        collaboratorId: z.number(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Get collaborator record to find sessionId
          const collab = await db.getCollaboratorById(input.collaboratorId);

          if (!collab) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Collaborator not found",
            });
          }

          // Verify user is session owner
          const session = await db.getMusicSession(collab.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Only session owner can remove collaborators",
            });
          }

          // Cannot remove owner role
          if (collab.role === 'owner') {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Cannot remove session owner",
            });
          }

          await db.removeCollaborator(input.collaboratorId);

          return { success: true };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to remove collaborator:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to remove collaborator",
          });
        }
      }),

    // Get my collaborations (sessions I collaborate on)
    myCollaborations: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          const collaborations = await db.getUserCollaborations(ctx.user.id);

          // Join with session data
          const enriched = await Promise.all(
            collaborations.map(async (collab) => {
              const session = await db.getMusicSession(collab.sessionId);
              return {
                ...collab,
                session,
              };
            })
          );

          return enriched.filter(c => c.session !== null);
        } catch (error) {
          console.error("Failed to get collaborations:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to get collaborations",
          });
        }
      }),
  }),

  // ============= COMMENT PROCEDURES =============
  comments: router({
    // Add comment or flag to an activity
    add: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        activityId: z.number(),
        body: z.string().min(1, "Comment cannot be empty"),
        type: z.enum(["comment", "flag"]).default("comment"),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Check session access - viewers CAN leave comments/flags for legal review
          const access = await db.hasSessionAccess(input.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You do not have access to this session",
            });
          }

          await db.addActivityComment({
            activityId: input.activityId,
            sessionId: input.sessionId,
            userId: ctx.user.id,
            body: input.body,
            type: input.type,
            status: "open",
          });

          return {
            success: true,
            message: input.type === "flag" ? "Activity flagged for review" : "Comment added",
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to add comment:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to add comment",
          });
        }
      }),

    // List comments for a specific activity
    listForActivity: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        activityId: z.number(),
      }))
      .query(async ({ ctx, input }) => {
        try {
          // Check access
          const access = await db.hasSessionAccess(input.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You do not have access to this session",
            });
          }

          const comments = await db.getCommentsForActivity(input.activityId);

          // Enrich with user data
          const enriched = await Promise.all(
            comments.map(async (comment) => {
              const user = await db.getUserById(comment.userId);
              return {
                ...comment,
                userName: user?.name || "Unknown",
                userEmail: user?.email || "",
              };
            })
          );

          return enriched;
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to list comments:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to list comments",
          });
        }
      }),

    // List comments/flags for entire session (for review queue)
    listForSession: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        type: z.enum(["comment", "flag"]).optional(),
        status: z.enum(["open", "resolved", "dismissed"]).optional(),
      }))
      .query(async ({ ctx, input }) => {
        try {
          // Check access
          const access = await db.hasSessionAccess(input.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You do not have access to this session",
            });
          }

          const comments = await db.getCommentsForSession(input.sessionId, {
            type: input.type,
            status: input.status,
          });

          // Enrich with user data and activity info
          const enriched = await Promise.all(
            comments.map(async (comment) => {
              const user = await db.getUserById(comment.userId);
              const activity = await db.getActivityById(comment.activityId);
              return {
                ...comment,
                userName: user?.name || "Unknown",
                userEmail: user?.email || "",
                activityAction: activity?.action || "Unknown",
              };
            })
          );

          return enriched;
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to list session comments:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to list session comments",
          });
        }
      }),

    // Update comment status (resolve/dismiss flags)
    updateStatus: protectedProcedure
      .input(z.object({
        commentId: z.number(),
        status: z.enum(["open", "resolved", "dismissed"]),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          const comment = await db.getCommentById(input.commentId);
          if (!comment) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Comment not found",
            });
          }

          // Check access and role - only owner and collaborators can change status
          const access = await db.hasSessionAccess(comment.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You do not have access to this session",
            });
          }

          // Viewers cannot change comment status
          if (access.role === 'viewer') {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Viewers cannot change comment status",
            });
          }

          await db.updateCommentStatus(input.commentId, input.status);

          return { success: true };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to update comment status:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to update comment status",
          });
        }
      }),
  }),

  // ============= ACTIVITY LOG PROCEDURES =============
  activities: router({
    log: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        // Toyota mode: Simplified fields
        type: z.string().optional(), // Optional, will default based on source
        source: z.string().optional(), // Optional, will default to manual/human
        action: z.string(),
        category: z.enum([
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
        ]),
        description: z.string().optional(),
        details: z.record(z.string(), z.unknown()).optional(),
        platform: z.string().optional(),
        duration: z.number().optional(),
        // Phase 2: Cryptographic proof fields (OPTIONAL - platform signs if not provided)
        eventTimestamp: z.string().optional(),
        contentHash: z.string().optional(),
        signature: z.string().optional(),
        nonce: z.string().optional(),
        algorithm: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // 1. Verify session exists
          const session = await db.getMusicSession(input.sessionId);
          if (!session) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          // 2. Check access and role - viewers cannot log activities
          const access = await db.hasSessionAccess(input.sessionId, ctx.user.id);
          if (!access.hasAccess) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You do not have access to this session",
            });
          }

          // Viewers have read-only access - they cannot log activities
          if (access.role === 'viewer') {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Viewers cannot log activities. Only owners and collaborators can commit changes.",
            });
          }

          // 3. Verify session is active (not ended)
          if (session.status === "completed" || session.status === "archived") {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Cannot log events to a completed session",
            });
          }

          // 4. Determine mode: Toyota (platform signs) or Ferrari (user signs)
          const isToyotaMode = !input.signature || !input.contentHash;

          let finalEvent: any;
          let contentHash: string;

          if (isToyotaMode) {
            // TOYOTA MODE: Platform auto-signs
            const crypto = await import('crypto');

            // Default values for simplified mode
            const eventType = input.type || (input.source === 'ai' ? 'AI_GENERATION' : 'HUMAN_INPUT');
            const eventSource = input.source || 'manual';
            const eventTimestamp = new Date().toISOString();
            const nonce = nanoid();

            // Create event data for hashing
            const eventData = {
              sessionId: input.sessionId,
              userId: ctx.user.id,
              type: eventType,
              source: eventSource,
              action: input.action,
              category: input.category,
              description: input.description || '',
              platform: input.platform || 'proofofmusic',
              eventTimestamp,
              nonce,
            };

            // Generate content hash
            contentHash = crypto.createHash('sha256')
              .update(JSON.stringify(eventData))
              .digest('hex');

            // Platform signature (placeholder - could use a platform keypair)
            const signature = crypto.createHash('sha256')
              .update(contentHash + session.sessionSecret + 'platform-key')
              .digest('hex');

            finalEvent = {
              sessionId: input.sessionId,
              userId: ctx.user.id,
              type: eventType,
              action: input.action,
              category: input.category,
              description: input.description,
              details: input.details,
              source: input.platform || eventSource,
              duration: input.duration,
              eventTimestamp: new Date(eventTimestamp),
              contentHash,
              signature,
              nonce,
              algorithm: 'platform-sha256',
            };

            console.log(`[Toyota Mode] Platform-signed event for session ${input.sessionId}`);
          } else {
            // FERRARI MODE: User-signed event
            const user = await db.getUserById(ctx.user.id);
            if (!user?.publicKey) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: "User public key not registered. Please complete key setup.",
              });
            }

            // Verify event signature
            const event: PoHEvent = {
              sessionId: input.sessionId,
              userId: ctx.user.id,
              type: input.type!,
              source: input.source!,
              action: input.action,
              category: input.category as any,
              description: input.description,
              details: input.details || {},
              platform: input.platform,
              duration: input.duration,
              eventTimestamp: input.eventTimestamp!,
              contentHash: input.contentHash!,
              signature: input.signature!,
              nonce: input.nonce!,
              algorithm: input.algorithm!,
            };

            const isValid = verifyEventSignature(
              event,
              user.publicKey,
              session.sessionSecret || ""
            );

            if (!isValid) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: "Invalid event signature. Event may have been tampered with.",
              });
            }

            contentHash = input.contentHash!;
            finalEvent = {
              sessionId: input.sessionId,
              userId: ctx.user.id,
              type: input.type,
              action: input.action,
              category: input.category,
              description: input.description,
              details: input.details,
              source: input.platform,
              duration: input.duration,
              eventTimestamp: new Date(input.eventTimestamp!),
              contentHash: input.contentHash,
              signature: input.signature,
              nonce: input.nonce,
              algorithm: input.algorithm,
            };

            console.log(`[Ferrari Mode] User-signed event for session ${input.sessionId}`);
          }

          // 5. Update hash chain
          const newChainHash = appendToHashChain(input.sessionId, contentHash);
          console.log(`[Hash Chain] Session ${input.sessionId}: ${newChainHash}`);

          // 6. Store event in database
          await db.logActivity(finalEvent);

          // 7. Update session activity count and percentages
          const stats = await db.getActivityStats(input.sessionId);
          await db.updateMusicSession(input.sessionId, {
            totalActivities: stats.total,
            humanPercentage: stats.humanPercentage.toString() as any,
            aiPercentage: stats.aiPercentage.toString() as any,
          });

          return {
            success: true,
            chainHash: newChainHash,
            mode: isToyotaMode ? 'platform-signed' : 'user-signed',
            message: "Event logged and verified",
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to log activity:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to log activity",
          });
        }
      }),

    getSessionActivities: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input: { sessionId } }) => {
        try {
          const session = await db.getMusicSession(sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          return await db.getSessionActivities(sessionId);
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to get activities:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch activities",
          });
        }
      }),

    getStats: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await db.getMusicSession(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          return await db.getActivityStats(input.sessionId);
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to get stats:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch activity stats",
          });
        }
      }),
  }),

  // ============= INTEGRATION PROCEDURES =============
  integrations: router({
    list: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          return await db.getUserIntegrations(ctx.user.id);
        } catch (error) {
          console.error("Failed to list integrations:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch integrations",
          });
        }
      }),

    getTemplates: publicProcedure
      .query(async () => {
        try {
          return await db.getIntegrationTemplates();
        } catch (error) {
          console.error("Failed to get templates:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch integration templates",
          });
        }
      }),

    connect: protectedProcedure
      .input(z.object({
        platform: z.string(),
        apiKey: z.string().optional(),
        apiSecret: z.string().optional(),
        webhookUrl: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          const template = await db.getIntegrationTemplate(input.platform);
          if (!template) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Platform not supported",
            });
          }

          await db.createUserIntegration(ctx.user.id, {
            platform: input.platform,
            apiKey: input.apiKey,
            apiSecret: input.apiSecret,
            webhookUrl: input.webhookUrl,
          });

          return { success: true };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to connect integration:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to connect integration",
          });
        }
      }),

    disconnect: protectedProcedure
      .input(z.object({ integrationId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const integration = await db.getUserIntegration(ctx.user.id, "");
          if (!integration || integration.id !== input.integrationId) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Integration not found",
            });
          }

          await db.updateUserIntegration(input.integrationId, {
            status: "disconnected",
          });

          return { success: true };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to disconnect integration:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to disconnect integration",
          });
        }
      }),
  }),

  // ============= COMPLIANCE PROCEDURES =============
  compliance: router({
    getChecklist: protectedProcedure
      .input(z.object({ sessionId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const session = await db.getMusicSession(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          let checklist = await db.getComplianceChecklist(input.sessionId);
          if (!checklist) {
            await db.createComplianceChecklist(input.sessionId, ctx.user.id);
            checklist = await db.getComplianceChecklist(input.sessionId);
          }

          return checklist;
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to get compliance checklist:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch compliance checklist",
          });
        }
      }),

    updateChecklist: protectedProcedure
      .input(z.object({
        checklistId: z.number(),
        hasHumanMelody: z.boolean().optional(),
        hasHumanLyrics: z.boolean().optional(),
        hasHumanRecording: z.boolean().optional(),
        hasHumanArrangement: z.boolean().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          const { checklistId, ...updateData } = input;
          await db.updateComplianceChecklist(checklistId, updateData);
          return { success: true };
        } catch (error) {
          console.error("Failed to update compliance checklist:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to update compliance checklist",
          });
        }
      }),
  }),

  // ============= CERTIFICATE PROCEDURES =============
  certificates: router({
    generate: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        trackTitle: z.string(),
        artistName: z.string(),
        genre: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // 1. Verify session exists and belongs to user
          const session = await db.getMusicSession(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          // 2. Verify session is completed
          if (session.status !== "completed") {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Session must be completed before generating certificate",
            });
          }

          // 3. Verify session has final hash
          if (!session.finalHash) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Session has no final hash. Complete the session first.",
            });
          }

          // 4. Get session events for contribution breakdown
          const events = await db.getSessionActivities(input.sessionId);
          const complianceResult = calculateLegalScore(events);
          const contributionBreakdown = getContributionBreakdown(events);

          // 5. Generate certificate number
          const certificateNumber = `POMT-${Date.now()}-${nanoid(8)}`;

          // 6. Prepare certificate data for signing
          const issuedAt = new Date().toISOString();
          const certData: CertificateData = {
            sessionId: input.sessionId,
            sessionHash: session.finalHash,
            humanPercentage: complianceResult.humanPercentage,
            passLegal: complianceResult.passesLegal,
            issuedAt,
            trackTitle: input.trackTitle,
            artistName: input.artistName,
          };

          // 7. Sign certificate with platform key
          const certSignature = signCertificate(certData);

          // 8. Store certificate in database
          const result = await db.createCertificate({
            sessionId: input.sessionId,
            userId: ctx.user.id,
            certificateNumber,
            trackTitle: input.trackTitle,
            artistName: input.artistName,
            genre: input.genre,
            humanPercentage: complianceResult.humanPercentage,
            aiPercentage: complianceResult.aiPercentage,
            sessionHash: session.finalHash,
            passLegal: complianceResult.passesLegal,
            certSignature,
            algorithm: 'ED25519',
            contributionBreakdown: {
              human: {
                count: complianceResult.humanEventCount,
                percentage: complianceResult.humanPercentage,
              },
              ai: {
                count: complianceResult.aiEventCount,
                percentage: complianceResult.aiPercentage,
              },
              byCategory: contributionBreakdown,
            },
          });

          console.log(`[Certificate Generated] ${certificateNumber}`);
          console.log(`  Session: ${input.sessionId}`);
          console.log(`  Legal: ${complianceResult.passesLegal ? 'PASS' : 'FAIL'}`);
          console.log(`  Human: ${complianceResult.humanPercentage.toFixed(1)}%`);

          return {
            success: true,
            certificateId: (result as any).insertId,
            certificateNumber,
            humanPercentage: complianceResult.humanPercentage,
            aiPercentage: complianceResult.aiPercentage,
            passLegal: complianceResult.passesLegal,
            sessionHash: session.finalHash,
            message: complianceResult.passesLegal
              ? "Certificate generated - Legally compliant"
              : "Certificate generated - Does not meet legal compliance",
          };
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to generate certificate:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to generate certificate",
          });
        }
      }),

    list: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          return await db.getUserCertificates(ctx.user.id);
        } catch (error) {
          console.error("Failed to list certificates:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch certificates",
          });
        }
      }),

    get: protectedProcedure
      .input(z.object({ certificateId: z.number() }))
      .query(async ({ ctx, input }) => {
        try {
          const certificate = await db.getCertificate(input.certificateId);
          if (!certificate || certificate.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Certificate not found",
            });
          }
          return certificate;
        } catch (error) {
          if (error instanceof TRPCError) throw error;
          console.error("Failed to get certificate:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to fetch certificate",
          });
        }
      }),

    // Phase 3C: Public certificate verification endpoint
    verify: publicProcedure
      .input(z.object({ certificateId: z.number() }))
      .query(async ({ input }) => {
        try {
          // 1. Fetch certificate
          const certificate = await db.getCertificate(input.certificateId);
          if (!certificate) {
            return {
              isValid: false,
              issues: ['Certificate not found'],
              certificateId: input.certificateId,
            };
          }

          // 2. Fetch session and all events
          const session = await db.getMusicSession(certificate.sessionId);
          if (!session) {
            return {
              isValid: false,
              issues: ['Associated session not found'],
              certificateId: input.certificateId,
            };
          }

          const events = await db.getSessionActivities(certificate.sessionId);
          const issues: string[] = [];

          // 3. Recompute session hash from events
          let sessionHashMatches = false;
          try {
            const recomputedHash = finalizeSessionHash(events);
            sessionHashMatches = recomputedHash === certificate.sessionHash;

            if (!sessionHashMatches) {
              issues.push('Session hash mismatch - event timeline may have been tampered with');
            }
          } catch (error) {
            issues.push('Failed to recompute session hash');
            console.error('Hash recomputation error:', error);
          }

          // 4. Verify platform signature
          let signatureValid = false;
          try {
            if (certificate.certSignature) {
              const certData: CertificateData = {
                sessionId: certificate.sessionId,
                sessionHash: certificate.sessionHash,
                humanPercentage: parseFloat(certificate.humanPercentage as any),
                passLegal: certificate.passLegal,
                issuedAt: certificate.issuedAt.toISOString(),
                trackTitle: certificate.trackTitle,
                artistName: certificate.artistName,
              };

              signatureValid = verifyCertificateSignature(
                certData,
                certificate.certSignature
              );

              if (!signatureValid) {
                issues.push('Invalid platform signature - certificate may be forged');
              }
            } else {
              issues.push('Certificate has no signature');
            }
          } catch (error) {
            issues.push('Failed to verify platform signature');
            console.error('Signature verification error:', error);
          }

          // 5. Recompute legal compliance
          const complianceResult = calculateLegalScore(events);
          const complianceMatches = complianceResult.passesLegal === certificate.passLegal;

          if (!complianceMatches) {
            issues.push('Compliance status mismatch');
          }

          // 6. Determine overall validity
          const isValid = sessionHashMatches && signatureValid && issues.length === 0;

          console.log(`[Certificate Verify] ${certificate.certificateNumber}`);
          console.log(`  Valid: ${isValid}`);
          console.log(`  Hash Match: ${sessionHashMatches}`);
          console.log(`  Signature Valid: ${signatureValid}`);
          console.log(`  Issues: ${issues.length}`);

          return {
            certificateId: input.certificateId,
            certificateNumber: certificate.certificateNumber,
            isValid,
            issues,
            sessionHashMatches,
            signatureValid,
            // Certificate details
            trackTitle: certificate.trackTitle,
            artistName: certificate.artistName,
            humanPercentage: parseFloat(certificate.humanPercentage as any),
            aiPercentage: parseFloat(certificate.aiPercentage as any),
            passLegal: certificate.passLegal,
            issuedAt: certificate.issuedAt,
            sessionId: certificate.sessionId,
            // Verification details
            eventCount: events.length,
            sessionHash: certificate.sessionHash,
          };
        } catch (error) {
          console.error("Failed to verify certificate:", error);
          return {
            certificateId: input.certificateId,
            isValid: false,
            issues: ['Verification failed due to internal error'],
          };
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
