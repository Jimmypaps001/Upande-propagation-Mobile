import { create } from 'zustand';
import { storage, StorageKeys } from '@/src/services/storage';
import { loginToServer } from '@/src/services/auth-api';
import { verifyServer } from '@/src/services/url';
import { reportInstall } from '@/src/devices/install-register';

interface AuthState {
  hydrated: boolean;
  hasSession: boolean;
  email: string | null;
  fullName: string | null;
  baseUrl: string | null;
  /** The ERPNext server this phone signs in to, chosen once on the server screen. */
  server: string | null;
  busy: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  login: (url: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  /** Check the address answers as an ERPNext site, then keep it. Throws a message for the screen. */
  setServer: (raw: string) => Promise<string>;
  /** Forget the server so the server screen asks again. */
  clearServer: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  hydrated: false,
  hasSession: false,
  email: null,
  fullName: null,
  baseUrl: null,
  server: null,
  busy: false,
  error: null,

  /** Read the session off disk once at launch, before anything routes. */
  async hydrate() {
    const [cookie, baseUrl, email, fullName, backup] = await Promise.all([
      storage.get(StorageKeys.cookie),
      storage.get(StorageKeys.instanceUrl),
      storage.get(StorageKeys.emailBackup),
      storage.get(StorageKeys.fullName),
      storage.get(StorageKeys.instanceUrlBackup),
    ]);
    set({
      hydrated: true,
      hasSession: !!(cookie && baseUrl),
      baseUrl,
      email,
      fullName,
      server: backup || baseUrl || null,
    });
  },

  async setServer(raw) {
    const server = await verifyServer(raw);
    await storage.set(StorageKeys.instanceUrlBackup, server);
    set({ server, error: null });
    return server;
  },

  async clearServer() {
    await storage.remove(StorageKeys.instanceUrlBackup);
    set({ server: null, error: null });
  },

  async login(url, email, password) {
    set({ busy: true, error: null });
    try {
      const res = await loginToServer(url, email, password);
      set({
        busy: false,
        hasSession: true,
        baseUrl: res.baseUrl,
        email: res.email,
        fullName: res.fullName,
        error: null,
      });
      // The device register: which phones run this app, and who signed in on which build.
      reportInstall({ reason: 'login', user: res.email });
      return true;
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : 'Could not sign in.' });
      return false;
    }
  },

  /**
   * Sign out, keeping the server address and the email. The next person at
   * this phone is almost always the same person at the same unit, and making
   * them retype the server is how a shift starts badly.
   */
  async logout() {
    await storage.clearExcept([
      StorageKeys.instanceUrl,
      StorageKeys.instanceUrlBackup,
      StorageKeys.emailBackup,
      StorageKeys.unit,
      StorageKeys.unitCompany,
      StorageKeys.unitsCache,
    ]);
    set({ hasSession: false, fullName: null, error: null });
  },

  clearError() {
    set({ error: null });
  },
}));
