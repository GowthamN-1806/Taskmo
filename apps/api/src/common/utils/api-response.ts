export interface ApiResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: {
    code: string;
    statusCode: number;
    details?: string[];
  };
  path: string;
  timestamp: string;
}

/**
 * Explicit response helper used by controllers so we keep a predictable
 * { success, message, data } contract without a global interceptor that could
 * interfere with Swagger schemas, 204 responses, or streamed file downloads.
 */
export function createApiResponse<T>(message: string, data: T): ApiResponse<T> {
  return {
    success: true,
    message,
    data,
  };
}
