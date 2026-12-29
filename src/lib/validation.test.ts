import { describe, expect, it } from "vitest";
import { carSchema, registerSchema } from "./validation";

describe("carSchema", () => {
  it("accepts zero mileage", () => {
    const result = carSchema.safeParse({ make: "Toyota", model: "Corolla", year: 2025, mileage: 0 });
    expect(result.success).toBe(true);
  });

  it("rejects negative mileage", () => {
    const result = carSchema.safeParse({ make: "Toyota", model: "Corolla", year: 2025, mileage: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects invalid mileage", () => {
    const result = carSchema.safeParse({ make: "Toyota", model: "Corolla", year: 2025, mileage: "abc" });
    expect(result.success).toBe(false);
  });
});

describe("registerSchema", () => {
  it("rejects missing required fields", () => {
    expect(registerSchema.safeParse({ name: "", email: "", password: "" }).success).toBe(false);
  });

  it("accepts a synthetic valid registration", () => {
    expect(
      registerSchema.safeParse({
        name: "Test Customer",
        email: "test@example.com",
        password: "synthetic-password",
      }).success,
    ).toBe(true);
  });
});
