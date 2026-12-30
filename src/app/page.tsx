"use client";

import { FormEvent, useEffect, useState } from "react";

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

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [cars, setCars] = useState<Car[]>([]);
  const [message, setMessage] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);

  async function loadCars() {
    const response = await fetch("/api/cars");
    if (response.status === 401) {
      setAuthenticated(false);
      setCars([]);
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
      void loadCars();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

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
            <ul className="mt-6 grid gap-3">
              {cars.map((car) => (
                <li key={car.id} className="flex items-center justify-between rounded border p-4">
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
                </li>
              ))}
            </ul>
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
