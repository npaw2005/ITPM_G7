import { beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  session: null as null | { userId: string; role: string },
}));

vi.mock("@/lib/session", () => ({
  getSession: vi.fn(async () => mockState.session),
}));

import { prisma } from "@/lib/prisma";
import { DELETE as cancelBooking } from "./[id]/route";
import { GET as listBookings, POST as createBooking } from "./route";

describe("booking API routes", () => {
  beforeEach(async () => {
    await prisma.serviceBooking.deleteMany();
    await prisma.car.deleteMany();
    await prisma.user.deleteMany();
    mockState.session = null;
  });

  async function createCustomer(email: string) {
    return prisma.user.create({
      data: {
        name: "Test Customer",
        email,
        passwordHash: "test-password-hash",
        role: "customer",
      },
    });
  }

  async function createCar(ownerId: string) {
    return prisma.car.create({
      data: { ownerId, make: "Toyota", model: "Corolla", year: 2025, mileage: 100 },
    });
  }

  function nextWeekdaySlot() {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 1);
    while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
      date.setUTCDate(date.getUTCDate() + 1);
    }
    date.setUTCHours(9, 0, 0, 0);
    return date;
  }

  async function requestBooking(carId: string, startsAt: Date) {
    return createBooking(
      new Request("http://localhost/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carId,
          serviceName: "Standard service",
          startsAt: startsAt.toISOString(),
        }),
      }),
    );
  }

  it("requires authentication and validates the requested availability date", async () => {
    expect((await listBookings(new Request("http://localhost/api/bookings?date=2030-01-01"))).status)
      .toBe(401);

    const customer = await createCustomer("owner@example.com");
    mockState.session = { userId: customer.id, role: "customer" };
    const invalidDate = await listBookings(
      new Request("http://localhost/api/bookings?date=not-a-date"),
    );
    expect(invalidDate.status).toBe(400);

    const noDate = await listBookings(new Request("http://localhost/api/bookings"));
    expect(noDate.status).toBe(400);
  });

  it("rejects past and off-schedule slot requests", async () => {
    const customer = await createCustomer("owner@example.com");
    const car = await createCar(customer.id);
    mockState.session = { userId: customer.id, role: "customer" };

    const past = new Date(Date.now() - 60_000);
    expect((await requestBooking(car.id, past)).status).toBe(400);

    const invalidTime = nextWeekdaySlot();
    invalidTime.setUTCHours(8);
    expect((await requestBooking(car.id, invalidTime)).status).toBe(400);

    const weekend = nextWeekdaySlot();
    weekend.setUTCDate(weekend.getUTCDate() + 1);
    while (weekend.getUTCDay() !== 6) weekend.setUTCDate(weekend.getUTCDate() + 1);
    expect((await requestBooking(car.id, weekend)).status).toBe(400);
  });

  it("creates an owned booking, excludes its slot, and rejects concurrent duplicates", async () => {
    const customer = await createCustomer("owner@example.com");
    const car = await createCar(customer.id);
    mockState.session = { userId: customer.id, role: "customer" };
    const startsAt = nextWeekdaySlot();

    const [first, concurrent] = await Promise.all([
      requestBooking(car.id, startsAt),
      requestBooking(car.id, startsAt),
    ]);
    const responses = [first, concurrent];
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    const created = await responses.find(({ status }) => status === 201)!.json();
    expect(created).toEqual(
      expect.objectContaining({
        customerId: customer.id,
        carId: car.id,
        serviceName: "Standard service",
        startsAt: startsAt.toISOString(),
        car: { make: "Toyota", model: "Corolla" },
      }),
    );

    const availability = await listBookings(
      new Request(
        `http://localhost/api/bookings?date=${startsAt.toISOString().slice(0, 10)}`,
      ),
    );
    const data = await availability.json();
    expect(data.slots).not.toContainEqual({ startsAt: startsAt.toISOString() });
    expect(data.bookings).toContainEqual(
      expect.objectContaining({ id: created.id, car: { make: "Toyota", model: "Corolla" } }),
    );
    expect(data.slots.every((slot: { startsAt: string }) => new Date(slot.startsAt) > new Date()))
      .toBe(true);
  });

  it("protects car ownership and cancellation, and releases a cancelled slot", async () => {
    const owner = await createCustomer("owner@example.com");
    const other = await createCustomer("other@example.com");
    const car = await createCar(owner.id);
    mockState.session = { userId: other.id, role: "customer" };
    const forbiddenCar = await requestBooking(car.id, nextWeekdaySlot());
    expect(forbiddenCar.status).toBe(404);

    mockState.session = { userId: owner.id, role: "customer" };
    const startsAt = nextWeekdaySlot();
    const created = await requestBooking(car.id, startsAt);
    const booking = await created.json();

    mockState.session = { userId: other.id, role: "customer" };
    expect(
      (
        await cancelBooking(new Request("http://localhost"), {
          params: Promise.resolve({ id: booking.id }),
        })
      ).status,
    ).toBe(404);

    mockState.session = { userId: owner.id, role: "customer" };
    expect(
      (
        await cancelBooking(new Request("http://localhost"), {
          params: Promise.resolve({ id: booking.id }),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await cancelBooking(new Request("http://localhost"), {
          params: Promise.resolve({ id: booking.id }),
        })
      ).status,
    ).toBe(409);

    const replacement = await requestBooking(car.id, startsAt);
    expect(replacement.status).toBe(201);
  });
});
