# Service booking

The booking slice is a local demonstration; availability and service choices
are fixed defaults because the project does not have an administration or
service-catalogue feature yet.

## Booking defaults

- The service choices are Standard service, Oil and filter service, and Vehicle
  inspection. These are labels for a booking only, not maintenance advice.
- Slots are one hour long, start on the hour from 09:00 through 16:00 UTC, and
  are offered Monday through Friday. Times are displayed in UTC.
- A slot is globally exclusive, regardless of customer, car, or selected
  service. Past slots are never offered.
- Customers may cancel a future booking. Cancelling releases its slot for
  another booking; past bookings cannot be cancelled.
- Booking and cancellation endpoints require an authenticated customer and
  enforce car and booking ownership.

The slot schedule, catalogue, time zone, duration, and cancellation behavior
are implementation defaults for this demo and can be replaced when product
rules are established.

## API

- `GET /api/bookings?date=YYYY-MM-DD` returns remaining future slots for the
  date and the customer's upcoming bookings.
- `POST /api/bookings` accepts `{ "carId", "serviceName", "startsAt" }`, where
  `startsAt` is an ISO UTC timestamp.
- `DELETE /api/bookings/{id}` cancels an owned future booking.
- `GET /api/admin/appointments?status=ALL&date=YYYY-MM-DD` lists appointment
  records for authenticated administrators. Status must be `ALL`, `BOOKED`,
  `CANCELLED`, or `COMPLETED`; the date filter is optional and uses UTC.
  The response exposes only the customer name and operational car details
  (`make`, `model`, `year`, and registration) required for service visibility.
- `GET /api/events/appointments` provides a server-sent event stream. Booking
  creation and cancellation publish `appointments-changed` immediately; the
  admin UI also keeps a 5-second fallback refresh for database changes made
  outside the application routes. Subscription requires an authenticated
  administrator; unauthenticated and customer sessions receive 401/403.

The database enforces one active booking per start time with a partial unique
index, so simultaneous booking requests cannot claim the same slot.
