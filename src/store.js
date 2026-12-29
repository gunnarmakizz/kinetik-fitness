// Saving to the account, without losing anything if the database library crashes.
// After a crash it saves nothing more until the app restarts. So until a save is safely in the library's
// own copy on this phone, it is remembered here. After a crash it goes to the phone, and is sent after the restart.
import { deleteDoc, doc, getDocFromCache, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';

export const UNSENT_KEY = 'kinetik.unsent.v1';
const isCrash = (err) => /INTERNAL ASSERTION FAILED/.test(err?.message || String(err));
const keyOf = (uid) => `${UNSENT_KEY}:${uid}`;
const never = () => new Promise(() => {});

let crashed = false;
let onCrash = () => {};
const unsure = new Map();

function readUnsent(uid) {
  try {
    const list = JSON.parse(localStorage.getItem(keyOf(uid)));
    return Array.isArray(list) ? list.filter((op) => op?.id && typeof op.path === 'string') : [];
  } catch {
    return [];
  }
}
function writeUnsent(uid, list) {
  try {
    if (list.length) localStorage.setItem(keyOf(uid), JSON.stringify(list));
    else localStorage.removeItem(keyOf(uid));
    return true;
  } catch {
    return false;
  }
}
const keep = (op) => writeUnsent(op.uid, [...readUnsent(op.uid).filter((o) => o.id !== op.id), op]);
function settle(op) {
  unsure.delete(op.id);
  const list = readUnsent(op.uid);
  if (list.some((o) => o.id === op.id)) writeUnsent(op.uid, list.filter((o) => o.id !== op.id));
}

function noteCrash() {
  if (crashed) return;
  crashed = true;
  unsure.forEach(keep);
  onCrash(unsure.size > 0);
}

function run(op) {
  if (crashed) {
    if (!keep(op)) return Promise.reject(new Error('No room on this phone'));
    onCrash(true);
    return never();
  }
  unsure.set(op.id, op);
  const ref = doc(db, op.path);
  try {
    const sent = op.data ? setDoc(ref, op.data, { merge: Boolean(op.merge) }) : deleteDoc(ref);
    // The library works in order, so once this read answers, the save before it is on the phone
    getDocFromCache(ref).catch((err) => { if (isCrash(err)) noteCrash(); }).then(() => { if (!crashed) settle(op); });
    return sent.catch((err) => {
      // A crash also refuses saves that were on their way to the phone's copy
      if (!crashed && !isCrash(err)) throw err;
      noteCrash();
      if (!keep(op)) throw err;
      return never();
    });
  } catch (err) {
    if (!isCrash(err)) { settle(op); throw err; }
    noteCrash();
    return never();
  }
}

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const saveDoc = (ref, data, { merge = false } = {}) => run({ id: newId(), uid: auth.currentUser?.uid || '', path: ref.path, data, merge });
export const removeDoc = (ref) => run({ id: newId(), uid: auth.currentUser?.uid || '', path: ref.path, data: null });

// Send what a crash held back, in the order it was made
export function sendUnsent(uid, onError) {
  for (const op of readUnsent(uid)) run({ ...op, uid }).catch((err) => onError(err, op.path));
}

// Calls back with true when something is waiting to be saved
export function watchForCrash(callback) {
  onCrash = callback;
  window.addEventListener('error', (e) => { if (isCrash(e.error || e.message)) noteCrash(); });
  window.addEventListener('unhandledrejection', (e) => { if (isCrash(e.reason)) noteCrash(); });
}
