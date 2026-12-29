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

function parseGeminiRecommendation(text: string): Omit<Recommendation, "source" | "syntheticDataDisclaimer"> | null {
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
    return {
      serviceName: value.serviceName.trim(),
      explanation: value.explanation.trim(),
      nextServiceMileage: Math.round(value.nextServiceMileage),
    };
  } catch {
    return null;
  }
}

async function getGeminiRecommendation(input: RecommendationInput): Promise<Recommendation | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") return null;

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = [
    "Return one JSON object only, with keys serviceName, explanation, nextServiceMileage.",
    "serviceName: concise service package name.",
    "explanation: explain why it fits the vehicle mileage.",
    "nextServiceMileage: integer mileage when the next service should be considered.",
    "Do not include markdown or extra text.",
    `Vehicle: ${input.make} ${input.model} ${input.year}.`,
    `Current mileage: ${input.mileage}.`,
  ].join("\n");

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
    const parsed = parseGeminiRecommendation(text);
    if (!parsed || parsed.nextServiceMileage <= Number(input.mileage)) return null;
    return {
      source: "gemini",
      ...parsed,
      syntheticDataDisclaimer: DISCLAIMER,
    };
  } catch {
    return null;
  }
}

export async function recommendService(input: RecommendationInput): Promise<Recommendation> {
  const mileage = normalizeMileage(input.mileage);
  if (mileage === null) {
    throw new Error("Mileage is missing or unsupported.");
  }

  const gemini = await getGeminiRecommendation({ ...input, mileage });
  return gemini ?? fallbackRecommendation(mileage);
}
