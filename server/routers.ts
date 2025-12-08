import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  createProject,
  getProjectById,
  getProjectsByUserId,
  updateProject,
  createTrack,
  getTrackById,
  getTracksByProjectId,
  updateTrack,
  createEditEvent,
  getEditEventsByTrackId,
  getCertificateById,
  getCertificateByProjectId,
  updateUserPublicKey,
} from "./db";
import { MusicGenerationOrchestrator } from "./_core/musicProviders";
import { EachlabsProvider } from "./_core/eachlabsProvider";
import { AudioCraftProvider } from "./_core/audioCraftProvider";
import { SunoProvider } from "./_core/sunoProvider";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";

// Initialize music generation orchestrator with available providers
const musicOrchestrator = new MusicGenerationOrchestrator([
  new EachlabsProvider(), // Priority 3 (currently the only working one)
  new AudioCraftProvider(), // Priority 2 (will work when model downloads)
  new SunoProvider(), // Priority 1 (requires cookie configuration)
]);

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: protectedProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  setPublicKey: protectedProcedure
      .input(z.object({ publicKey: z.string() }))
      .mutation(async ({ ctx, input }) => {
        await updateUserPublicKey(ctx.user.id, input.publicKey);
        return { success: true };
      }),

  // Music generation
  music: router({
    generate: protectedProcedure
      .input(z.object({
        prompt: z.string(),
        duration: z.number().optional(),
        genre: z.string().optional(),
        provider: z.enum(["auto", "suno", "audiocraft", "eachlabs"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { prompt, duration, genre, provider } = input;

        // Generate music using orchestrator or specific provider
        const result = provider && provider !== "auto"
          ? await musicOrchestrator.generateWithProvider(provider, { prompt, duration, genre })
          : await musicOrchestrator.generate({ prompt, duration, genre });

        if (!result.success) {
          throw new Error(result.error || "Music generation failed");
        }

        return {
          success: true,
          audioUrl: result.audioUrl,
          provider: result.provider,
          metadata: result.metadata,
          jobId: result.jobId,
          status: result.status,
        };
      }),

    pollJob: protectedProcedure
      .input(z.object({
        jobId: z.string(),
        provider: z.enum(["suno", "audiocraft", "eachlabs"]),
      }))
      .query(async ({ input }) => {
        const provider = musicOrchestrator["providers"].find(p => p.name === input.provider);
        if (!provider) {
          throw new Error(`Provider ${input.provider} not found`);
        }

        const result = await provider.pollJob(input.jobId);
        return result;
      }),

    getProviderStatus: protectedProcedure
      .query(async () => {
        const statuses = await musicOrchestrator.getProviderStatuses();
        return statuses;
      }),
  }),

  // Project management
  projects: router({
    create: protectedProcedure
      .input(z.object({
        title: z.string(),
        description: z.string().optional(),
        prompt: z.string(),
        genre: z.string().optional(),
        humanSeedHash: z.string(),
        humanSeedType: z.enum(["melody_midi", "lyrics", "chord_progression", "audio_recording", "arrangement_sketch"]),
        sessionSecret: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const projectId = await createProject({
          userId: ctx.user.id,
          ...input,
        });

        return { projectId };
      }),

    list: protectedProcedure
      .query(async ({ ctx }) => {
        const projects = await getProjectsByUserId(ctx.user.id);
        return projects;
      }),

    getById: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        
        if (!project) {
          throw new Error("Project not found");
        }

        // Check ownership
        if (project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        return project;
      }),

    update: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        updates: z.object({
          title: z.string().optional(),
          description: z.string().optional(),
          status: z.enum(["draft", "in_progress", "completed", "archived"]).optional(),
          finalHash: z.string().optional(),
          passLegal: z.boolean().optional(),
          humanPercentage: z.number().optional(),
        }),
      }))
      .mutation(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        await updateProject(input.projectId, input.updates);
        return { success: true };
      }),
  }),

  // Track management
  tracks: router({
    create: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        audioUrl: z.string(),
        version: z.number().optional(),
        isOriginal: z.boolean().optional(),
        duration: z.number().optional(),
        format: z.string().optional(),
        contentHash: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Verify project ownership
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        // Download audio from URL and upload to S3
        const audioResponse = await fetch(input.audioUrl);
        const audioBuffer = Buffer.from(await audioResponse.arrayBuffer());
        
        const fileKey = `projects/${input.projectId}/tracks/${nanoid()}.${input.format || "mp3"}`;
        const { url: fileUrl } = await storagePut(fileKey, audioBuffer, `audio/${input.format || "mp3"}`);

        const trackId = await createTrack({
          projectId: input.projectId,
          fileKey,
          fileUrl,
          version: input.version || 1,
          isOriginal: input.isOriginal ?? true,
          duration: input.duration,
          format: input.format,
          contentHash: input.contentHash,
        });

        return { trackId, fileUrl };
      }),

    getByProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        // Verify project ownership
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        const tracks = await getTracksByProjectId(input.projectId);
        return tracks;
      }),

    getById: protectedProcedure
      .input(z.object({ trackId: z.number() }))
      .query(async ({ ctx, input }) => {
        const track = await getTrackById(input.trackId);
        
        if (!track) {
          throw new Error("Track not found");
        }

        // Verify project ownership
        const project = await getProjectById(track.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        return track;
      }),
  }),

  // Edit events
  events: router({
    create: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        trackId: z.number().optional(),
        eventType: z.string(),
        source: z.enum(["HUMAN_INPUT", "AI_GENERATION", "HYBRID_COLLABORATION"]),
        category: z.enum(["creation", "editing", "arrangement", "mixing", "generation", "selection", "approval"]),
        action: z.string(),
        parameters: z.record(z.string(), z.any()).optional(),
        timestamp: z.date(),
        nonce: z.string(),
        contentHash: z.string(),
        signature: z.string().optional(),
        durationMs: z.number().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Verify project ownership
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        const eventId = await createEditEvent({
          ...input,
          userId: ctx.user.id,
        });

        return { eventId };
      }),

    getByTrack: protectedProcedure
      .input(z.object({ trackId: z.number() }))
      .query(async ({ ctx, input }) => {
        const track = await getTrackById(input.trackId);
        
        if (!track) {
          throw new Error("Track not found");
        }

        // Verify project ownership
        const project = await getProjectById(track.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        const events = await getEditEventsByTrackId(input.trackId);
        return events;
      }),
  }),

  // Certificates
  certificates: router({
    getById: publicProcedure
      .input(z.object({ certificateId: z.string() }))
      .query(async ({ input }) => {
        const certificate = await getCertificateById(input.certificateId);
        
        if (!certificate) {
          throw new Error("Certificate not found");
        }

        return certificate;
      }),

    getByProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        // Verify project ownership
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }

        const certificate = await getCertificateByProjectId(input.projectId);
        return certificate;
      }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({

});

export type AppRouter = typeof appRouter;
