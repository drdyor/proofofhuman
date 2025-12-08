import { describe, expect, it } from "vitest";
import { validateApiKey } from "./_core/eachlabsApi";

describe("Eachlabs API Integration", () => {
  it("should validate API key successfully", async () => {
    const isValid = await validateApiKey();
    expect(isValid).toBe(true);
  }, 15000); // 15 second timeout for API call
});
