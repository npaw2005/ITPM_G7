# Baseline AI Service Recommendation

## Purpose

`SCRUM-9` / `US-2` generates a baseline service recommendation from a vehicle's
make, model, year and current mileage. The recommendation is a demonstration
for the Smart Car Service project, not a mechanic's diagnosis.

## Inputs

- `make`, `model`, and `year` from the authenticated owner's car
- Current `mileage` as a non-negative whole number
- Optional `GEMINI_API_KEY` and `GEMINI_MODEL` (default model:
  `gemini-3.5-flash-lite`)

## Behavior

1. The API checks the session and car ownership.
2. The recommendation service validates mileage.
3. If `GEMINI_API_KEY` is available, it requests Gemini with temperature `0`
   and asks for a JSON response.
4. Gemini output must use one of these exact approved package names:
   - `Initial inspection and oil/service check`
   - `Routine oil, filters and brake inspection`
   - `Major inspection: fluids, filters, brakes and battery`
   - `High-mileage service: fluids, brakes, belts, battery and suspension`
   The explanation must name the vehicle make/model and current mileage;
   thousands separators in the mileage are accepted.
5. A successful Gemini result is cached in process memory by exact vehicle and
   mileage input, and concurrent equal requests share one in-flight provider
   request, so repeated equal inputs remain reproducible.
6. If the key is missing, the request fails, Gemini output is rejected, or
   Gemini returns invalid JSON, the service returns the deterministic
   mileage-band fallback.
7. Every response includes a synthetic-data disclaimer.

## Deterministic fallback

| Mileage | Fallback package | Next service consideration |
| --- | --- | --- |
| 0–10,000 | Initial inspection and oil/service check | +10,000 miles |
| 10,001–30,000 | Routine oil, filters and brake inspection | +10,000 miles |
| 30,001–60,000 | Major inspection: fluids, filters, brakes and battery | +15,000 miles |
| 60,001+ | High-mileage service: fluids, brakes, belts, battery and suspension | +15,000 miles |

## Missing or unsupported mileage

Missing, empty, negative, fractional, non-numeric, or non-finite mileage
returns a `400` error with `Mileage is missing or unsupported.` The car schema
normally prevents these values from being stored.

## Safety and limitations

- Gemini output is validated for an approved package name, a traceable
  explanation, and numeric next service mileage, but it is not a substitute
  for a qualified mechanic.
- The project uses synthetic demonstration output and no real vehicle history.
- Gemini may be unavailable or return invalid output; deterministic fallback
  keeps the feature usable.
- Never commit `.env`, API keys or tokens.
