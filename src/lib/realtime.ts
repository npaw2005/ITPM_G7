type RealtimeSubscriber = (event: string) => void;

type RealtimeState = {
  subscribers: Set<RealtimeSubscriber>;
};

const realtimeState = globalThis as typeof globalThis & {
  __smartCarRealtime?: RealtimeState;
};

const state = realtimeState.__smartCarRealtime ?? { subscribers: new Set() };
realtimeState.__smartCarRealtime = state;

export function subscribeToAppointments(listener: RealtimeSubscriber) {
  state.subscribers.add(listener);
  return () => state.subscribers.delete(listener);
}

export function publishAppointmentChange() {
  for (const listener of state.subscribers) {
    listener("appointments-changed");
  }
}
