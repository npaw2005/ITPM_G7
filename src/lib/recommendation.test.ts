import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearRecommendationCache,
  recommendService,
} from "@/lib/recommendation";

const input = { make: "Toyota", model: "Corolla", year: 2020, mileage: 25_000 };

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  clearRecommendationCache();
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
                serviceName: "Routine oil, filters and brake inspection",
                explanation:
                  "Toyota Corolla at 25000 miles needs routine oil, filters and brake inspection.",
                nextServiceMileage: 30_000,
              }),
            }],
          },
        }],
      }),
    }));

    const result = await recommendService(input);
    expect(result.source).toBe("gemini");
    expect(result.serviceName).toBe("Routine oil, filters and brake inspection");
    expect(result.nextServiceMileage).toBe(30_000);
  });

  it("falls back when Gemini returns an unlisted package", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                serviceName: "Unlisted package A",
                explanation:
                  "Toyota Corolla at 25000 miles needs an unlisted package.",
                nextServiceMileage: 30_000,
              }),
            }],
          },
        }],
      }),
    }));

    const result = await recommendService(input);
    expect(result.source).toBe("fallback");
    expect(result.serviceName).toBe("Routine oil, filters and brake inspection");
  });

  it("falls back when the explanation is not traceable to the vehicle and mileage", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                serviceName: "Routine oil, filters and brake inspection",
                explanation: "Based on current mileage.",
                nextServiceMileage: 30_000,
              }),
            }],
          },
        }],
      }),
    }));

    const result = await recommendService(input);
    expect(result.source).toBe("fallback");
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

  it("caches a Gemini result so repeated equal inputs stay reproducible", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  serviceName: "Routine oil, filters and brake inspection",
                  explanation:
                    "Toyota Corolla at 25000 miles needs routine inspection.",
                  nextServiceMileage: 30_000,
                }),
              }],
            },
          }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  serviceName: "Major inspection: fluids, filters, brakes and battery",
                  explanation:
                    "Toyota Corolla at 25000 miles needs major inspection.",
                  nextServiceMileage: 40_000,
                }),
              }],
            },
          }],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const first = await recommendService(input);
    const second = await recommendService(input);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent Gemini requests for equal inputs", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  serviceName: "Routine oil, filters and brake inspection",
                  explanation:
                    "Toyota Corolla at 25000 miles needs routine inspection.",
                  nextServiceMileage: 30_000,
                }),
              }],
            },
          }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  serviceName: "Major inspection: fluids, filters, brakes and battery",
                  explanation:
                    "Toyota Corolla at 25000 miles needs major inspection.",
                  nextServiceMileage: 40_000,
                }),
              }],
            },
          }],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const [first, second] = await Promise.all([
      recommendService(input),
      recommendService(input),
    ]);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
