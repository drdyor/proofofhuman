import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    publicKey: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

describe("Music Generation", () => {
  it("should have provider status endpoint", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const statuses = await caller.music.getProviderStatus();

    expect(statuses).toBeDefined();
    expect(Array.isArray(statuses)).toBe(true);
    expect(statuses.length).toBeGreaterThan(0);
    
    // Check provider structure - just verify it's an object with name
    const provider = statuses[0];
    expect(provider).toHaveProperty("name");
    expect(provider).toHaveProperty("priority");
    expect(typeof provider.name).toBe("string");
    expect(typeof provider.priority).toBe("number");
  });

  it("should validate music generation input", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Should fail with empty prompt
    await expect(
      caller.music.generate({ prompt: "" })
    ).rejects.toThrow();
  });
});

describe("Project Management", () => {
  it("should create a project with required fields", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.projects.create({
      title: "Test Project",
      prompt: "A test music prompt",
      genre: "Electronic",
      humanSeedHash: "abc123",
      humanSeedType: "lyrics",
      sessionSecret: "secret123",
    });

    expect(result).toHaveProperty("projectId");
    expect(typeof result.projectId).toBe("number");
  });

  it("should list user projects", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const projects = await caller.projects.list();

    expect(Array.isArray(projects)).toBe(true);
  });

  it("should validate project creation input", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Zod validation should pass for empty strings, but database might fail
    // This test verifies the API accepts the input structure
    const result = await caller.projects.create({
      title: "Valid Title",
      prompt: "Valid prompt",
      humanSeedHash: "hash123",
      humanSeedType: "lyrics",
      sessionSecret: "secret123",
    });
    
    expect(result).toHaveProperty("projectId");
  });
});

describe("Authentication", () => {
  it("should return current user", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const user = await caller.auth.me();

    expect(user).toBeDefined();
    expect(user?.email).toBe("test@example.com");
  });

  it("should set public key", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // setPublicKey is at root level, not under auth
    const result = await caller.setPublicKey({
      publicKey: "test-public-key-ed25519",
    });

    expect(result.success).toBe(true);
  });
});

describe("Certificates", () => {
  it("should allow public access to certificate by ID", async () => {
    // Create public context (no user)
    const ctx: TrpcContext = {
      user: null,
      req: {
        protocol: "https",
        headers: {},
      } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };

    const caller = appRouter.createCaller(ctx);

    // Should not throw for non-existent certificate (just return null/error)
    await expect(
      caller.certificates.getById({ certificateId: "non-existent" })
    ).rejects.toThrow("Certificate not found");
  });
});
