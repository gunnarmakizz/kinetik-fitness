import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, reauthenticateWithPopup, reauthenticateWithCredential, signOut, onAuthStateChanged } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
// Keep a copy on the phone, so entries made without signal survive closing the app and sync later
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
}, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function logFirestoreError(err, operationType, path) {
  console.error('Firestore error:', operationType, path, err?.code || '', err?.message || String(err));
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

// Android's own Google account picker, present in app builds from 2.4.0
const nativeGoogle = () => window.Capacitor?.Plugins?.GoogleSignIn;

async function signInNatively(user) {
  const { idToken } = await nativeGoogle().signIn();
  const credential = GoogleAuthProvider.credential(idToken);
  return user ? reauthenticateWithCredential(user, credential) : signInWithCredential(auth, credential);
}

// Closing the dialog always gives control back to the user
function openSignInDialog(useBrowser) {
  const dialog = document.getElementById('signin-dialog');
  document.getElementById('signin-embedded').hidden = !useBrowser;
  document.getElementById('signin-waiting').hidden = useBrowser;
  document.getElementById('signin-close').textContent = useBrowser ? 'Not now' : 'Cancel';
  const closed = new Promise((_, reject) => {
    dialog.addEventListener('close', () => {
      reject(Object.assign(new Error('Sign-in cancelled'), { code: 'auth/cancelled-by-user' }));
    }, { once: true });
  });
  if (!dialog.open) dialog.showModal();
  return { dialog, closed };
}

// Pass the current user to have them confirm their account instead
export async function signInWithGoogle(user = null) {
  if (normalizeLocalhostRedirect()) return null;
  const native = Boolean(nativeGoogle());
  if (isEmbeddedApp() && !native) return openSignInDialog(true).closed;

  const { dialog, closed } = openSignInDialog(false);
  try {
    const provider = new GoogleAuthProvider();
    const attempt = native ? signInNatively(user) : user ? reauthenticateWithPopup(user, provider) : signInWithPopup(auth, provider);
    const result = await Promise.race([attempt, closed]);
    document.getElementById('popup-fallback-banner').hidden = true;
    dialog.close();
    return result.user;
  } catch (err) {
    const code = err?.code || '';
    if (native && code !== 'auth/cancelled-by-user') {
      // Keep the dialog open and offer the browser instead
      console.error('Google sign-in failed:', code, err?.message);
      return openSignInDialog(true).closed;
    }
    dialog.close();
    if (
      window.self !== window.top ||
      code === 'auth/popup-blocked' ||
      code === 'auth/unauthorized-domain'
    ) {
      showPopupFallback();
    }
    throw err;
  }
}

// Google only deletes an account soon after signing in. Fails without a connection.
export async function confirmRecentSignIn(user) {
  await user.getIdToken(true);
  const { authTime, issuedAtTime } = await user.getIdTokenResult();
  if (Date.parse(issuedAtTime) - Date.parse(authTime) > 4 * 60000) await signInWithGoogle(user);
}

export { signOut, onAuthStateChanged };
