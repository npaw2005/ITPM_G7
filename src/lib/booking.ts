import { z } from "zod";

export const bookingServices = [
  "Standard service",
  "Oil and filter service",
  "Vehicle inspection",
] as const;

export const bookingRequestSchema = z.object({
  carId: z.string().min(1, "Choose a car"),
  serviceName: z.enum(bookingServices),
  startsAt: z.string().datetime(),
});

export const bookingDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Choose a valid date");

export function getBookableSlotStarts(date: string, now = new Date()) {
  const day = new Date(`${date}T00:00:00.000Z`);
  const weekday = day.getUTCDay();
  if (Number.isNaN(day.getTime()) || weekday === 0 || weekday === 6) return [];

  return Array.from({ length: 8 }, (_, index) => {
    const startsAt = new Date(day);
    startsAt.setUTCHours(9 + index, 0, 0, 0);
    return startsAt;
  }).filter((startsAt) => startsAt > now);
}

export function isBookableSlot(startsAt: Date, now = new Date()) {
  if (!Number.isFinite(startsAt.getTime()) || startsAt <= now) return false;
  const hour = startsAt.getUTCHours();
  return (
    startsAt.getUTCMinutes() === 0 &&
    startsAt.getUTCSeconds() === 0 &&
    startsAt.getUTCMilliseconds() === 0 &&
    getBookableSlotStarts(startsAt.toISOString().slice(0, 10), now).some(
      (slot) => slot.getTime() === startsAt.getTime() && hour >= 9 && hour <= 16,
    )
  );
}
