import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { requireAdmin } from "@/lib/authorization";

const statuses = new Set(["ALL", "BOOKED", "CANCELLED", "COMPLETED"]);

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    requireAdmin(session.role);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const status = (url.searchParams.get("status") ?? "ALL").toUpperCase();
  const date = url.searchParams.get("date");
  if (!statuses.has(status)) {
    return NextResponse.json({ error: "Choose a valid status." }, { status: 400 });
  }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
  }

  let dateWhere = {};
  if (date) {
    const start = new Date(`${date}T00:00:00.000Z`);
    if (
      Number.isNaN(start.getTime()) ||
      start.toISOString().slice(0, 10) !== date
    ) {
      return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
    }
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    dateWhere = { startsAt: { gte: start, lt: end } };
  }

  const bookings = await prisma.serviceBooking.findMany({
    where: {
      ...dateWhere,
      ...(status === "ALL" ? {} : { status }),
    },
    select: {
      id: true,
      serviceName: true,
      startsAt: true,
      status: true,
      customer: { select: { name: true } },
      car: {
        select: {
          make: true,
          model: true,
          year: true,
          registration: true,
        },
      },
    },
    orderBy: [{ startsAt: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ appointments: bookings });
}
