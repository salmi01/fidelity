export const statuses = {
  UNAUTHENTICATED: 401,
  PILOT_REQUIRED: 403,
  FORBIDDEN: 403,
  INVALID_ORIGIN: 403,
  NOT_FOUND: 404,
  SLUG_TAKEN: 409,
  INVALID_INPUT: 422,
  UNEXPECTED: 500,
} as const;

export class AccessError extends Error {
  constructor(readonly code: keyof typeof statuses) {
    super(code);
  }
}
