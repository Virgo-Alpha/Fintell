import {
  createSeedPosts,
  createSeedUsers,
  SYNTHETIC_DEMO_CREDENTIALS,
  type StoredMockPost,
  type StoredMockUser,
} from "./fixtures";

export const MOCK_STORAGE_NAMESPACE = "fintell:demo:v1";
export const MOCK_POSTS_KEY = `${MOCK_STORAGE_NAMESPACE}:posts`;
export const MOCK_USERS_KEY = `${MOCK_STORAGE_NAMESPACE}:users`;
/** Separate mock-only session identity key (never stores passwords or tokens) */
export const MOCK_SESSION_KEY = `${MOCK_STORAGE_NAMESPACE}:session_username`;

export interface MockStateStore {
  getUsers(): StoredMockUser[];
  saveUsers(users: StoredMockUser[]): void;
  getPosts(): StoredMockPost[];
  savePosts(posts: StoredMockPost[]): void;
  getSessionUsername(): string | null;
  setSessionUsername(username: string | null): void;
  getPassword(username: string): string | undefined;
  setPassword(username: string, password: string): void;
  reset(): void;
}

function safeReadStorage<T>(key: string): T | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: unknown): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private browsing errors in mock demo mode
  }
}

function safeRemoveStorage(key: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

function createInitialPasswordMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const cred of SYNTHETIC_DEMO_CREDENTIALS) {
    map.set(cred.username.toLowerCase(), cred.password);
  }
  return map;
}

export function createMockStateStore(): MockStateStore {
  // In-memory credential simulation only — never persisted to localStorage.
  let passwords = createInitialPasswordMap();
  let memoryUsers: StoredMockUser[] | null = null;
  let memoryPosts: StoredMockPost[] | null = null;
  let memorySession: string | null | undefined = undefined;

  function loadUsers(): StoredMockUser[] {
    if (memoryUsers) return memoryUsers;
    const stored = safeReadStorage<StoredMockUser[]>(MOCK_USERS_KEY);
    if (Array.isArray(stored) && stored.length > 0) {
      memoryUsers = stored;
      return stored;
    }
    const seeded = createSeedUsers();
    memoryUsers = seeded;
    safeWriteStorage(MOCK_USERS_KEY, seeded);
    return seeded;
  }

  function loadPosts(): StoredMockPost[] {
    if (memoryPosts) return memoryPosts;
    const stored = safeReadStorage<StoredMockPost[]>(MOCK_POSTS_KEY);
    if (Array.isArray(stored)) {
      memoryPosts = stored;
      return stored;
    }
    const seeded = createSeedPosts();
    memoryPosts = seeded;
    safeWriteStorage(MOCK_POSTS_KEY, seeded);
    return seeded;
  }

  return {
    getUsers() {
      return loadUsers().map((u) => ({ ...u }));
    },
    saveUsers(users) {
      memoryUsers = users.map((u) => ({ ...u }));
      safeWriteStorage(MOCK_USERS_KEY, memoryUsers);
    },
    getPosts() {
      return loadPosts().map((p) => ({ ...p, tags: [...p.tags] }));
    },
    savePosts(posts) {
      memoryPosts = posts.map((p) => ({ ...p, tags: [...p.tags] }));
      safeWriteStorage(MOCK_POSTS_KEY, memoryPosts);
    },
    getSessionUsername() {
      if (memorySession !== undefined) return memorySession;
      const stored = safeReadStorage<string | null>(MOCK_SESSION_KEY);
      memorySession =
        typeof stored === "string" && stored.length > 0 ? stored : null;
      return memorySession;
    },
    setSessionUsername(username) {
      memorySession = username;
      if (username) {
        safeWriteStorage(MOCK_SESSION_KEY, username);
      } else {
        safeRemoveStorage(MOCK_SESSION_KEY);
      }
    },
    getPassword(username) {
      return passwords.get(username.toLowerCase());
    },
    setPassword(username, password) {
      passwords.set(username.toLowerCase(), password);
    },
    reset() {
      passwords = createInitialPasswordMap();
      memoryUsers = createSeedUsers();
      memoryPosts = createSeedPosts();
      memorySession = null;
      safeWriteStorage(MOCK_USERS_KEY, memoryUsers);
      safeWriteStorage(MOCK_POSTS_KEY, memoryPosts);
      safeRemoveStorage(MOCK_SESSION_KEY);
    },
  };
}
