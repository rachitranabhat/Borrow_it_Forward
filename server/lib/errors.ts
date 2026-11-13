/**
 * An error that is safe to show to the person using the app. Anything that is
 * not an AppError is logged on the server and reported as a generic failure,
 * so internal details never reach the client.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: Record<string, unknown>) =>
  new AppError(400, "invalid_input", message, details);

export const unauthenticated = () =>
  new AppError(401, "not_signed_in", "Please sign in to continue.");

export const forbidden = (code: string, message: string) => new AppError(403, code, message);

export const notFound = (what: string) =>
  new AppError(404, "not_found", `We couldn't find that ${what}.`);

export const conflict = (code: string, message: string, details?: Record<string, unknown>) =>
  new AppError(409, code, message, details);
