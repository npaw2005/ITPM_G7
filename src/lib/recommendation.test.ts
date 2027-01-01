import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearRecommendationCache,
  KNOWN_SERVICE_PACKAGES,
  recommendService,
  type RecommendationInput,
} from "@/lib/recommendation";

const input: RecommendationInput = {
  make: "Toyota",
  model: "Corolla",
  year: 2020,
  mileage: 25_000,
};

type GeminiRecommendation = {
  serviceName: string;
  explanation: string;
  nextServiceMileage: number;
};

function geminiJson(overrides: Partial<GeminiRecommendation> = {}) {
  return JSON.stringify({
    serviceName: KNOWN_SERVICE_PACKAGES[1],
    explanation: "Toyota Corolla at 25000 miles needs routine inspection.",
    nextServiceMileage: 30_000,
    ...overrides,
  });
}

function mockGeminiResponse(text: string, ok = true) {
  const request = { url: "", body: "" };
  const json = vi.fn(async () => ({
    candidates: [{ content: { parts: [{ text }] } }],
  }));
  const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    request.url = String(url);
    request.body = String(init?.body ?? "");
    return { ok, json };
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, json, request };
}

async function expectFallback(
  text: string,
  recommendationInput = input,
) {
  process.env.GEMINI_API_KEY = "test-key";
  const { fetchMock } = mockGeminiResponse(text);
  const result = await recommendService(recommendationInput);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(result.source).toBe("fallback");
  expect(result.serviceName).toBe(KNOWN_SERVICE_PACKAGES[1]);
  expect(result.syntheticDataDisclaimer).toContain("Synthetic demonstration");
  return result;
}

beforeEach(() => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  clearRecommendationCache();
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Unexpected provider request")));
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  clearRecommendationCache();
});

describe("recommendService", () => {
  it("uses deterministic fallback when the API key is missing", async () => {
    const result = await recommendService(input);
    expect(fetch).not.toHaveBeenCalled();
    expect(result.source).toBe("fallback");
    expect(result.serviceName).toBe(KNOWN_SERVICE_PACKAGES[1]);
    expect(result.nextServiceMileage).toBe(35_000);
    expect(result.syntheticDataDisclaimer).toContain("Synthetic demonstration");
  });

  it("accepts an exact approved package and defaults to the current Gemini model", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const { fetchMock, request } = mockGeminiResponse(geminiJson());

    const result = await recommendService(input);

    expect(result.source).toBe("gemini");
    expect(result.serviceName).toBe(KNOWN_SERVICE_PACKAGES[1]);
    expect(result.nextServiceMileage).toBe(30_000);
    expect(request.url).toContain("/models/gemini-3.5-flash-lite:generateContent");
    expect(request.body).toContain("use exactly one approved package name");
    for (const packageName of KNOWN_SERVICE_PACKAGES) {
      expect(request.body).toContain(packageName);
    }
    expect(request.body).toContain("vehicle make and model");
    expect(request.body).toContain("stating the current mileage");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("accepts current mileage with thousands separators", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    mockGeminiResponse(geminiJson({
      explanation: "Toyota Corolla at 40,000 miles needs a major inspection.",
      nextServiceMileage: 55_000,
    }));

    const result = await recommendService({ ...input, mileage: 40_000 });

    expect(result.source).toBe("gemini");
    expect(result.nextServiceMileage).toBe(55_000);
  });

  it("honors the configured Gemini model override", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-test-override";
    const { request } = mockGeminiResponse(geminiJson());

    const result = await recommendService(input);

    expect(result.source).toBe("gemini");
    expect(request.url).toContain("/models/gemini-test-override:generateContent");
  });

  it("falls back when Gemini returns an unapproved package", async () => {
    await expectFallback(geminiJson({
      serviceName: "Unlisted package",
      explanation: "Toyota Corolla at 25000 miles needs this unlisted package.",
    }));
  });

  it.each([
    ["vehicle", "At 25000 miles, routine inspection is due."],
    ["mileage", "Toyota Corolla needs a routine inspection."],
    ["make", "Corolla at 25000 miles needs a routine inspection."],
    ["model", "Toyota at 25000 miles needs a routine inspection."],
  ])("falls back when the explanation omits the current %s reference", async (_reference, explanation) => {
    await expectFallback(geminiJson({ explanation }));
  });

  it("falls back when Gemini returns invalid JSON", async () => {
    await expectFallback("not json");
  });

  it("falls back when the provider responds with an HTTP error", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const { fetchMock, json } = mockGeminiResponse(geminiJson(), false);

    const result = await recommendService(input);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(json).not.toHaveBeenCalled();
    expect(result.source).toBe("fallback");
    expect(result.syntheticDataDisclaimer).toContain("Synthetic demonstration");
  });

  it("falls back when the provider request throws", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const fetchMock = vi.fn().mockRejectedValue(new Error("network"));
    vi.stubGlobal("fetch", fetchMock);

    const result = await recommendService(input);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.source).toBe("fallback");
  });

  it.each([25_000, 24_000])(
    "falls back when next-service mileage %i does not advance",
    async (nextServiceMileage) => {
      await expectFallback(geminiJson({ nextServiceMileage }));
    },
  );

  it.each([null, undefined, "", "unknown", -1, 12.5, Number.NaN])(
    "rejects missing or unsupported mileage %s",
    async (mileage) => {
      await expect(recommendService({ ...input, mileage })).rejects.toThrow(
        "Mileage is missing or unsupported.",
      );
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("is deterministic for the same mileage", async () => {
    const first = await recommendService(input);
    const second = await recommendService(input);
    expect(second).toEqual(first);
  });

  it("caches a Gemini result so repeated equal inputs stay reproducible", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const { fetchMock } = mockGeminiResponse(geminiJson());

    const first = await recommendService(input);
    const second = await recommendService(input);

    expect(first.source).toBe("gemini");
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent Gemini requests for equal inputs", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const { fetchMock } = mockGeminiResponse(geminiJson());

    const [first, second] = await Promise.all([
      recommendService(input),
      recommendService(input),
    ]);

    expect(first.source).toBe("gemini");
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
