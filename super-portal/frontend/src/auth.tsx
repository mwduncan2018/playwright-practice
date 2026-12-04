import { createContext, useContext } from 'react';

export interface CurrentUser {
  username: string;
  name: string;
  email: string;
  roles: string[];
  isAdmin: boolean;
}

export interface Auth {
  user: CurrentUser;
  /** The current access token for API calls. Mirrors sessionStorage['token'] and refreshes from /api/me if cleared. */
  getToken(): Promise<string>;
  signOut(): void;
  /** Keycloak's own account page. */
  accountUrl: string;
}

interface AppConfig {
  keycloakUrl: string;
  realm: string;
  clientId: string;
}

interface MeResponse {
  username: string;
  name: string;
  email: string;
  roles: string[];
  is_admin: boolean;
  token: string;
}

const TOKEN_STORAGE_KEY = 'token';

async function fetchMe(): Promise<MeResponse> {
  const response = await fetch('/api/me', { headers: { Accept: 'application/json' } });
  if (response.status === 401) {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    // A full reload lets oauth2-proxy redirect the browser to Keycloak to establish a new session.
    window.location.reload();
    return new Promise<never>(() => {});
  }
  if (!response.ok) throw new Error(`Couldn't load the signed-in user (error ${response.status}).`);
  return (await response.json()) as MeResponse;
}

/**
 * Loads the signed-in user and access token from behind oauth2-proxy, storing the token in
 * sessionStorage. oauth2-proxy has already authenticated the browser before serving this page.
 */
export async function startAuth(): Promise<Auth> {
  const [configResponse, me] = await Promise.all([fetch('/config.json'), fetchMe()]);
  if (!configResponse.ok) throw new Error(`Couldn't load the app settings (error ${configResponse.status}).`);
  const config = (await configResponse.json()) as AppConfig;

  sessionStorage.setItem(TOKEN_STORAGE_KEY, me.token);

  const accountUrl =
    `${config.keycloakUrl}/realms/${encodeURIComponent(config.realm)}/account` +
    `?referrer=${encodeURIComponent(config.clientId)}&referrer_uri=${encodeURIComponent(window.location.href)}`;

  return {
    user: {
      username: me.username,
      name: me.name,
      email: me.email,
      roles: me.roles,
      isAdmin: me.is_admin,
    },
    async getToken() {
      const stored = sessionStorage.getItem(TOKEN_STORAGE_KEY);
      if (stored) return stored;
      const refreshed = await fetchMe();
      sessionStorage.setItem(TOKEN_STORAGE_KEY, refreshed.token);
      return refreshed.token;
    },
    signOut() {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      window.location.assign('/oauth2/sign_out?rd=%2Fsigned-out');
    },
    accountUrl,
  };
}

const AuthContext = createContext<Auth | null>(null);
export const AuthProvider = AuthContext.Provider;

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
