import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/authorization";
import { recommendService } from "@/lib/recommendation";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null) as { carId?: unknown } | null;
  if (!body || typeof body.carId !== "string" || body.carId.length === 0) {
    return NextResponse.json({ error: "Car is required." }, { status: 400 });
  }

  const car = await prisma.car.findUnique({ where: { id: body.carId } });
  if (!car) return NextResponse.json({ error: "Car not found." }, { status: 404 });
  try {
    requireOwner(car.ownerId, session.userId);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const recommendation = await recommendService({
      make: car.make,
      model: car.model,
      year: car.year,
      mileage: car.mileage,
    });
    return NextResponse.json(recommendation);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not recommend a service.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
