import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App singleton
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

// Default Google Auth Provider for basic login and Firestore access
const provider = new GoogleAuthProvider();
provider.setCustomParameters({
  prompt: 'select_account'
});

// Flag to indicate ongoing sign-in flow
let isSigningIn = false;
// Cache access token in memory (never in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string | null } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign-in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export interface AppAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  isPinAdmin?: boolean;
  isPinAppealOfficer?: boolean;
  role?: 'admin' | 'appeal_officer';
  pinRole?: 'admin' | 'appeal_officer';
  pinSessionId?: string;
  deviceLabel?: string;
  loggedInAt?: string;
}

export const DEFAULT_ADMIN_PIN = '951753';
export const APPEAL_OFFICER_PIN = '000111';
export const PIN_SESSION_KEY = 'appeal_app_admin_pin_session';
export const ACTIVE_PIN_ROLE_TAB_KEY = 'appeal_app_active_pin_role';

export const getPinSessionStorageKey = (role: 'admin' | 'appeal_officer') =>
  `${PIN_SESSION_KEY}_${role}`;

export const generatePinSessionId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ps_${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  const randomPart2 = Math.random().toString(36).slice(2, 12);
  return `ps_${Date.now().toString(36)}_${randomPart}${randomPart2}`;
};

export const getDeviceSessionLabel = (): string => {
  if (typeof navigator === 'undefined') return 'เว็บเบราว์เซอร์';
  const ua = navigator.userAgent || '';

  let browser = 'เบราว์เซอร์';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('OPR/') || ua.includes('Opera')) browser = 'Opera';
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';
  else if (ua.includes('Firefox/')) browser = 'Firefox';

  let os = 'อุปกรณ์อื่น';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} บน ${os}`.slice(0, 120);
};

const parseValidPinSession = (raw: string | null): AppAuthUser | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      (parsed.isPinAdmin || parsed.isPinAppealOfficer) &&
      typeof parsed.pinSessionId === 'string' &&
      parsed.pinSessionId.length >= 8 &&
      (parsed.pinRole === 'admin' ||
        parsed.pinRole === 'appeal_officer' ||
        parsed.role === 'admin' ||
        parsed.role === 'appeal_officer')
    ) {
      return {
        ...parsed,
        pinRole: parsed.pinRole || parsed.role,
      };
    }
  } catch (err) {
    console.error('Failed to parse PIN session', err);
  }
  return null;
};

export const getSavedPinAdminSession = (): AppAuthUser | null => {
  try {
    // Prefer the PIN role bound to the current browser tab so different PINs can stay active in separate tabs
    let tabRole: string | null = null;
    try {
      tabRole = sessionStorage.getItem(ACTIVE_PIN_ROLE_TAB_KEY);
    } catch {
      // Ignore sessionStorage errors
    }

    if (tabRole === 'admin' || tabRole === 'appeal_officer') {
      const roleSession = parseValidPinSession(localStorage.getItem(getPinSessionStorageKey(tabRole)));
      if (roleSession) return roleSession;
    }

    const fallbackSession =
      parseValidPinSession(localStorage.getItem(PIN_SESSION_KEY)) ||
      parseValidPinSession(localStorage.getItem(getPinSessionStorageKey('admin'))) ||
      parseValidPinSession(localStorage.getItem(getPinSessionStorageKey('appeal_officer')));

    if (fallbackSession) {
      if (fallbackSession.pinRole) {
        try {
          sessionStorage.setItem(ACTIVE_PIN_ROLE_TAB_KEY, fallbackSession.pinRole);
        } catch {
          // Ignore sessionStorage errors
        }
      }
      return fallbackSession;
    }

    // Clear legacy PIN sessions without a valid pinSessionId so single-device enforcement applies cleanly
    localStorage.removeItem(PIN_SESSION_KEY);
  } catch (err) {
    console.error('Failed to read PIN session', err);
  }
  return null;
};

export const savePinAdminSession = (user: AppAuthUser) => {
  try {
    const role: 'admin' | 'appeal_officer' =
      user.pinRole || (user.isPinAdmin ? 'admin' : 'appeal_officer');
    const serialized = JSON.stringify({ ...user, pinRole: role });
    localStorage.setItem(getPinSessionStorageKey(role), serialized);
    localStorage.setItem(PIN_SESSION_KEY, serialized);
    try {
      sessionStorage.setItem(ACTIVE_PIN_ROLE_TAB_KEY, role);
    } catch {
      // Ignore sessionStorage errors
    }
  } catch (err) {
    console.error('Failed to save PIN session', err);
  }
};

export const clearPinAdminSession = (role?: 'admin' | 'appeal_officer') => {
  try {
    if (role) {
      localStorage.removeItem(getPinSessionStorageKey(role));
      const latestParsed = parseValidPinSession(localStorage.getItem(PIN_SESSION_KEY));
      if (!latestParsed || latestParsed.pinRole === role) {
        localStorage.removeItem(PIN_SESSION_KEY);
      }
      try {
        if (sessionStorage.getItem(ACTIVE_PIN_ROLE_TAB_KEY) === role) {
          sessionStorage.removeItem(ACTIVE_PIN_ROLE_TAB_KEY);
        }
      } catch {
        // Ignore sessionStorage errors
      }
    } else {
      localStorage.removeItem(getPinSessionStorageKey('admin'));
      localStorage.removeItem(getPinSessionStorageKey('appeal_officer'));
      localStorage.removeItem(PIN_SESSION_KEY);
      try {
        sessionStorage.removeItem(ACTIVE_PIN_ROLE_TAB_KEY);
      } catch {
        // Ignore sessionStorage errors
      }
    }
  } catch (err) {
    console.error('Failed to clear PIN session', err);
  }
};

export const loginWithAdminPin = (inputPin: string, expectedPin: string = DEFAULT_ADMIN_PIN): AppAuthUser => {
  const cleanInput = (inputPin || '').trim();
  const cleanExpected = (expectedPin || DEFAULT_ADMIN_PIN).trim();
  const pinSessionId = generatePinSessionId();
  const deviceLabel = getDeviceSessionLabel();
  const loggedInAt = new Date().toISOString();

  // 1. PIN สำหรับเจ้าหน้าที่คุมอุทธรณ์: 000111 (มีอำนาจในการกดเสร็จสิ้น และตรวจดูสำนวนในเว็ปแอ๊พนี้ได้เท่านั้น)
  if (cleanInput === APPEAL_OFFICER_PIN || cleanInput === '000111') {
    const officerUser: AppAuthUser = {
      uid: 'officer-pin-' + Date.now(),
      email: 'appeal_officer@local',
      displayName: 'เจ้าหน้าที่คุมอุทธรณ์ (PIN)',
      photoURL: null,
      isPinAdmin: false,
      isPinAppealOfficer: true,
      role: 'appeal_officer',
      pinRole: 'appeal_officer',
      pinSessionId,
      deviceLabel,
      loggedInAt,
    };
    savePinAdminSession(officerUser);
    return officerUser;
  }

  // 2. PIN สำหรับผู้ดูแลระบบ: 951753 หรือรหัสที่ตั้งไว้
  if (cleanInput === cleanExpected || cleanInput === '951753') {
    const adminUser: AppAuthUser = {
      uid: 'admin-pin-' + Date.now(),
      email: 'naratipsrearj@gmail.com',
      displayName: 'ผู้ดูแลระบบ (Admin PIN)',
      photoURL: null,
      isPinAdmin: true,
      isPinAppealOfficer: false,
      role: 'admin',
      pinRole: 'admin',
      pinSessionId,
      deviceLabel,
      loggedInAt,
    };
    savePinAdminSession(adminUser);
    return adminUser;
  }

  throw new Error('รหัสผ่าน PIN ไม่ถูกต้อง โปรดตรวจสอบรหัสผ่านอีกครั้ง');
};

export const logout = async (pinRole?: 'admin' | 'appeal_officer') => {
  try {
    await signOut(auth);
  } catch (e) {
    console.warn('SignOut error or not signed in via Google', e);
  }
  cachedAccessToken = null;
  clearPinAdminSession(pinRole);
};

