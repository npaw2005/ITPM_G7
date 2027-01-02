import { subscribeToAppointments } from "@/lib/realtime";

export function GET(request: Request) {
  const encoder = new TextEncoder();
  let unsubscribe = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify({ changedAt: new Date().toISOString() })}\n\n`),
          );
        } catch {
          unsubscribe();
        }
      };

      unsubscribe = subscribeToAppointments(send);
      controller.enqueue(encoder.encode(": connected\n\n"));
    },
    cancel() {
      unsubscribe();
    },
  });

  request.signal.addEventListener("abort", () => unsubscribe(), { once: true });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
    },
  });
}
