import { afterEach, describe, expect, it, vi } from "vitest";
import { recommendService } from "@/lib/recommendation";

const input = { make: "Toyota", model: "Corolla", year: 2020, mileage: 25_000 };

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
});

describe("recommendService", () => {
  it("uses deterministic fallback when the API key is missing", async () => {
    const result = await recommendService(input);
    expect(result.source).toBe("fallback");
    expect(result.serviceName).toBe("Routine oil, filters and brake inspection");
    expect(result.nextServiceMileage).toBe(35_000);
    expect(result.syntheticDataDisclaimer).toContain("Synthetic demonstration");
  });

  it("uses Gemini JSON when the API responds successfully", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                serviceName: "Gemini inspection",
                explanation: "Based on the current mileage.",
                nextServiceMileage: 30_000,
              }),
            }],
          },
        }],
      }),
    }));

    const result = await recommendService(input);
    expect(result.source).toBe("gemini");
    expect(result.serviceName).toBe("Gemini inspection");
    expect(result.nextServiceMileage).toBe(30_000);
  });

  it("falls back when Gemini returns invalid JSON", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "not json" }] } }],
      }),
    }));

    const result = await recommendService(input);
    expect(result.source).toBe("fallback");
  });

  it("falls back when Gemini request throws", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    const result = await recommendService(input);
    expect(result.source).toBe("fallback");
  });

  it.each([null, undefined, "", "unknown", -1, 12.5, Number.NaN])(
    "rejects missing or unsupported mileage %s",
    async (mileage) => {
      await expect(recommendService({ ...input, mileage })).rejects.toThrow(
        "Mileage is missing or unsupported.",
      );
    },
  );

  it("is deterministic for the same mileage", async () => {
    const first = await recommendService(input);
    const second = await recommendService(input);
    expect(second).toEqual(first);
  });
});
