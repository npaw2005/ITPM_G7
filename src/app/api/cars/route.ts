import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { carSchema } from "@/lib/validation";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const cars = await prisma.car.findMany({
    where: { ownerId: session.userId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(cars);
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = carSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid car", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const car = await prisma.car.create({
    data: {
      ownerId: session.userId,
      make: parsed.data.make,
      model: parsed.data.model,
      year: parsed.data.year,
      mileage: parsed.data.mileage,
      registration: parsed.data.registration || null,
    },
  });
  return NextResponse.json(car, { status: 201 });
}
