export type RecommendationInput = {
  make: string;
  model: string;
  year: number;
  mileage: number | string | null | undefined;
};

export type Recommendation = {
  source: "gemini" | "fallback";
  serviceName: string;
  explanation: string;
  nextServiceMileage: number;
  syntheticDataDisclaimer: string;
};

const DISCLAIMER =
  "Synthetic demonstration output only. Verify recommendations with a qualified mechanic.";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const KNOWN_SERVICE_PACKAGES = [
  "Initial inspection and oil/service check",
  "Routine oil, filters and brake inspection",
  "Major inspection: fluids, filters, brakes and battery",
  "High-mileage service: fluids, brakes, belts, battery and suspension",
] as const;

const geminiRecommendationCache = new Map<string, Recommendation>();
const inFlightGeminiRequests = new Map<string, Promise<Recommendation | null>>();

export function clearRecommendationCache() {
  geminiRecommendationCache.clear();
  inFlightGeminiRequests.clear();
}

function cacheKey(input: RecommendationInput) {
  return JSON.stringify([
    input.make.trim().toLowerCase(),
    input.model.trim().toLowerCase(),
    input.year,
    input.mileage,
  ]);
}

function normalizeMileage(value: RecommendationInput["mileage"]) {
  if (value === null || value === undefined || value === "") return null;
  const mileage = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(mileage) || !Number.isInteger(mileage) || mileage < 0) {
    return null;
  }
  return mileage;
}

function fallbackRecommendation(mileage: number): Recommendation {
  let serviceName: string;
  let explanation: string;
  let intervalMiles: number;

  if (mileage <= 10_000) {
    serviceName = "Initial inspection and oil/service check";
    explanation =
      "At this mileage, check engine oil, fluid levels, tyres, brakes and warning lights.";
    intervalMiles = 10_000;
  } else if (mileage <= 30_000) {
    serviceName = "Routine oil, filters and brake inspection";
    explanation =
      "At this mileage, inspect engine oil, air/cabin filters, brakes and fluid levels.";
    intervalMiles = 10_000;
  } else if (mileage <= 60_000) {
    serviceName = "Major inspection: fluids, filters, brakes and battery";
    explanation =
      "At this mileage, inspect fluids, filters, brakes, battery, belts and tyre condition.";
    intervalMiles = 15_000;
  } else {
    serviceName = "High-mileage service: fluids, brakes, belts, battery and suspension";
    explanation =
      "At high mileage, inspect fluids, brakes, belts, battery, suspension and wear-prone components.";
    intervalMiles = 15_000;
  }

  return {
    source: "fallback",
    serviceName,
    explanation,
    nextServiceMileage: mileage + intervalMiles,
    syntheticDataDisclaimer: DISCLAIMER,
  };
}

function explanationIncludesMileage(explanation: string, mileage: number) {
  const mentions = explanation.match(/\b(?:\d{1,3}(?:,\d{3})+|\d+)\b/g) ?? [];
  return mentions.some((mention) => Number(mention.replace(/,/g, "")) === mileage);
}

function parseGeminiRecommendation(
  text: string,
  input: RecommendationInput,
): Omit<Recommendation, "source" | "syntheticDataDisclaimer"> | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const value = JSON.parse(cleaned) as Record<string, unknown>;
    if (
      typeof value.serviceName !== "string" ||
      value.serviceName.trim().length === 0 ||
      typeof value.explanation !== "string" ||
      value.explanation.trim().length === 0 ||
      typeof value.nextServiceMileage !== "number" ||
      !Number.isFinite(value.nextServiceMileage)
    ) {
      return null;
    }
    const serviceName = value.serviceName.trim();
    const explanation = value.explanation.trim();
    const mileage = normalizeMileage(input.mileage);
    const make = input.make.trim();
    const model = input.model.trim();
    if (
      !KNOWN_SERVICE_PACKAGES.includes(serviceName as (typeof KNOWN_SERVICE_PACKAGES)[number]) ||
      mileage === null ||
      !explanationIncludesMileage(explanation, mileage) ||
      !explanation.toLowerCase().includes(make.toLowerCase()) ||
      !explanation.toLowerCase().includes(model.toLowerCase())
    ) {
      return null;
    }
    return {
      serviceName,
      explanation,
      nextServiceMileage: Math.round(value.nextServiceMileage),
    };
  } catch {
    return null;
  }
}

async function getGeminiRecommendation(input: RecommendationInput): Promise<Recommendation | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") return null;

  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const key = cacheKey(input);
  const cached = geminiRecommendationCache.get(key);
  if (cached) return cached;
  const inFlight = inFlightGeminiRequests.get(key);
  if (inFlight) return inFlight;
  const prompt = [
    "Return one JSON object only, with keys serviceName, explanation, nextServiceMileage.",
    "serviceName: use exactly one approved package name from this list:",
    ...KNOWN_SERVICE_PACKAGES.map((packageName) => `- ${packageName}`),
    "Do not rename, combine, or invent a service package.",
    "explanation: explain why it fits, naming the vehicle make and model and stating the current mileage.",
    "Write the current mileage as digits; thousands separators are optional.",
    "nextServiceMileage: integer mileage when the next service should be considered.",
    "Do not include markdown or extra text.",
    `Vehicle: ${input.make} ${input.model} ${input.year}.`,
    `Current mileage: ${input.mileage}.`,
  ].join("\n");

  const request = (async () => {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0,
              responseMimeType: "application/json",
            },
          }),
        },
      );
      if (!response.ok) return null;
      const data = await response.json() as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
      const parsed = parseGeminiRecommendation(text, input);
      if (!parsed || parsed.nextServiceMileage <= Number(input.mileage)) return null;
      const recommendation = {
        source: "gemini",
        ...parsed,
        syntheticDataDisclaimer: DISCLAIMER,
      } satisfies Recommendation;
      geminiRecommendationCache.set(key, recommendation);
      return recommendation;
    } catch {
      return null;
    } finally {
      inFlightGeminiRequests.delete(key);
    }
  })();
  inFlightGeminiRequests.set(key, request);
  return request;
}

export async function recommendService(input: RecommendationInput): Promise<Recommendation> {
  const mileage = normalizeMileage(input.mileage);
  if (mileage === null) {
    throw new Error("Mileage is missing or unsupported.");
  }

  const gemini = await getGeminiRecommendation({ ...input, mileage });
  return gemini ?? fallbackRecommendation(mileage);
}
