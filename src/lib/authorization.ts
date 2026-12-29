export function requireOwner(ownerId: string, sessionUserId: string) {
  if (ownerId !== sessionUserId) {
    const error = new Error("Forbidden");
    error.name = "ForbiddenError";
    throw error;
  }
}
