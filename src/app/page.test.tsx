// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

const savedCar = {
  id: "car-1",
  make: "Toyota",
  model: "Corolla",
  year: 2020,
  mileage: 25_000,
  registration: null,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("car form", () => {
  it("shows field errors and resets/refreshes after a successful add", async () => {
    let carGetCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/cars" && !init?.method) {
        carGetCount += 1;
        if (carGetCount === 1) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
        }
        return new Response(JSON.stringify(carGetCount === 2 ? [] : [savedCar]), { status: 200 });
      }
      if (url.startsWith("/api/bookings?date=")) {
        return new Response(JSON.stringify({ slots: [], bookings: [] }), { status: 200 });
      }
      if (url === "/api/auth/login") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url === "/api/cars" && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { year?: string };
        if (body.year === "9999") {
          return new Response(JSON.stringify({
            error: "Invalid car",
            fields: { year: ["Enter a valid vehicle year"] },
          }), { status: 400 });
        }
        return new Response(JSON.stringify(savedCar), { status: 201 });
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Home />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/cars"));

    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "dev@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("Password (8+ characters)"), {
      target: { value: "password123" },
    });
    const loginSubmit = screen
      .getAllByRole("button", { name: "Login" })
      .find((button) => button.getAttribute("type") === "submit");
    if (!loginSubmit) throw new Error("Login submit button missing");
    fireEvent.click(loginSubmit);
    await screen.findByText("My cars");

    fireEvent.change(screen.getByPlaceholderText("Make"), { target: { value: "Toyota" } });
    fireEvent.change(screen.getByPlaceholderText("Model"), { target: { value: "Corolla" } });
    fireEvent.change(screen.getByPlaceholderText("Year"), { target: { value: "2020" } });
    fireEvent.change(screen.getByPlaceholderText("Mileage"), { target: { value: "25000" } });
    fireEvent.change(screen.getByPlaceholderText("Year"), { target: { value: "9999" } });
    fireEvent.click(screen.getByRole("button", { name: "Add car" }));
    await screen.findByText(/Enter a valid vehicle year/);

    fireEvent.change(screen.getByPlaceholderText("Year"), { target: { value: "2020" } });
    fireEvent.click(screen.getByRole("button", { name: "Add car" }));
    await screen.findByText("Toyota Corolla");
    expect((screen.getByPlaceholderText("Make") as HTMLInputElement).value).toBe("");
    expect((screen.getByPlaceholderText("Mileage") as HTMLInputElement).value).toBe("");
    expect(screen.queryByText(/Enter a valid vehicle year/)).toBeNull();
  }, 15_000);

  it("books an available time, confirms the booking, and supports cancellation", async () => {
    let carGetCount = 0;
    const startsAt = new Date();
    startsAt.setUTCDate(startsAt.getUTCDate() + 2);
    startsAt.setUTCHours(9, 0, 0, 0);
    while (startsAt.getUTCDay() === 0 || startsAt.getUTCDay() === 6) {
      startsAt.setUTCDate(startsAt.getUTCDate() + 1);
    }

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/cars" && !init?.method) {
        carGetCount += 1;
        if (carGetCount === 1) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
        }
        return new Response(JSON.stringify([savedCar]), { status: 200 });
      }
      if (url.startsWith("/api/bookings?date=")) {
        return new Response(
          JSON.stringify({ slots: [{ startsAt: startsAt.toISOString() }], bookings: [] }),
          { status: 200 },
        );
      }
      if (url === "/api/auth/login") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url === "/api/bookings" && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: "booking-1",
            carId: savedCar.id,
            serviceName: "Standard service",
            startsAt: startsAt.toISOString(),
            car: { make: savedCar.make, model: savedCar.model },
          }),
          { status: 201 },
        );
      }
      if (url === "/api/bookings/booking-1" && init?.method === "DELETE") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Home />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/cars"));
    fireEvent.change(screen.getByPlaceholderText("Email"), {
      target: { value: "dev@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Password (8+ characters)"), {
      target: { value: "password123" },
    });
    const loginSubmit = screen
      .getAllByRole("button", { name: "Login" })
      .find((button) => button.getAttribute("type") === "submit");
    if (!loginSubmit) throw new Error("Login submit button missing");
    fireEvent.click(loginSubmit);

    await screen.findByText("Toyota Corolla");
    await waitFor(() => {
      expect((screen.getByLabelText("Available time (UTC)") as HTMLSelectElement).disabled)
        .toBe(false);
    });
    fireEvent.change(screen.getByLabelText("Available time (UTC)"), {
      target: { value: startsAt.toISOString() },
    });
    fireEvent.click(screen.getByRole("button", { name: "Book service" }));
    expect((await screen.findByRole("status")).textContent).toContain(
      `Booked Standard service for Toyota Corolla at ${startsAt.toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      })} UTC.`,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByText("Upcoming bookings")).toBeNull());
  });
});
