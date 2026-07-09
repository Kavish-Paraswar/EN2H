/**
 * Payload embedded in the JWT access token.
 * Minimal surface area — only what is needed for authorization checks.
 */
export interface JwtPayload {
  sub: string;  // user UUID
  email: string;
}

/**
 * Payload embedded in the JWT refresh token.
 */
export interface JwtRefreshPayload {
  sub: string;
  email: string;
}
