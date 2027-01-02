"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { AppShell, Surface, type AppNavigationItem } from "@/components/app-shell";
import { AdminAppointments } from "@/components/admin-appointments";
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

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const carFieldNames = ["make", "model", "year", "mileage", "registration"] as const;

function formatBookingTime(startsAt: string) {
  return `${new Date(startsAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  })} UTC`;
}

function toUtcDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

function calendarDates(month: string) {
  if (!month) return [];
  const firstDay = new Date(`${month}T00:00:00.000Z`);
  const mondayOffset = (firstDay.getUTCDay() + 6) % 7;
  const gridStart = new Date(firstDay);
  gridStart.setUTCDate(firstDay.getUTCDate() - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setUTCDate(gridStart.getUTCDate() + index);
    return toUtcDateString(date);
  });
}

function shiftCalendarMonth(month: string, offset: number) {
  const date = new Date(`${month}T00:00:00.000Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return `${toUtcDateString(date).slice(0, 7)}-01`;
}

function monthHeading(month: string) {
  return new Date(`${month}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function fullDateLabel(date: string) {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function isBookableCalendarDate(date: string, today: string) {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return date >= today && weekday !== 0 && weekday !== 6;
}

function FieldError({ errors, id }: { errors?: string[]; id?: string }) {
  if (!errors?.length) return null;
  return <span className="field-errors" id={id}>{errors.join(" ")}</span>;
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [role, setRole] = useState("customer");
  const [cars, setCars] = useState<Car[]>([]);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">("error");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [editFieldErrors, setEditFieldErrors] = useState<FieldErrors>({});
  const [editingCar, setEditingCar] = useState<Car | null>(null);
  const previousFocusedElement = useRef<HTMLElement | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [todayUtc, setTodayUtc] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [calendarMonth, setCalendarMonth] = useState("");
  const [bookingSlots, setBookingSlots] = useState<BookingSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingDataDate, setBookingDataDate] = useState<string | null>(null);
  const [bookingConfirmation, setBookingConfirmation] = useState<Booking | null>(null);
  const bookingDataLoaded = authenticated && bookingDataDate === bookingDate;

  async function loadSession() {
    try {
      const response = await fetch("/api/auth/session");
      if (response.ok) {
        const data = await response.json();
        setRole(data.role === "admin" ? "admin" : "customer");
      } else {
        setRole("customer");
      }
    } catch {
      setRole("customer");
    }
  }

  async function loadCars() {
    const response = await fetch("/api/cars");
    if (response.status === 401) {
      setAuthenticated(false);
      setCars([]);
      setBookingSlots([]);
      setBookings([]);
      setBookingDataDate(null);
      setSessionChecked(true);
      return;
    }
    if (!response.ok) {
      setMessage("Could not load cars. Please try again.");
      setMessageType("error");
      setSessionChecked(true);
      return;
    }
    setAuthenticated(true);
    setSessionChecked(true);
    setCars(await response.json());
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = toUtcDateString(new Date());
      setTodayUtc(today);
      setBookingDate(today);
      setCalendarMonth(`${today.slice(0, 7)}-01`);
      void loadSession();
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
        if (active) {
          setMessage("Could not load booking availability. Please try again.");
          setMessageType("error");
        }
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

  useEffect(() => {
    if (editingCar) {
      document.getElementById("edit-make")?.focus();
    } else {
      previousFocusedElement.current?.focus();
      previousFocusedElement.current = null;
    }
  }, [editingCar]);

  function showError(text: string) {
    setMessage(text);
    setMessageType("error");
  }

  function clearMessage() {
    setMessage("");
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch(`/api/auth/${authMode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      showError(data.error ?? "Authentication failed. Check your details and try again.");
      return;
    }
    clearMessage();
    setRole(data.role === "admin" ? "admin" : "customer");
    await loadCars();
  }

  async function submitCar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const body = Object.fromEntries(new FormData(formElement));
    const response = await fetch("/api/cars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      setFieldErrors(data.fields ?? {});
      showError(data.error ?? "Could not save the car.");
      return;
    }
    formElement.reset();
    setFieldErrors({});
    clearMessage();
    await loadCars();
  }

  async function updateCar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingCar) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch(`/api/cars/${editingCar.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      setEditFieldErrors(data.fields ?? {});
      showError(data.error ?? "Could not update the car.");
      return;
    }
    setEditFieldErrors({});
    setEditingCar(null);
    setMessage("Car details updated.");
    setMessageType("success");
    await loadCars();
  }

  async function removeCar(id: string) {
    const response = await fetch(`/api/cars/${id}`, { method: "DELETE" });
    if (!response.ok) {
      showError("Could not remove the car. Please try again.");
      return;
    }
    setRecommendation(null);
    clearMessage();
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
      showError(data.error ?? "Could not recommend a service.");
      return;
    }
    clearMessage();
    setRecommendation(data);
    document.getElementById("recommendations")?.scrollIntoView({ behavior: "smooth" });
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
      showError(data.error ?? "Could not book that time.");
      return;
    }
    clearMessage();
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
      showError(data.error ?? "Could not cancel this booking.");
      return;
    }
    clearMessage();
    setBookingConfirmation(null);
    setBookings((current) => current.filter(({ id }) => id !== booking.id));
    if (booking.startsAt.slice(0, 10) === bookingDate) {
      setBookingSlots((current) => [...current, { startsAt: booking.startsAt }].sort(
        (left, right) => left.startsAt.localeCompare(right.startsAt),
      ));
    }
  }

  async function logout() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      showError("Could not log out. Please try again.");
      return;
    }
    setAuthenticated(false);
    setRole("customer");
    setCars([]);
    setBookingSlots([]);
    setBookings([]);
    setBookingDataDate(null);
    setBookingConfirmation(null);
    setRecommendation(null);
    clearMessage();
  }

  function selectBookingDate(date: string) {
    setBookingDataDate(null);
    setBookingSlots([]);
    setBookingDate(date);
    setBookingConfirmation(null);
    clearMessage();
  }

  const navigation: AppNavigationItem[] = authenticated
    ? [
        { href: "#cars", label: "My cars" },
        { href: "#recommendations", label: "Recommendations" },
        { href: "#bookings", label: "Bookings" },
        ...(role === "admin"
          ? [{ href: "#admin-appointments", label: "Admin appointments" }]
          : []),
      ]
    : [];

  if (!sessionChecked) {
    return (
      <AppShell>
        <p className="page-loading" role="status">Loading your workspace…</p>
      </AppShell>
    );
  }

  return (
    <AppShell navigation={navigation}>
      <main className="app-page">
        {message && (
          <p
            className={`message ${messageType === "success" ? "message-success" : "message-error"}`}
            role={messageType === "success" ? "status" : "alert"}
          >
            {message}
          </p>
        )}

        {!authenticated ? (
          <div className="auth-layout">
            <section className="auth-intro" aria-labelledby="welcome-title">
              <p className="eyebrow">Care for every mile</p>
              <h1 id="welcome-title">Your car care, all in one place.</h1>
              <p>Manage your vehicles, get service guidance, and book a time that works for you.</p>
            </section>
            <Surface id="auth" className="auth-card">
              <div className="surface-heading">
                <div>
                  <h2>{authMode === "register" ? "Create your account" : "Welcome back"}</h2>
                  <p>{authMode === "register" ? "Start managing your car care." : "Sign in to continue to your garage."}</p>
                </div>
              </div>
              <div className="auth-switch" aria-label="Account action">
                <button
                  type="button"
                  aria-pressed={authMode === "login"}
                  onClick={() => {
                    setAuthMode("login");
                    clearMessage();
                  }}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  aria-pressed={authMode === "register"}
                  onClick={() => {
                    setAuthMode("register");
                    clearMessage();
                  }}
                >
                  Create account
                </button>
              </div>
              <form onSubmit={submitAuth} className="auth-form">
                {authMode === "register" && (
                  <label className="field" htmlFor="auth-name">
                    Full name
                    <input id="auth-name" name="name" autoComplete="name" required />
                  </label>
                )}
                <label className="field" htmlFor="auth-email">
                  Email address
                  <input id="auth-email" name="email" type="email" autoComplete="email" required />
                </label>
                <label className="field" htmlFor="auth-password">
                  Password
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    autoComplete={authMode === "register" ? "new-password" : "current-password"}
                    minLength={8}
                    required
                  />
                </label>
                <button type="submit" className="button">
                  {authMode === "register" ? "Create account" : "Sign in"}
                </button>
              </form>
            </Surface>
          </div>
        ) : (
          <>
            <section className="welcome-panel" aria-labelledby="dashboard-title">
              <div className="welcome-copy">
                <p className="eyebrow">Your service dashboard</p>
                <h1 id="dashboard-title">A smoother ride starts here.</h1>
                <p>Keep your cars up to date, get a service recommendation, and book your next visit.</p>
              </div>
              <button type="button" className="button button-secondary" onClick={logout}>
                Sign out
              </button>
            </section>

            {role === "admin" && <AdminAppointments />}

            <div className="content-grid">
              <Surface id="cars" className="workspace-section">
                <div className="surface-heading">
                  <div>
                    <h2>My cars</h2>
                    <p>Add a vehicle to get recommendations and book service.</p>
                  </div>
                  <span className="status-pill">{cars.length} {cars.length === 1 ? "vehicle" : "vehicles"}</span>
                </div>
                <form onSubmit={submitCar} className="form-grid" onChange={() => setFieldErrors({})}>
                  <div className="field">
                    <label htmlFor="car-make">Make</label>
                    <input id="car-make" name="make" placeholder="e.g. Toyota" required aria-invalid={Boolean(fieldErrors.make?.length)} aria-describedby={fieldErrors.make?.length ? "car-make-error" : undefined} />
                    <FieldError id="car-make-error" errors={fieldErrors.make} />
                  </div>
                  <div className="field">
                    <label htmlFor="car-model">Model</label>
                    <input id="car-model" name="model" placeholder="e.g. Corolla" required aria-invalid={Boolean(fieldErrors.model?.length)} aria-describedby={fieldErrors.model?.length ? "car-model-error" : undefined} />
                    <FieldError id="car-model-error" errors={fieldErrors.model} />
                  </div>
                  <div className="field">
                    <label htmlFor="car-year">Year</label>
                    <input id="car-year" name="year" type="number" placeholder="2020" required aria-invalid={Boolean(fieldErrors.year?.length)} aria-describedby={fieldErrors.year?.length ? "car-year-error" : undefined} />
                    <FieldError id="car-year-error" errors={fieldErrors.year} />
                  </div>
                  <div className="field">
                    <label htmlFor="car-mileage">Mileage</label>
                    <input id="car-mileage" name="mileage" type="number" min="0" step="1" placeholder="25000" required aria-invalid={Boolean(fieldErrors.mileage?.length)} aria-describedby={fieldErrors.mileage?.length ? "car-mileage-error" : undefined} />
                    <FieldError id="car-mileage-error" errors={fieldErrors.mileage} />
                  </div>
                  <div className="field">
                    <label htmlFor="car-registration">
                      Registration <span className="recommendation-note">Optional</span>
                    </label>
                    <input id="car-registration" name="registration" placeholder="Registration number" aria-invalid={Boolean(fieldErrors.registration?.length)} aria-describedby={fieldErrors.registration?.length ? "car-registration-error" : undefined} />
                    <FieldError id="car-registration-error" errors={fieldErrors.registration} />
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="button">Add car</button>
                  </div>
                </form>

                {cars.length === 0 ? (
                  <p className="empty-state" style={{ marginTop: "1rem" }}>
                    No cars added yet. Add your first vehicle above to get started.
                  </p>
                ) : (
                  <ul className="car-list">
                    {cars.map((car) => (
                      <li key={car.id} className="car-card">
                        <div className="car-card-top">
                          <div>
                            <h3 className="car-title">{car.make} {car.model}</h3>
                            <p className="car-meta">
                              {car.year} · {car.mileage.toLocaleString()} miles
                              {car.registration ? ` · ${car.registration}` : ""}
                            </p>
                          </div>
                          <div className="card-actions">
                            <button type="button" className="text-button" onClick={() => void recommend(car)}>
                              Recommend service
                            </button>
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => {
                                previousFocusedElement.current =
                                  document.activeElement instanceof HTMLElement
                                    ? document.activeElement
                                    : null;
                                setEditingCar(car);
                                setEditFieldErrors({});
                                clearMessage();
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="text-button text-button-danger"
                              onClick={() => void removeCar(car.id)}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Surface>

              <Surface id="recommendations" className="workspace-section">
                <div className="surface-heading">
                  <div>
                    <h2>Service recommendations</h2>
                    <p>Guidance based on the vehicle details you provide.</p>
                  </div>
                </div>
                {recommendation ? (
                  <article className="recommendation-card" aria-live="polite">
                    <p className="eyebrow">Recommended next step</p>
                    <h3>{recommendation.serviceName}</h3>
                    <p>{recommendation.explanation}</p>
                    <p>
                      Consider your next service around{" "}
                      {recommendation.nextServiceMileage.toLocaleString()} miles.
                    </p>
                    <p className="recommendation-note">
                      Source: {recommendation.source === "gemini" ? "Gemini" : "deterministic fallback"}
                    </p>
                    <p className="recommendation-note">{recommendation.syntheticDataDisclaimer}</p>
                  </article>
                ) : (
                  <p className="empty-state">
                    Choose “Recommend service” on one of your cars to see personalized service guidance here.
                  </p>
                )}
              </Surface>

              <Surface id="bookings" className="workspace-section">
                <div className="surface-heading">
                  <div>
                    <h2>Book a service</h2>
                    <p>Select a weekday and choose from the available UTC times.</p>
                  </div>
                </div>
                {cars.length === 0 ? (
                  <p className="empty-state">Add a car before booking a service.</p>
                ) : (
                  <>
                    <div className="scheduler">
                      <div className="calendar-card" aria-label="Choose a booking date">
                        <div className="calendar-header">
                          <button
                            type="button"
                            className="calendar-nav"
                            aria-label="Previous month"
                            disabled={!calendarMonth || calendarMonth <= `${todayUtc.slice(0, 7)}-01`}
                            onClick={() => setCalendarMonth((month) => shiftCalendarMonth(month, -1))}
                          >
                            <span aria-hidden="true">‹</span>
                          </button>
                          <h3>{calendarMonth ? monthHeading(calendarMonth) : "Loading calendar"}</h3>
                          <button
                            type="button"
                            className="calendar-nav"
                            aria-label="Next month"
                            disabled={!calendarMonth}
                            onClick={() => setCalendarMonth((month) => shiftCalendarMonth(month, 1))}
                          >
                            <span aria-hidden="true">›</span>
                          </button>
                        </div>
                        <div className="calendar-grid" aria-label="Booking dates">
                          {weekdays.map((day) => (
                            <span className="calendar-weekday" key={day}>{day}</span>
                          ))}
                          {calendarDates(calendarMonth).map((date) => {
                            const inMonth = date.slice(0, 7) === calendarMonth.slice(0, 7);
                            const bookable = inMonth && isBookableCalendarDate(date, todayUtc);
                            const selected = date === bookingDate;
                            return (
                              <button
                                type="button"
                                key={date}
                                className={[
                                  "calendar-day",
                                  inMonth ? "" : "calendar-day-outside",
                                  selected ? "calendar-day-selected" : "",
                                  date === todayUtc ? "calendar-day-today" : "",
                                ].filter(Boolean).join(" ")}
                                aria-label={`${fullDateLabel(date)}${bookable ? "" : ", unavailable"}`}
                                aria-pressed={selected}
                                aria-disabled={!bookable}
                                disabled={!bookable}
                                onClick={() => selectBookingDate(date)}
                              >
                                {Number(date.slice(-2))}
                              </button>
                            );
                          })}
                        </div>
                        <p className="calendar-legend">
                          Past dates and weekends are unavailable. All dates and appointment times use UTC.
                        </p>
                      </div>
                      <div>
                        <p className="selected-date">
                          {bookingDate ? `Available times for ${fullDateLabel(bookingDate)}` : "Choose a date"}
                        </p>
                        {!bookingDataLoaded && (
                          <p className="empty-state" style={{ marginTop: "0.75rem" }} role="status">
                            Loading availability…
                          </p>
                        )}
                        {bookingDataLoaded && bookingSlots.length === 0 && (
                          <p className="empty-state" style={{ marginTop: "0.75rem" }}>
                            No available times for this date. Choose another weekday.
                          </p>
                        )}
                      </div>
                    </div>

                    <ul className="car-list">
                      {cars.map((car) => (
                        <li key={car.id} className="car-card">
                          <div className="car-card-top">
                            <div>
                              <h3 className="car-title">{car.make} {car.model}</h3>
                              <p className="car-meta">Select a service and available appointment time.</p>
                            </div>
                          </div>
                          <form
                            onSubmit={(event) => void submitBooking(event, car)}
                            className="booking-form"
                          >
                            <label className="field" htmlFor={`service-${car.id}`}>
                              Service
                              <select id={`service-${car.id}`} name="serviceName" defaultValue={bookingServices[0]}>
                                {bookingServices.map((service) => (
                                  <option key={service} value={service}>{service}</option>
                                ))}
                              </select>
                            </label>
                            <label className="field" htmlFor={`time-${car.id}`}>
                              Available time (UTC)
                              <select
                                id={`time-${car.id}`}
                                name="startsAt"
                                defaultValue=""
                                required
                                disabled={!bookingDataLoaded || bookingSlots.length === 0}
                              >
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
                              className="button"
                              disabled={!bookingDataLoaded || bookingSlots.length === 0}
                            >
                              Book service
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                    {bookingConfirmation && (
                      <p role="status" className="message message-success" style={{ marginTop: "1rem" }}>
                        Booked {bookingConfirmation.serviceName} for {bookingConfirmation.car.make}{" "}
                        {bookingConfirmation.car.model} at {formatBookingTime(bookingConfirmation.startsAt)}.
                      </p>
                    )}
                    <div className="surface-heading" style={{ marginTop: "1.5rem" }}>
                      <div>
                        <h2>Upcoming bookings</h2>
                        <p>Your confirmed services.</p>
                      </div>
                    </div>
                    {bookings.length === 0 ? (
                      <p className="empty-state">You have no upcoming bookings.</p>
                    ) : (
                      <ul className="booking-list">
                        {bookings.map((booking) => (
                          <li key={booking.id} className="booking-card">
                            <div className="booking-card-top">
                              <div>
                                <p className="booking-title">{booking.serviceName}</p>
                                <p className="booking-meta">
                                  {booking.car.make} {booking.car.model} · {formatBookingTime(booking.startsAt)}
                                </p>
                              </div>
                              <button
                                type="button"
                                className="text-button text-button-danger"
                                onClick={() => void cancelBooking(booking)}
                              >
                                Cancel booking
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </Surface>
            </div>
          </>
        )}

        {editingCar && (
          <div className="modal-backdrop">
            <section
              className="edit-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-car-title"
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setEditingCar(null);
                  return;
                }
                if (event.key !== "Tab") return;
                const focusable = Array.from(
                  event.currentTarget.querySelectorAll<HTMLElement>(
                    "button:not([disabled]), input:not([disabled])",
                  ),
                );
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  last?.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first?.focus();
                }
              }}
            >
              <h2 id="edit-car-title">Edit {editingCar.make} {editingCar.model}</h2>
              <p>Update your vehicle details. Your information stays private to your account.</p>
              <form onSubmit={updateCar} className="form-grid">
                {carFieldNames.map((field) => (
                  <div className="field" key={field}>
                    <label htmlFor={`edit-${field}`}>
                      {fieldLabels[field]}{field === "registration" ? " (optional)" : ""}
                    </label>
                    <input
                      id={`edit-${field}`}
                      name={field}
                      type={field === "year" || field === "mileage" ? "number" : "text"}
                      min={field === "mileage" ? "0" : undefined}
                      step={field === "mileage" ? "1" : undefined}
                      defaultValue={editingCar[field] ?? ""}
                      required={field !== "registration"}
                      aria-invalid={Boolean(editFieldErrors[field]?.length)}
                      aria-describedby={editFieldErrors[field]?.length ? `edit-${field}-error` : undefined}
                    />
                    <FieldError id={`edit-${field}-error`} errors={editFieldErrors[field]} />
                  </div>
                ))}
                <div className="form-actions form-span">
                  <button type="submit" className="button">Save changes</button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      setEditingCar(null);
                      setEditFieldErrors({});
                      clearMessage();
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </AppShell>
  );
}
