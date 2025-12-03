import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";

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
  }),

  // ============= MUSIC SESSION PROCEDURES =============
  sessions: router({
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1, "Title is required"),
        description: z.string().optional(),
        genre: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          const result = await db.createMusicSession(ctx.user.id, input);
          return { success: true, sessionId: (result as any).insertId };
        } catch (error) {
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
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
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

  // ============= ACTIVITY LOG PROCEDURES =============
  activities: router({
    log: protectedProcedure
      .input(z.object({
        sessionId: z.number(),
        type: z.enum(["human", "ai"]),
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
        source: z.string().optional(),
        duration: z.number().optional(),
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

          await db.logActivity({
            sessionId: input.sessionId,
            userId: ctx.user.id,
            type: input.type,
            action: input.action,
            category: input.category,
            description: input.description,
            details: input.details,
            source: input.source,
            duration: input.duration,
          });

          // Update session activity count and percentages
          const stats = await db.getActivityStats(input.sessionId);
          await db.updateMusicSession(input.sessionId, {
            totalActivities: stats.total,
            humanPercentage: stats.humanPercentage.toString() as any,
            aiPercentage: stats.aiPercentage.toString() as any,
          });

          return { success: true };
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
          const session = await db.getMusicSession(input.sessionId);
          if (!session || session.userId !== ctx.user.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Session not found",
            });
          }

          const stats = await db.getActivityStats(input.sessionId);
          const certificateNumber = `POMT-${Date.now()}-${nanoid(8)}`;

          const contributionBreakdown = {
            human: {
              count: stats.humanCount,
              percentage: stats.humanPercentage,
            },
            ai: {
              count: stats.aiCount,
              percentage: stats.aiPercentage,
            },
          };

          const result = await db.createCertificate({
            sessionId: input.sessionId,
            userId: ctx.user.id,
            certificateNumber,
            trackTitle: input.trackTitle,
            artistName: input.artistName,
            genre: input.genre,
            humanPercentage: stats.humanPercentage,
            aiPercentage: stats.aiPercentage,
            contributionBreakdown,
          });

          return {
            success: true,
            certificateId: (result as any).insertId,
            certificateNumber,
            humanPercentage: stats.humanPercentage,
            aiPercentage: stats.aiPercentage,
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
  }),
});

export type AppRouter = typeof appRouter;
