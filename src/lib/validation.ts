import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required").max(72),
});

export const carSchema = z.object({
  make: z.string().trim().min(1, "Make is required").max(60),
  model: z.string().trim().min(1, "Model is required").max(60),
  year: z.coerce
    .number()
    .int("Year must be a whole number")
    .min(1886, "Enter a valid vehicle year")
    .max(new Date().getUTCFullYear() + 1, "Enter a valid vehicle year"),
  mileage: z.coerce
    .number()
    .int("Mileage must be a whole number")
    .min(0, "Mileage must be zero or greater"),
  registration: z.string().trim().max(30).optional().or(z.literal("")),
});
