import { beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  session: null as null | { userId: string; role: string },
}));

vi.mock("@/lib/session", () => ({
  getSession: vi.fn(async () => mockState.session),
}));

import { prisma } from "@/lib/prisma";
import { GET as listAppointments } from "./route";

describe("admin appointments API", () => {
  beforeEach(async () => {
    await prisma.serviceBooking.deleteMany();
    await prisma.car.deleteMany();
    await prisma.user.deleteMany();
    mockState.session = null;
  });

  async function createFixture() {
    const customer = await prisma.user.create({
      data: {
        name: "Synthetic Customer",
        email: "synthetic@example.com",
        passwordHash: "test-password-hash",
        role: "customer",
      },
    });
    const car = await prisma.car.create({
      data: {
        ownerId: customer.id,
        make: "Toyota",
        model: "Corolla",
        year: 2025,
        mileage: 12000,
        registration: "TEST-123",
      },
    });
    return prisma.serviceBooking.create({
      data: {
        customerId: customer.id,
        carId: car.id,
        serviceName: "Standard service",
        startsAt: new Date("2030-01-10T09:00:00.000Z"),
        status: "BOOKED",
      },
    });
  }

  it("requires authentication and administrator role", async () => {
    expect(
      (await listAppointments(new Request("http://localhost/api/admin/appointments"))).status,
    ).toBe(401);

    mockState.session = { userId: "customer-1", role: "customer" };
    expect(
      (await listAppointments(new Request("http://localhost/api/admin/appointments"))).status,
    ).toBe(403);
  });

  it("filters appointments and returns only operational customer and car fields", async () => {
    await createFixture();
    mockState.session = { userId: "admin-1", role: "admin" };

    const response = await listAppointments(
      new Request(
        "http://localhost/api/admin/appointments?status=BOOKED&date=2030-01-10",
      ),
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.appointments).toHaveLength(1);
    expect(data.appointments[0]).toEqual(
      expect.objectContaining({
        serviceName: "Standard service",
        status: "BOOKED",
        customer: { name: "Synthetic Customer" },
        car: {
          make: "Toyota",
          model: "Corolla",
          year: 2025,
          registration: "TEST-123",
        },
      }),
    );
    expect(JSON.stringify(data)).not.toContain("synthetic@example.com");

    const empty = await listAppointments(
      new Request(
        "http://localhost/api/admin/appointments?status=CANCELLED&date=2030-01-10",
      ),
    );
    expect(await empty.json()).toEqual({ appointments: [] });
  });

  it("rejects invalid status and date filters", async () => {
    mockState.session = { userId: "admin-1", role: "admin" };

    expect(
      (
        await listAppointments(
          new Request("http://localhost/api/admin/appointments?status=UNKNOWN"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await listAppointments(
          new Request("http://localhost/api/admin/appointments?date=not-a-date"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await listAppointments(
          new Request("http://localhost/api/admin/appointments?date=2030-02-30"),
        )
      ).status,
    ).toBe(400);
  });
});
