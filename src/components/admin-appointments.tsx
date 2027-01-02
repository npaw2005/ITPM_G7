"use client";

import { useCallback, useEffect, useState } from "react";
import { Surface } from "@/components/app-shell";

type Appointment = {
  id: string;
  serviceName: string;
  startsAt: string;
  status: string;
  customer: { name: string };
  car: {
    make: string;
    model: string;
    year: number;
    registration: string | null;
  };
};

function formatAppointmentTime(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }) + " UTC";
}

export function AdminAppointments() {
  const [status, setStatus] = useState("ALL");
  const [date, setDate] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ status });
    if (date) params.set("date", date);
    try {
      const response = await fetch(`/api/admin/appointments?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Could not load appointments.");
        setAppointments([]);
        return;
      }
      setAppointments(data.appointments);
      setSelected((current) =>
        current
          ? data.appointments.find((item: Appointment) => item.id === current.id) ?? null
          : null,
      );
    } catch {
      setError("Could not load appointments.");
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [status, date]);

  useEffect(() => {
    const initial = window.setTimeout(() => void loadAppointments(), 0);
    const fallbackTimer = window.setInterval(() => void loadAppointments(), 5_000);
    let eventSource: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      eventSource = new EventSource("/api/events/appointments");
      eventSource.addEventListener("appointments-changed", () => {
        void loadAppointments();
      });
    }
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(fallbackTimer);
      eventSource?.close();
    };
  }, [loadAppointments]);

  return (
    <Surface id="admin-appointments" className="workspace-section">
      <div className="surface-heading">
        <div>
          <h2>Appointment operations</h2>
          <p>Review upcoming and cancelled service appointments.</p>
        </div>
        <button type="button" className="button button-secondary" onClick={() => void loadAppointments()}>
          Refresh
        </button>
      </div>

      <div className="admin-filters">
        <label className="field" htmlFor="admin-status">
          Status
          <select
            id="admin-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </label>
        <label className="field" htmlFor="admin-date">
          Appointment date (UTC)
          <input
            id="admin-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      </div>

      {error && <p className="message message-error" role="alert">{error}</p>}
      {loading ? (
        <p className="empty-state" role="status">Loading appointments…</p>
      ) : appointments.length === 0 ? (
        <p className="empty-state">No appointments match these filters.</p>
      ) : (
        <div className="admin-layout">
          <ul className="appointment-list" aria-label="Appointments">
            {appointments.map((appointment) => (
              <li key={appointment.id}>
                <button
                  type="button"
                  className={[
                    "appointment-row",
                    selected?.id === appointment.id ? "appointment-row-selected" : "",
                  ].filter(Boolean).join(" ")}
                  aria-pressed={selected?.id === appointment.id}
                  onClick={() => setSelected(appointment)}
                >
                  <span>
                    <strong>{appointment.serviceName}</strong>
                    <span className="appointment-meta">
                      {appointment.customer.name} · {appointment.car.make} {appointment.car.model}
                    </span>
                  </span>
                  <span className="appointment-side">
                    <span className={`status-pill status-${appointment.status.toLowerCase()}`}>
                      {appointment.status}
                    </span>
                    <span className="appointment-time">{formatAppointmentTime(appointment.startsAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <aside className="appointment-detail" aria-label="Appointment details">
              <p className="eyebrow">Appointment detail</p>
              <h3>{selected.serviceName}</h3>
              <dl>
                <div><dt>Customer</dt><dd>{selected.customer.name}</dd></div>
                <div><dt>Vehicle</dt><dd>{selected.car.make} {selected.car.model} ({selected.car.year})</dd></div>
                <div>
                  <dt>Registration</dt>
                  <dd>{selected.car.registration || "Not provided"}</dd>
                </div>
                <div><dt>Scheduled</dt><dd>{formatAppointmentTime(selected.startsAt)}</dd></div>
                <div><dt>Status</dt><dd>{selected.status}</dd></div>
              </dl>
            </aside>
          )}
        </div>
      )}
    </Surface>
  );
}
