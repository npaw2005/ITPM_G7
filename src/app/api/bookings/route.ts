import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  bookingDateSchema,
  bookingRequestSchema,
  getBookableSlotStarts,
  isBookableSlot,
} from "@/lib/booking";
import { prisma } from "@/lib/prisma";
import { publishAppointmentChange } from "@/lib/realtime";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const date = new URL(request.url).searchParams.get("date");
  const parsedDate = bookingDateSchema.safeParse(date);
  if (!parsedDate.success) {
    return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
  }

  const candidates = getBookableSlotStarts(parsedDate.data);
  const [bookedSlots, bookings] = await Promise.all([
    candidates.length
      ? prisma.serviceBooking.findMany({
          where: {
            startsAt: { in: candidates },
            status: "BOOKED",
          },
          select: { startsAt: true },
        })
      : Promise.resolve([]),
    prisma.serviceBooking.findMany({
      where: {
        customerId: session.userId,
        status: "BOOKED",
        startsAt: { gt: new Date() },
      },
      include: { car: { select: { make: true, model: true } } },
      orderBy: { startsAt: "asc" },
    }),
  ]);
  const bookedTimes = new Set(bookedSlots.map(({ startsAt }) => startsAt.getTime()));

  return NextResponse.json({
    slots: candidates
      .filter((startsAt) => !bookedTimes.has(startsAt.getTime()))
      .map((startsAt) => ({ startsAt: startsAt.toISOString() })),
    bookings,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bookingRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const startsAt = new Date(parsed.data.startsAt);
  if (!isBookableSlot(startsAt)) {
    return NextResponse.json(
      { error: "That time is unavailable. Choose a future weekday slot." },
      { status: 400 },
    );
  }

  const car = await prisma.car.findFirst({
    where: { id: parsed.data.carId, ownerId: session.userId },
    select: { id: true },
  });
  if (!car) return NextResponse.json({ error: "Car not found." }, { status: 404 });

  try {
    const booking = await prisma.serviceBooking.create({
      data: {
        customerId: session.userId,
        carId: car.id,
        serviceName: parsed.data.serviceName,
        startsAt,
      },
      include: { car: { select: { make: true, model: true } } },
    });
    publishAppointmentChange();
    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "That time was just booked. Choose another available slot." },
        { status: 409 },
      );
    }
    throw error;
  }
}
