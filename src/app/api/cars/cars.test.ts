import { beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  session: null as null | { userId: string; role: string },
}));

vi.mock("@/lib/session", () => ({
  getSession: vi.fn(async () => mockState.session),
}));

import { prisma } from "@/lib/prisma";
import { POST as createCar, GET as listCars } from "./route";
import {
  DELETE as deleteCar,
  GET as getCar,
  PATCH as updateCar,
} from "./[id]/route";
import { POST as register } from "../auth/register/route";

describe("car API routes", () => {
  beforeEach(async () => {
    await prisma.car.deleteMany();
    await prisma.user.deleteMany();
    mockState.session = null;
  });

  async function createUser(email: string) {
    return prisma.user.create({
      data: {
        name: "Test Customer",
        email,
        passwordHash: "test-password-hash",
        role: "customer",
      },
    });
  }

  it("persists create, list, update, and delete operations", async () => {
    const owner = await createUser("owner@example.com");
    mockState.session = { userId: owner.id, role: "customer" };

    const created = await createCar(
      new Request("http://localhost/api/cars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          make: "Toyota",
          model: "Corolla",
          year: 2025,
          mileage: 0,
          registration: "CAR-001",
        }),
      }),
    );
    expect(created.status).toBe(201);
    const createdCar = await created.json();

    const listed = await listCars();
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual([expect.objectContaining({ id: createdCar.id })]);

    const updated = await updateCar(
      new Request(`http://localhost/api/cars/${createdCar.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          make: "Honda",
          model: "Civic",
          year: 2024,
          mileage: 12500,
          registration: "",
        }),
      }),
      { params: Promise.resolve({ id: createdCar.id }) },
    );
    expect(updated.status).toBe(200);
    expect(await updated.json()).toEqual(
      expect.objectContaining({ make: "Honda", model: "Civic", mileage: 12500 }),
    );

    const persisted = await prisma.car.findUnique({ where: { id: createdCar.id } });
    expect(persisted).toEqual(expect.objectContaining({ make: "Honda", mileage: 12500 }));

    const deleted = await deleteCar(new Request("http://localhost", { method: "DELETE" }), {
      params: Promise.resolve({ id: createdCar.id }),
    });
    expect(deleted.status).toBe(200);
    expect(await prisma.car.findUnique({ where: { id: createdCar.id } })).toBeNull();
  });

  it("denies cross-owner get, update, and delete without changing the car", async () => {
    const owner = await createUser("owner@example.com");
    const other = await createUser("other@example.com");
    const car = await prisma.car.create({
      data: {
        ownerId: owner.id,
        make: "Toyota",
        model: "Corolla",
        year: 2025,
        mileage: 100,
      },
    });
    mockState.session = { userId: other.id, role: "customer" };

    const getResponse = await getCar(new Request("http://localhost"), {
      params: Promise.resolve({ id: car.id }),
    });
    expect(getResponse.status).toBe(403);

    const patchResponse = await updateCar(
      new Request(`http://localhost/api/cars/${car.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          make: "Changed",
          model: "Changed",
          year: 2025,
          mileage: 999,
        }),
      }),
      { params: Promise.resolve({ id: car.id }) },
    );
    expect(patchResponse.status).toBe(403);

    const deleteResponse = await deleteCar(new Request("http://localhost", { method: "DELETE" }), {
      params: Promise.resolve({ id: car.id }),
    });
    expect(deleteResponse.status).toBe(403);
    expect(await prisma.car.findUnique({ where: { id: car.id } })).toEqual(
      expect.objectContaining({ make: "Toyota", mileage: 100 }),
    );
  });

  it("returns an empty garage and handles invalid create input", async () => {
    const owner = await createUser("owner@example.com");
    mockState.session = { userId: owner.id, role: "customer" };

    const empty = await listCars();
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual([]);

    const invalid = await createCar(
      new Request("http://localhost/api/cars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          make: "",
          model: "",
          year: 2025,
          mileage: -1,
        }),
      }),
    );
    expect(invalid.status).toBe(400);
  });

  it("requires authentication and returns 400 for invalid registration", async () => {
    const unauthorized = await listCars();
    expect(unauthorized.status).toBe(401);

    const invalidRegistration = await register(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "", email: "bad", password: "short" }),
      }),
    );
    expect(invalidRegistration.status).toBe(400);
  });
});
