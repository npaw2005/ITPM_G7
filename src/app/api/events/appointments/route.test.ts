import { beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  session: null as null | { userId: string; role: string },
}));

vi.mock("@/lib/session", () => ({
  getSession: vi.fn(async () => mockState.session),
}));

import { GET as subscribeAppointments } from "./route";

describe("appointment event stream", () => {
  beforeEach(() => {
    mockState.session = null;
  });

  it("requires authentication", async () => {
    const response = await subscribeAppointments(
      new Request("http://localhost/api/events/appointments"),
    );

    expect(response.status).toBe(401);
  });

  it("rejects non-administrator subscribers", async () => {
    mockState.session = { userId: "customer-1", role: "customer" };

    const response = await subscribeAppointments(
      new Request("http://localhost/api/events/appointments"),
    );

    expect(response.status).toBe(403);
  });

  it("opens an SSE stream for administrators", async () => {
    mockState.session = { userId: "admin-1", role: "admin" };

    const response = await subscribeAppointments(
      new Request("http://localhost/api/events/appointments"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/event-stream");
  });
});
