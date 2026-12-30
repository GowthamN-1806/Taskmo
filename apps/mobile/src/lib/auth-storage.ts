import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'taskflow_access_token';
const REFRESH_TOKEN_KEY = 'taskflow_refresh_token';

let cachedAccessToken: string | null = null;
let cachedRefreshToken: string | null = null;

export async function loadStoredTokens(): Promise<{
  accessToken: string | null;
  refreshToken: string | null;
}> {
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  ]);
  cachedAccessToken = accessToken;
  cachedRefreshToken = refreshToken;
  return { accessToken, refreshToken };
}

export function getMemoryAccessToken(): string | null {
  return cachedAccessToken;
}

export async function getStoredRefreshToken(): Promise<string | null> {
  if (cachedRefreshToken) return cachedRefreshToken;
  cachedRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  return cachedRefreshToken;
}

export async function saveTokens(
  accessToken: string,
  refreshToken?: string,
): Promise<void> {
  cachedAccessToken = accessToken;
  const ops: Promise<void>[] = [
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
  ];
  if (refreshToken) {
    cachedRefreshToken = refreshToken;
    ops.push(SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken));
  }
  await Promise.all(ops);
}

export async function clearStoredTokens(): Promise<void> {
  cachedAccessToken = null;
  cachedRefreshToken = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}
