import { describe, expect, it } from "vitest";
import { requireOwner } from "./authorization";

describe("requireOwner", () => {
  it("allows an owner to access their own car", () => {
    expect(() => requireOwner("customer-1", "customer-1")).not.toThrow();
  });

  it("rejects cross-owner access", () => {
    expect(() => requireOwner("customer-1", "customer-2")).toThrowError("Forbidden");
  });
});
