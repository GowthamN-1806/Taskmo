export const REFRESH_COOKIE_NAME = 'taskflow_refresh_token';
export const REFRESH_COOKIE_PATH = '/api/auth';
export const BCRYPT_SALT_ROUNDS = 10;

export interface JwtPayload {
  sub: string;
  email: string;
  sid: string;
}

export interface AuthenticatedUser {
  userId: string;
  email: string;
  sessionId: string;
}
