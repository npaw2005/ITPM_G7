import { describe, expect, it } from "vitest";
import { requireAdmin, requireOwner } from "./authorization";

describe("requireOwner", () => {
  it("allows an owner to access their own car", () => {
    expect(() => requireOwner("customer-1", "customer-1")).not.toThrow();
  });

  it("rejects cross-owner access", () => {
    expect(() => requireOwner("customer-1", "customer-2")).toThrowError("Forbidden");
  });
});

describe("requireAdmin", () => {
  it("allows administrators", () => {
    expect(() => requireAdmin("admin")).not.toThrow();
  });

  it("rejects non-administrators", () => {
    expect(() => requireAdmin("customer")).toThrowError("Forbidden");
  });
});
