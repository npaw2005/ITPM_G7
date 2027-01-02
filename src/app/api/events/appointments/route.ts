import { subscribeToAppointments } from "@/lib/realtime";
import { requireAdmin } from "@/lib/authorization";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });

  try {
    requireAdmin(session.role);
  } catch {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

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
