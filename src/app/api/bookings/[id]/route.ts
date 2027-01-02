import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishAppointmentChange } from "@/lib/realtime";
import { getSession } from "@/lib/session";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = (await params).id;
  const booking = await prisma.serviceBooking.findFirst({
    where: { id, customerId: session.userId },
  });
  if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  if (booking.status !== "BOOKED") {
    return NextResponse.json({ error: "This booking is already cancelled." }, { status: 409 });
  }
  if (booking.startsAt <= new Date()) {
    return NextResponse.json({ error: "Past bookings cannot be cancelled." }, { status: 409 });
  }

  const result = await prisma.serviceBooking.updateMany({
    where: {
      id,
      customerId: session.userId,
      status: "BOOKED",
      startsAt: { gt: new Date() },
    },
    data: { status: "CANCELLED" },
  });
  if (result.count !== 1) {
    return NextResponse.json(
      { error: "This booking could not be cancelled. Refresh and try again." },
      { status: 409 },
    );
  }
  publishAppointmentChange();
  return NextResponse.json({ ok: true });
}
