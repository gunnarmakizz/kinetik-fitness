import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: u?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) || []
    }
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function normalizeLocalhostRedirect() {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return true;
  }
  return false;
}

export function showPopupFallback() {
  const banner = document.getElementById('popup-fallback-banner');
  const link = document.getElementById('open-browser-signin');
  if (banner && link) {
    link.href = window.location.href;
    banner.hidden = false;
  }
}

// Google refuses sign-in inside embedded app windows, and there its page would replace Kinetik with no way back
function isEmbeddedApp() {
  return window.Capacitor?.isNativePlatform?.() === true || /; wv\)/.test(navigator.userAgent);
}

export async function signInWithGoogle() {
  if (normalizeLocalhostRedirect()) return null;
  const embedded = isEmbeddedApp();
  const dialog = document.getElementById('signin-dialog');
  document.getElementById('signin-embedded').hidden = !embedded;
  document.getElementById('signin-waiting').hidden = embedded;
  document.getElementById('signin-close').textContent = embedded ? 'Not now' : 'Cancel';

  // Closing the dialog always gives control back to the user
  const closed = new Promise((_, reject) => {
    dialog.addEventListener('close', () => {
      reject(Object.assign(new Error('Sign-in cancelled'), { code: 'auth/cancelled-by-user' }));
    }, { once: true });
  });
  if (!dialog.open) dialog.showModal();
  if (embedded) return closed;

  try {
    const result = await Promise.race([signInWithPopup(auth, new GoogleAuthProvider()), closed]);
    document.getElementById('popup-fallback-banner').hidden = true;
    return result.user;
  } catch (err) {
    const code = err?.code || '';
    if (
      window.self !== window.top ||
      code === 'auth/popup-blocked' ||
      code === 'auth/unauthorized-domain'
    ) {
      showPopupFallback();
    }
    throw err;
  } finally {
    dialog.close();
  }
}

export { signOut, onAuthStateChanged };
