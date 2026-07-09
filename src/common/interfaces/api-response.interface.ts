/**
 * Standardised API response envelope.
 * All endpoints return this shape — ensures consumers
 * can always rely on the same contract.
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  timestamp: string;
}

/**
 * Standardised error response envelope.
 */
export interface ApiErrorResponse {
  success: false;
  message: string;
  error: string;
  statusCode: number;
  timestamp: string;
  path: string;
}
