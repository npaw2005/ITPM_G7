"use client";

import { FormEvent, useEffect, useState } from "react";
import { bookingServices } from "@/lib/booking";

type Car = {
  id: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  registration: string | null;
};

type FieldErrors = Record<string, string[]>;

const fieldLabels: Record<string, string> = {
  make: "Make",
  model: "Model",
  year: "Year",
  mileage: "Mileage",
  registration: "Registration",
};

type Recommendation = {
  source: "gemini" | "fallback";
  serviceName: string;
  explanation: string;
  nextServiceMileage: number;
  syntheticDataDisclaimer: string;
};

type Booking = {
  id: string;
  carId: string;
  serviceName: string;
  startsAt: string;
  car: Pick<Car, "make" | "model">;
};

type BookingSlot = { startsAt: string };

function formatBookingTime(startsAt: string) {
  return `${new Date(startsAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  })} UTC`;
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [cars, setCars] = useState<Car[]>([]);
  const [message, setMessage] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [todayUtc, setTodayUtc] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingSlots, setBookingSlots] = useState<BookingSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingDataDate, setBookingDataDate] = useState<string | null>(null);
  const [bookingConfirmation, setBookingConfirmation] = useState<Booking | null>(null);
  const bookingDataLoaded = authenticated && bookingDataDate === bookingDate;

  async function loadCars() {
    const response = await fetch("/api/cars");
    if (response.status === 401) {
      setAuthenticated(false);
      setCars([]);
      setBookingSlots([]);
      setBookings([]);
      setBookingDataDate(null);
      return;
    }
    if (!response.ok) {
      setMessage("Could not load cars.");
      return;
    }
    setAuthenticated(true);
    setCars(await response.json());
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = new Date().toISOString().slice(0, 10);
      setTodayUtc(today);
      setBookingDate(today);
      void loadCars();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!authenticated || !bookingDate) return;

    let active = true;
    async function loadBookings() {
      const response = await fetch(`/api/bookings?date=${bookingDate}`);
      if (!response.ok) {
        if (active) setMessage("Could not load booking availability.");
        return;
      }
      const data = await response.json();
      if (active) {
        setBookingSlots(data.slots);
        setBookings(data.bookings);
        setBookingDataDate(bookingDate);
      }
    }
    void loadBookings();
    return () => {
      active = false;
    };
  }, [authenticated, bookingDate]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form);
    const response = await fetch(`/api/auth/${authMode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error ?? "Authentication failed.");
      return;
    }
    setMessage("");
    await loadCars();
  }

  async function submitCar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = Object.fromEntries(form);
    const response = await fetch("/api/cars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      setFieldErrors(data.fields ?? {});
      setMessage(data.error ?? "Could not save the car.");
      return;
    }
    formElement.reset();
    setFieldErrors({});
    setMessage("");
    await loadCars();
  }

  async function removeCar(id: string) {
    const response = await fetch(`/api/cars/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setMessage("Could not remove the car.");
      return;
    }
    await loadCars();
  }

  async function recommend(car: Car) {
    setRecommendation(null);
    const response = await fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ carId: car.id }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error ?? "Could not recommend a service.");
      return;
    }
    setMessage("");
    setRecommendation(data);
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>, car: Car) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const startsAt = String(form.get("startsAt") ?? "");
    const serviceName = String(form.get("serviceName") ?? "");
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ carId: car.id, serviceName, startsAt }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error ?? "Could not book that time.");
      return;
    }
    setMessage("");
    setBookingConfirmation(data);
    setBookings((current) => [...current, data].sort(
      (left, right) => left.startsAt.localeCompare(right.startsAt),
    ));
    setBookingSlots((current) => current.filter((slot) => slot.startsAt !== startsAt));
  }

  async function cancelBooking(booking: Booking) {
    const response = await fetch(`/api/bookings/${booking.id}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error ?? "Could not cancel this booking.");
      return;
    }
    setMessage("");
    setBookingConfirmation(null);
    setBookings((current) => current.filter(({ id }) => id !== booking.id));
    if (booking.startsAt.slice(0, 10) === bookingDate) {
      setBookingSlots((current) => [...current, { startsAt: booking.startsAt }].sort(
        (left, right) => left.startsAt.localeCompare(right.startsAt),
      ));
    }
  }

  async function editCar(car: Car) {
    const mileage = window.prompt("Current mileage", String(car.mileage));
    if (mileage === null) return;
    const make = window.prompt("Make", car.make);
    if (make === null) return;
    const model = window.prompt("Model", car.model);
    if (model === null) return;
    const year = window.prompt("Year", String(car.year));
    if (year === null) return;

    const response = await fetch(`/api/cars/${car.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        make,
        model,
        year,
        mileage,
        registration: car.registration ?? "",
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error ?? "Could not update the car.");
      return;
    }
    setMessage("");
    await loadCars();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setCars([]);
    setBookingSlots([]);
    setBookings([]);
    setBookingDataDate(null);
    setBookingConfirmation(null);
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl p-6">
      <h1 className="text-3xl font-bold">Smart Car Service</h1>
      {message && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-red-800">{message}</p>}

      {!authenticated ? (
        <section className="mt-8 max-w-md rounded border p-5">
          <div className="mb-4 flex gap-3">
            <button type="button" onClick={() => setAuthMode("login")} className="underline">Login</button>
            <button type="button" onClick={() => setAuthMode("register")} className="underline">Register</button>
          </div>
          <form onSubmit={submitAuth} className="grid gap-3">
            {authMode === "register" && <input name="name" placeholder="Full name" required />}
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
            <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white">
              {authMode === "register" ? "Create account" : "Login"}
            </button>
          </form>
        </section>
      ) : (
        <section className="mt-8">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-semibold">My cars</h2>
            <button type="button" onClick={logout} className="underline">Logout</button>
          </div>

          <form onSubmit={submitCar} className="grid gap-3 rounded border p-5 sm:grid-cols-2">
            <input name="make" placeholder="Make" required />
            <input name="model" placeholder="Model" required />
            <input name="year" type="number" placeholder="Year" required />
            <input name="mileage" type="number" min="0" step="1" placeholder="Mileage" required />
            <input name="registration" placeholder="Registration (optional)" />
            <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white">Add car</button>
          </form>
          {Object.keys(fieldErrors).length > 0 && (
            <div role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-red-800">
              {Object.entries(fieldErrors).map(([field, errors]) => (
                <div key={field} className="mt-1">
                  <strong>{fieldLabels[field] ?? field}:</strong>{" "}
                  {errors.join(" ")}
                </div>
              ))}
            </div>
          )}

          {cars.length === 0 ? (
            <p className="mt-6 text-gray-600">No cars have been added.</p>
          ) : (
            <>
            <div className="mt-6 grid gap-3 rounded border p-4">
              <label htmlFor="booking-date">Booking date (UTC)</label>
              <input
                id="booking-date"
                type="date"
                min={todayUtc}
                value={bookingDate}
                onChange={(event) => {
                  setBookingDate(event.target.value);
                  setBookingConfirmation(null);
                }}
              />
            </div>
            <ul className="mt-3 grid gap-3">
              {cars.map((car) => (
                <li key={car.id} className="rounded border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <strong>{car.make} {car.model}</strong>
                      <span className="block">Year: {car.year} · Mileage: {car.mileage}</span>
                      {car.registration && <span className="block">Registration: {car.registration}</span>}
                    </div>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => void recommend(car)} className="underline">
                        Recommend
                      </button>
                      <button type="button" onClick={() => editCar(car)} className="underline">Edit</button>
                      <button type="button" onClick={() => removeCar(car.id)} className="text-red-700 underline">
                        Remove
                      </button>
                    </div>
                  </div>
                  <form
                    onSubmit={(event) => void submitBooking(event, car)}
                    className="mt-4 grid gap-3 sm:grid-cols-3"
                  >
                    <label className="grid gap-1">
                      Service
                      <select name="serviceName" defaultValue={bookingServices[0]}>
                        {bookingServices.map((service) => (
                          <option key={service} value={service}>{service}</option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1">
                      Available time (UTC)
                      <select name="startsAt" defaultValue="" required>
                        <option value="" disabled>
                          {!bookingDataLoaded
                            ? "Loading available times…"
                            : bookingSlots.length
                              ? "Choose a time"
                              : "No available times"}
                        </option>
                        {bookingSlots.map((slot) => (
                          <option key={slot.startsAt} value={slot.startsAt}>
                            {formatBookingTime(slot.startsAt)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="submit"
                      disabled={!bookingDataLoaded || bookingSlots.length === 0}
                      className="self-end rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50"
                    >
                      Book service
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            {bookingConfirmation && (
              <p role="status" className="mt-4 rounded bg-green-50 p-3 text-green-900">
                Booked {bookingConfirmation.serviceName} for {bookingConfirmation.car.make}{" "}
                {bookingConfirmation.car.model} at {formatBookingTime(bookingConfirmation.startsAt)}.
              </p>
            )}
            {bookings.length > 0 && (
              <section className="mt-6">
                <h2 className="text-xl font-semibold">Upcoming bookings</h2>
                <ul className="mt-3 grid gap-3">
                  {bookings.map((booking) => (
                    <li key={booking.id} className="flex items-center justify-between rounded border p-4">
                      <div>
                        <strong>{booking.serviceName}</strong>
                        <span className="block">
                          {booking.car.make} {booking.car.model} · {formatBookingTime(booking.startsAt)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void cancelBooking(booking)}
                        className="text-red-700 underline"
                      >
                        Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            </>
          )}
          {recommendation && (
            <section className="mt-6 rounded border p-5" aria-live="polite">
              <h3 className="text-lg font-semibold">{recommendation.serviceName}</h3>
              <p className="mt-2">{recommendation.explanation}</p>
              <p className="mt-2">
                Next service consideration: {recommendation.nextServiceMileage.toLocaleString()} miles
              </p>
              <p className="mt-2 text-sm text-gray-600">
                Source: {recommendation.source === "gemini" ? "Gemini" : "deterministic fallback"}
              </p>
              <p className="mt-2 text-sm text-gray-600">{recommendation.syntheticDataDisclaimer}</p>
            </section>
          )}
        </section>
      )}
    </main>
  );
}
