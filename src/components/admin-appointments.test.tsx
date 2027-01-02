// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminAppointments } from "./admin-appointments";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AdminAppointments", () => {
  it("reloads immediately when the appointment-change event fires", async () => {
    let status = "BOOKED";
    const eventTarget = { listener: null as (() => void) | null };

    class MockEventSource {
      constructor(public url: string) {}
      addEventListener(event: string, listener: () => void) {
        if (event === "appointments-changed") eventTarget.listener = listener;
      }
      close() {}
    }

    vi.stubGlobal("EventSource", MockEventSource);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(
      JSON.stringify({
        appointments: [{
          id: "booking-1",
          serviceName: "Standard service",
          startsAt: "2030-01-10T09:00:00.000Z",
          status,
          customer: { name: "Synthetic Customer" },
          car: { make: "Toyota", model: "Corolla", year: 2025, registration: "TEST-123" },
        }],
      }),
      { status: 200 },
    )));

    render(<AdminAppointments />);
    await screen.findByText("BOOKED");

    status = "COMPLETED";
    eventTarget.listener?.();

    await screen.findByText("COMPLETED");
  });

  it("shows filters, an empty state, and operational appointment details", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("status=ALL")) {
        return new Response(
          JSON.stringify({
            appointments: [
              {
                id: "booking-1",
                serviceName: "Standard service",
                startsAt: "2030-01-10T09:00:00.000Z",
                status: "BOOKED",
                customer: { name: "Synthetic Customer" },
                car: {
                  make: "Toyota",
                  model: "Corolla",
                  year: 2025,
                  registration: "TEST-123",
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("status=CANCELLED")) {
        return new Response(JSON.stringify({ appointments: [] }), { status: 200 });
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminAppointments />);
    fireEvent.click(await screen.findByRole("button", { name: /Standard service/ }));

    expect(await screen.findByLabelText("Appointment details")).toBeTruthy();
    expect(screen.getByText("Synthetic Customer")).toBeTruthy();
    expect(screen.getAllByText(/Toyota/).length).toBeGreaterThan(0);
    expect(screen.getByText("TEST-123")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "CANCELLED" },
    });
    await screen.findByText("No appointments match these filters.");
  });
});
