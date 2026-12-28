import {
  collection,
  addDoc,
  deleteDoc,
  getDocsFromServer,
  doc,
  setDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  terminate,
  clearIndexedDbPersistence
} from 'firebase/firestore';
import { deleteUser } from 'firebase/auth';
import {
  auth,
  db,
  OperationType,
  logFirestoreError,
  signInWithGoogle,
  confirmRecentSignIn,
  signOut,
  onAuthStateChanged,
  normalizeLocalhostRedirect
} from './firebase.js';
import { EXERCISES, EX_MAP, BONUS_REPS, MUSCLES, BUILT_IN_ROUTINES, PLAN_GOALS } from './data.js';
import { FOODS } from './foods.js';

normalizeLocalhostRedirect();

// Service worker. An open app that is behind the live version restarts when the user comes back to it,
// but never during a workout or while something is half typed.
if ('serviceWorker' in navigator) {
  const isOutdated = async () => {
    const script = document.querySelector('script[type="module"][src^="/assets/"]')?.src;
    return Boolean(script && navigator.serviceWorker.controller && (await caches.keys()).length && !(await caches.match(script)));
  };
  const isBusy = () => Boolean(state.activeSession || goalsEdited || document.querySelector('dialog[open]') ||
    [...document.querySelectorAll('#meal-form input')].some((i) => i.value));
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      document.addEventListener('visibilitychange', async () => {
        if (document.hidden) return;
        if (navigator.onLine && !isBusy() && await isOutdated().catch(() => false)) location.reload();
        else reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}

// One-tap PWA Install prompt
let deferredInstallPrompt = null;
const installBtn = document.getElementById('install-app-btn');
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn && !isStandalone) installBtn.hidden = false;
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installBtn) installBtn.hidden = true;
  showToast('Kinetik installed!');
});
if (installBtn && !isStandalone && isIOS) installBtn.hidden = false;
installBtn?.addEventListener('click', async () => {
  settingsDlg.close();
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.hidden = true;
  } else if (isIOS) {
    showToast('Tap Share → Add to Home Screen');
  }
});

// Fallback for dialog[closedby="any"] (Safari)
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, d) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

// Helpers
const dayKey = (d = new Date()) => new Date(d).toLocaleDateString('en-CA');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clampNum = (v, min = 0, max = 100000, fallback = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
const epley = (w, r) => {
  const nw = clampNum(w, 0, 5000, 0);
  const nr = clampNum(r, 0, 500, 0);
  if (nw <= 0 || nr <= 0) return 0;
  return nr <= 1 ? nw : Math.round(nw * (1 + nr / 30));
};
const roundToInc = (val, inc) => {
  if (!Number.isFinite(val)) return 0;
  return inc > 0 ? Math.round(val / inc) * inc : Math.round(val);
};
const csvCell = (val) => {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};
const fmtShortDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const fmtDay = (key) => {
  const d = new Date(`${key}T12:00:00`);
  return Number.isNaN(d.getTime()) ? String(key) : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};
const addDays = (key, n) => {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
const BOLT = '<svg class="bolt" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2 4.5 13.6h6L9.2 22l9.3-12h-6.2z"/></svg>';

const confirmTimers = new WeakMap();
function confirmTap(btn) {
  if (!btn) return false;
  if (btn.dataset.armed) {
    clearTimeout(confirmTimers.get(btn));
    confirmTimers.delete(btn);
    delete btn.dataset.armed;
    btn.textContent = btn.dataset.label;
    return true;
  }
  btn.dataset.armed = '1';
  btn.dataset.label = btn.textContent.trim();
  btn.textContent = 'Tap again';
  const tid = setTimeout(() => {
    confirmTimers.delete(btn);
    if (btn.dataset.armed) {
      delete btn.dataset.armed;
      btn.textContent = btn.dataset.label;
    }
  }, 3000);
  confirmTimers.set(btn, tid);
  return false;
}

// Everything kept on the phone belongs to the signed-in account, or to a guest when nobody is signed in
const ACCOUNT_KEY = 'kinetik.account.v1';
const SESSION_KEY = 'kinetik.activeSession.v1';
const CHECKINS_KEY = 'kinetik.checkIns.v1';
const PU_DONE_KEY = 'kinetik.puDone.v1';
const GOALS_KEY = 'kinetik.weeklyGoals.v1';
const SETTINGS_KEY = 'kinetik.settings.v1';
function readPhone(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writePhone(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}
let accountId = readPhone(ACCOUNT_KEY) || '';
const keyFor = (base, account = accountId) => (account ? `${base}:${account}` : base);
function readPhoneObject(base, account) {
  try {
    const parsed = JSON.parse(readPhone(keyFor(base, account)));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function sanitizeActiveSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : 'Workout';
  if (!Array.isArray(raw.exercises)) return null;
  const exercises = raw.exercises
    .filter((ex) => ex && typeof ex.id === 'string' && ex.id.trim())
    .map((ex) => {
      const sets = Array.isArray(ex.sets)
        ? ex.sets.map((s) => {
            const set = {
              w: clampNum(s?.w, 0, 5000, 0),
              r: Math.round(clampNum(s?.r, 0, 500, 0)),
              done: Boolean(s?.done)
            };
            // Used by the Plus Ultra finishers: planned reps, and the added drop set
            const plan = Math.round(clampNum(s?.plan, 0, 500, 0));
            if (plan > 0) set.plan = plan;
            if (s?.drop === true) set.drop = true;
            return set;
          })
        : [];
      return { id: ex.id.trim(), sets: sets.length ? sets : [{ w: 0, r: 8, done: false }] };
    });
  const session = { name, exercises };
  // Set once Finish has been tapped, so a retry updates the same workout instead of duplicating it
  if (/^[A-Za-z0-9]{20}$/.test(raw.docId) && !Number.isNaN(Date.parse(raw.finishedAt))) {
    session.docId = raw.docId;
    session.finishedAt = raw.finishedAt;
  }
  return session;
}

function saveActiveSession() {
  writePhone(keyFor(SESSION_KEY), state.activeSession ? JSON.stringify(state.activeSession) : null);
}
const loadActiveSession = (account) => sanitizeActiveSession(readPhoneObject(SESSION_KEY, account));

// Daily check-in & Plus Ultra persistence
const VALID_FEELS = ['easy', 'normal', 'push'];
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const FEEL_FEEDBACK = {
  easy: 'Showing up counts. Keep it light (-10%), hit clean reps, and leave with energy.',
  normal: 'Solid day. Aim for 1 extra clean rep on your last set today.'
};

function normalizeFeel(val) {
  return VALID_FEELS.includes(val) ? val : 'normal';
}

function loadCheckIns(account) {
  return Object.fromEntries(Object.entries(readPhoneObject(CHECKINS_KEY, account))
    .filter(([day, feel]) => DAY_KEY_RE.test(day) && VALID_FEELS.includes(feel)));
}
const saveCheckIns = (map) => writePhone(keyFor(CHECKINS_KEY), JSON.stringify(map));

// Which weekly goal applied from which day, so changing it today never rewrites past rest days
function loadGoals(account) {
  return Object.fromEntries(Object.entries(readPhoneObject(GOALS_KEY, account))
    .filter(([day, goal]) => DAY_KEY_RE.test(day) && goal >= 1 && goal <= 7));
}
function noteWeeklyGoal(goal) {
  const goals = loadGoals();
  const last = Object.keys(goals).sort().pop();
  if (goals[last] === goal) return;
  goals[last ? dayKey() : '2000-01-01'] = goal;
  writePhone(keyFor(GOALS_KEY), JSON.stringify(goals));
}

// A Strong streak grows with every Strong check-in. Days without a check-in are rest days: they keep the
// streak while they fit the weekly goal (goal 4 = 3 rest days in any 7). A Good or Tired check-in ends it.
const UNLOCK_DAYS = 4;
function getStreak(checkIns = loadCheckIns()) {
  const today = dayKey();
  const allowance = Math.max(0, 7 - state.weeklyGoal);
  const goals = Object.entries(loadGoals()).sort(([a], [b]) => a.localeCompare(b));
  const allowanceOn = (key) => 7 - (goals.filter(([from]) => from <= key).pop()?.[1] ?? state.weeklyGoal);
  const days = Object.keys(checkIns).filter((k) => k <= today).sort();
  let count = 0;
  let marks = {}; // day -> 'strong' | 'rest', for the current streak only
  const restsBefore = (key) => {
    let n = 0;
    for (let i = 1; i <= 6; i++) if (marks[addDays(key, -i)] === 'rest') n++;
    return n;
  };
  for (let key = days[0]; key && key <= today; key = addDays(key, 1)) {
    const feel = checkIns[key];
    if (feel === 'push') {
      count++;
      marks[key] = 'strong';
    } else if (feel) {
      count = 0;
      marks = {};
    } else if (count && key !== today) {
      if (restsBefore(key) < allowanceOn(key)) {
        marks[key] = 'rest';
      } else {
        count = 0;
        marks = {};
      }
    }
  }
  const nextOpenDay = checkIns[today] ? addDays(today, 1) : today;
  return {
    count,
    marks,
    allowance,
    restsLeft: Math.max(0, allowance - restsBefore(nextOpenDay)),
    alive: count >= UNLOCK_DAYS,
    open: count >= UNLOCK_DAYS && checkIns[today] === 'push'
  };
}

function loadPuDone(account) {
  return Object.fromEntries(Object.entries(readPhoneObject(PU_DONE_KEY, account))
    .filter(([day, ids]) => DAY_KEY_RE.test(day) && Array.isArray(ids))
    .map(([day, ids]) => [day, ids.filter((id) => typeof id === 'string')]));
}
const savePuDone = (map) => writePhone(keyFor(PU_DONE_KEY), JSON.stringify(map));

// Remember which finishers were done today, after their workout is saved
function rememberFinishers(ids) {
  if (!ids.length) return;
  const map = loadPuDone();
  const today = dayKey();
  map[today] = [...new Set([...(map[today] || []), ...ids])];
  savePuDone(map);
}

// Settings: the phone keeps a copy, plus any change the server has not been given yet
const DEFAULT_SETTINGS = { unit: 'lb', weeklyGoal: 4, equip: 'gym', calorieTarget: 2200, proteinTarget: 150, carbsTarget: 220, fatTarget: 70 };
const cleanSettings = (d) => ({
  unit: d?.unit === 'kg' ? 'kg' : 'lb',
  weeklyGoal: Math.round(clampNum(d?.weeklyGoal ?? NaN, 1, 7, 4)),
  equip: ['gym', 'db', 'bw'].includes(d?.equip) ? d.equip : 'gym',
  calorieTarget: Math.round(clampNum(d?.calorieTarget ?? NaN, 800, 10000, 2200)),
  proteinTarget: Math.round(clampNum(d?.proteinTarget ?? NaN, 20, 500, 150)),
  carbsTarget: Math.round(clampNum(d?.carbsTarget ?? NaN, 0, 1500, 220)),
  fatTarget: Math.round(clampNum(d?.fatTarget ?? NaN, 10, 400, 70))
});
function loadSettings(account) {
  const { values, pending } = readPhoneObject(SETTINGS_KEY, account);
  if (!values) return null;
  const clean = cleanSettings(values);
  return { values: clean, pending: Object.fromEntries(Object.keys(clean).filter((k) => pending && k in pending).map((k) => [k, clean[k]])) };
}
const startSettings = loadSettings();
let pendingSettings = startSettings?.pending || {};
let settingsOnServer = null; // unknown until the server answers
let goalsEdited = false;

// State
const state = {
  user: null,
  ...DEFAULT_SETTINGS,
  ...startSettings?.values,
  feel: normalizeFeel(loadCheckIns()[dayKey()]), // easy | normal | push
  planGoal: 'all',
  recIndex: 0,
  customRoutines: [],
  workouts: [],
  nutritionLogs: [],
  selectedDay: dayKey(),
  activeSession: loadActiveSession()
};

let unsubs = [];

// Weights are kept in lb. Exact quarters (such as 61.25 kg) show as typed, and the rest round to a half.
const fmtWeight = (w) => {
  const n = Number(w) * (state.unit === 'kg' ? 0.453592 : 1);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const quarter = Math.round(n * 4) / 4;
  return Math.abs(n - quarter) < 0.005 ? quarter : Math.round(n * 2) / 2;
};
const toBaseLb = (val) => {
  const n = clampNum(val, 0, 5000, 0);
  return state.unit === 'kg' ? Math.min(5000, Math.round((n / 0.453592) * 100) / 100) : n;
};
const getAllRoutines = () => [...state.customRoutines, ...BUILT_IN_ROUTINES];

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  // Reopen the popover so the message sits above any open dialog
  if (el.showPopover) {
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

async function requireAuthUser() {
  await auth.authStateReady();
  if (!auth.currentUser) {
    showToast('Sign in with Google to save');
    if (!await signInWithGoogle()) throw new Error('Sign-in cancelled');
  }
  useAccount(auth.currentUser);
  return auth.currentUser;
}

// Tell the user when a write fails, then log the details
function reportWriteError(err, operationType, path) {
  const code = String(err?.code || '');
  if (code.startsWith('auth/') || err?.message === 'Sign-in cancelled') {
    showToast('Not saved. Sign in to save');
    return;
  }
  showToast(operationType === OperationType.DELETE ? 'Could not delete. Try again' : 'Could not save. Try again');
  logFirestoreError(err, operationType, path);
}

// Firestore writes only settle once the server replies, so stop waiting when there is no connection
const FINISH_WAIT_MS = 8000;
const LOG_WAIT_MS = 3000;
function settlesInTime(promise, waitMs) {
  return new Promise((resolve, reject) => {
    const tid = setTimeout(() => resolve(false), navigator.onLine ? waitMs : 500);
    promise.then(() => resolve(true), reject).finally(() => clearTimeout(tid));
  });
}

// Save a quick log entry. Without a connection it is kept on the phone and syncs later.
async function addEntry(col, data, savedMsg) {
  const save = addDoc(collection(db, col), data);
  if (await settlesInTime(save, LOG_WAIT_MS)) {
    showToast(savedMsg);
    return;
  }
  showToast('Saved on this phone. Will sync later');
  save.then(() => showToast(savedMsg), (err) => reportWriteError(err, OperationType.CREATE, col));
}

// Settings
const settingsDlg = document.getElementById('settings-dialog');
function renderSettings() {
  const theme = document.documentElement.dataset.theme || 'auto';
  document.querySelectorAll('[data-set-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setTheme === theme)));
  document.querySelectorAll('[data-unit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === state.unit)));
}
document.getElementById('settings-btn').addEventListener('click', () => {
  renderSettings();
  settingsDlg.showModal();
});
document.querySelectorAll('[data-set-theme]').forEach((b) => b.addEventListener('click', () => {
  const theme = b.dataset.setTheme;
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    if (theme === 'auto') localStorage.removeItem('kinetik.theme.v1');
    else localStorage.setItem('kinetik.theme.v1', theme);
  } catch {}
  renderSettings();
}));

// Auth & Firestore sync
function clearListeners() {
  unsubs.forEach((u) => u?.());
  unsubs = [];
}

// A Finish tapped without signal can sync after the app was closed. Clear its draft once the server has it.
const finishedThisVisit = new Set();
function clearSyncedDraft(docs) {
  const session = state.activeSession;
  if (!session?.docId || finishedThisVisit.has(session.docId)) return;
  const saved = docs.find((d) => d.id === session.docId);
  if (!saved || saved.metadata.hasPendingWrites || saved.metadata.fromCache) return;
  const flat = (list) => JSON.stringify((list || []).map((e) => [e.id, e.sets.map((s) => [s.w, s.r])]));
  if (flat(saved.data().exercises) !== flat(completedExercises(session))) return;
  state.activeSession = null;
  saveActiveSession();
  renderToday();
  renderWorkout();
  showToast('Workout saved');
}

// Switch everything on screen and on the phone to this account. What a guest did moves to the account they sign in to.
function useAccount(user) {
  const uid = user?.uid || '';
  if (uid === accountId) return;
  const wasGuest = !accountId;
  const guest = {
    session: wasGuest ? state.activeSession : loadActiveSession(''),
    checkIns: loadCheckIns(''),
    puDone: loadPuDone(''),
    goals: loadGoals(''),
    settings: loadSettings('')
  };
  accountId = uid;
  writePhone(ACCOUNT_KEY, uid || null);

  let session = guest.session;
  let settings = guest.settings;
  if (uid) {
    const own = loadActiveSession();
    if (!session) session = own;
    else if (own && !own.docId) session.exercises.push(...own.exercises);
    saveCheckIns({ ...guest.checkIns, ...loadCheckIns() });
    savePuDone({ ...guest.puDone, ...loadPuDone() });
    if (!Object.keys(loadGoals()).length) writePhone(keyFor(GOALS_KEY), JSON.stringify(guest.goals));
    [SESSION_KEY, CHECKINS_KEY, PU_DONE_KEY, GOALS_KEY].forEach((base) => writePhone(base, null));
    settings = loadSettings() || (guest.settings && { ...guest.settings, pending: {} });
  }

  pendingSettings = settings?.pending || {};
  settingsOnServer = null;
  finishedThisVisit.clear();
  Object.assign(state, DEFAULT_SETTINGS, settings?.values, {
    activeSession: session,
    feel: normalizeFeel(loadCheckIns()[dayKey()]),
    selectedDay: dayKey(),
    recIndex: 0,
    workouts: [],
    customRoutines: [],
    nutritionLogs: []
  });
  saveActiveSession();
  goalsEdited = false;
  document.getElementById('feel-feedback').textContent = '';
  renderAll();
  renderWorkout();
}

// Follow live data. If the connection to it breaks, try again instead of stopping for good.
function listen(getRef, path, onData, onError) {
  let stop = null;
  let timer = null;
  let ended = false;
  let wait = 2000;
  const start = () => {
    stop = onSnapshot(getRef(), { includeMetadataChanges: true }, (snap) => { wait = 2000; onData(snap); }, (err) => {
      logFirestoreError(err, OperationType.LIST, path);
      onError?.(err);
      if (ended) return;
      timer = setTimeout(start, wait);
      wait = Math.min(60000, wait * 2);
    });
  };
  start();
  unsubs.push(() => { ended = true; clearTimeout(timer); stop?.(); });
}

function startSync(user) {
  clearListeners();
  // Skip redrawing when only the sync status changed
  const listenTo = (col, getRef, onDocs, onSnap, onError) => {
    let loaded = false;
    listen(getRef, col, (snap) => {
      if (!loaded || snap.docChanges().length) {
        loaded = true;
        onDocs(snap.docs.map((d) => ({ docId: d.id, ...d.data() })));
      }
      onSnap?.(snap);
    }, onError);
  };
  const mine = (col, ...more) => query(collection(db, col), where('ownerId', '==', user.uid), ...more);

  let ordered = true;
  listenTo('workouts', () => (ordered ? mine('workouts', orderBy('date', 'desc')) : mine('workouts')), (docs) => {
    state.workouts = docs.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    renderAll();
  }, (snap) => clearSyncedDraft(snap.docs), (err) => {
    if (String(err?.message || '').includes('index')) ordered = false;
  });

  listenTo('routines', () => mine('routines'), (docs) => {
    state.customRoutines = docs.map((d) => ({ id: d.docId, isCustom: true, ...d }));
    renderPlans();
    renderToday();
  });

  listenTo('nutritionLogs', () => mine('nutritionLogs'), (docs) => {
    state.nutritionLogs = docs;
    renderFood();
    renderToday();
  });

  listen(() => doc(db, 'userSettings', user.uid), 'userSettings', (snap) => {
    if (snap.exists()) {
      settingsOnServer = true;
      const next = { ...cleanSettings(snap.data()), ...pendingSettings };
      const changed = Object.keys(next).some((k) => state[k] !== next[k]);
      Object.assign(state, next);
      noteWeeklyGoal(state.weeklyGoal);
      saveSettingsCopy();
      if (changed) renderAll();
    } else if (!snap.metadata.fromCache && settingsOnServer === null) {
      settingsOnServer = false;
      // A new account keeps what was chosen before signing in
      if (Object.keys(DEFAULT_SETTINGS).some((k) => state[k] !== DEFAULT_SETTINGS[k])) pendingSettings = currentSettings();
    }
    flushSettings();
  });
}

onAuthStateChanged(auth, (user) => {
  clearListeners();
  state.user = user;
  useAccount(user);
  document.getElementById('auth-btn').textContent = user ? 'Sign out' : 'Sign in';
  if (user) startSync(user);
});

document.getElementById('auth-btn').addEventListener('click', async () => {
  const signingOut = Boolean(auth.currentUser);
  try {
    if (signingOut) {
      await signOut(auth);
      showToast('Signed out');
    } else {
      await signInWithGoogle();
      showToast('Signed in');
    }
  } catch {
    showToast(signingOut ? 'Could not sign out' : 'Sign-in cancelled');
  }
});

const currentSettings = () => Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((k) => [k, state[k]]));
const saveSettingsCopy = () => writePhone(keyFor(SETTINGS_KEY), JSON.stringify({ values: currentSettings(), pending: pendingSettings }));

// Save only what changed, so settings this phone has not loaded yet are never overwritten
async function persistSettings(patch) {
  if ('weeklyGoal' in patch) {
    noteWeeklyGoal(state.weeklyGoal);
    noteWeeklyGoal(patch.weeklyGoal);
  }
  Object.assign(state, patch);
  pendingSettings = { ...pendingSettings, ...patch };
  saveSettingsCopy();
  return flushSettings();
}

async function flushSettings() {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== accountId) return false;
  // Without an answer from the server yet, the change waits on the phone
  if (settingsOnServer === null || !Object.keys(pendingSettings).length) return true;
  const existed = settingsOnServer;
  const changes = existed ? pendingSettings : currentSettings();
  settingsOnServer = true;
  pendingSettings = {};
  saveSettingsCopy();
  try {
    await settlesInTime(setDoc(doc(db, 'userSettings', uid), { ownerId: uid, ...changes, updatedAt: new Date().toISOString() }, { merge: true }), LOG_WAIT_MS);
    return true;
  } catch (err) {
    if (uid === accountId) settingsOnServer = existed;
    reportWriteError(err, OperationType.WRITE, `userSettings/${uid}`);
    return false;
  }
}

// Tabs
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
function switchTab(tabId) {
  if (document.getElementById('panel-' + tabId)?.hidden) window.scrollTo(0, 0);
  tabs.forEach((t) => {
    const active = t.dataset.tab === tabId;
    t.setAttribute('aria-selected', String(active));
    const panel = document.getElementById('panel-' + t.dataset.tab);
    if (panel) panel.hidden = !active;
  });
  if (tabId === 'today') renderToday();
  if (tabId === 'workout') renderWorkout();
  if (tabId === 'plans') renderPlans();
  if (tabId === 'food') renderFood();
  if (tabId === 'progress') renderProgress();
  if (tabId === 'plusultra') renderPlusUltra();
}
tabs.forEach((tab) => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  tab.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const visibleTabs = tabs.filter((t) => !t.hidden);
    const pos = visibleTabs.indexOf(tab);
    if (pos < 0 || !visibleTabs.length) return;
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextTab = visibleTabs[(pos + delta + visibleTabs.length) % visibleTabs.length];
    e.preventDefault();
    nextTab.focus();
    switchTab(nextTab.dataset.tab);
  });
});
document.querySelectorAll('[data-goto-tab]').forEach((b) => {
  b.addEventListener('click', () => switchTab(b.dataset.gotoTab));
});

// Weight units
document.querySelectorAll('[data-unit]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.unit === state.unit) return;
  persistSettings({ unit: b.dataset.unit });
  renderAll();
}));

// Search shared by foods and exercises: every typed word has to start a word in the text
const searchWords = (text) => text.toLowerCase().split(/[^\p{L}\p{N}%]+/u).filter(Boolean);
function searchRank(words, text) {
  const parts = searchWords(text);
  const starts = (part, w) => part.startsWith(w) || (w.length > 3 && w.endsWith('s') && part.startsWith(w.slice(0, -1)));
  if (!words.every((w) => parts.some((p) => starts(p, w)))) return -1;
  return !words.length || starts(parts[0] || '', words[0]) ? 0 : 1;
}

// Smart rep/weight helpers
// Every set of an exercise in a workout, even when it was added more than once
const setsOf = (workout, exId) => (workout.exercises || []).filter((e) => e.id === exId).flatMap((e) => e.sets || []);
function getLastPerformance(exId) {
  for (const h of state.workouts) {
    if (h.type !== 'strength') continue;
    const sets = setsOf(h, exId);
    if (sets.length) return sets;
  }
  return null;
}

function getBestE1RM(exId) {
  let best = 0;
  for (const h of state.workouts) {
    if (h.type !== 'strength' || (h.docId && h.docId === state.activeSession?.docId)) continue;
    for (const s of setsOf(h, exId)) best = Math.max(best, epley(Number(s.w) || 0, Number(s.r) || 0));
  }
  return best;
}

function getTarget(exId, defaultReps = 8) {
  const ex = EX_MAP[exId] || { inc: 5, barbell: false, equip: 'gym' };
  const last = getLastPerformance(exId);
  if (!last) {
    const starterLb = ex.barbell
      ? (ex.id === 'squat' || ex.id === 'deadlift' ? 135 : ex.id === 'rdl' ? 135 : ex.id === 'bench' ? 115 : ex.id === 'row' ? 95 : 75)
      : (ex.equip === 'bw' ? 0 : 25);
    return { w: starterLb, r: defaultReps };
  }
  const best = last.reduce((a, b) => (epley(b.w, b.r) > epley(a.w, a.r) ? b : a), last[0]);
  let w = clampNum(best?.w, 0, 5000, 0);
  let r = Math.max(1, Math.round(clampNum(best?.r, 1, 500, defaultReps)));
  if (state.feel === 'push') {
    if (ex.inc > 0 && w > 0) w += ex.inc;
    else r += 1;
  } else if (state.feel === 'easy' && w > 0) {
    w = roundToInc(w * 0.9, Math.max(2.5, ex.inc || 5));
  }
  return { w, r };
}

function getFilteredRoutines() {
  const all = getAllRoutines();
  const match = all.filter((r) => r.equip === state.equip);
  return match.length ? match : all;
}

// ============== TODAY ==============
function renderToday() {
  renderSettings();
  document.getElementById('weekly-goal-select').value = String(state.weeklyGoal);

  const options = getFilteredRoutines();
  const rec = options[state.recIndex % options.length];
  if (!rec) return;
  document.getElementById('today-rec-title').textContent = rec.name;
  document.getElementById('today-mode-label').textContent = state.feel === 'push' ? 'Push day · bump weight' : state.feel === 'easy' ? 'Light day · -10% load' : 'Up next';
  document.getElementById('start-rec-btn').textContent = state.activeSession ? 'Resume Workout' : 'Start Workout';
  document.getElementById('own-workout-btn').hidden = Boolean(state.activeSession);

  document.getElementById('today-rec-list').innerHTML = (rec.items || []).map((item) => {
    const t = getTarget(item.id, item.reps);
    const sets = state.feel === 'easy' ? Math.max(1, (Number(item.sets) || 1) - 1) : (Number(item.sets) || 1);
    const label = t.w > 0 ? `${fmtWeight(t.w)} ${state.unit} × ${t.r}` : `${t.r} reps`;
    return `<div><span>${esc(EX_MAP[item.id]?.name || item.id)}</span><strong class="tabular muted">${sets} × ${label}</strong></div>`;
  }).join('');

  document.querySelectorAll('[data-equip]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.equip === state.equip));
  });

  // Feel buttons
  const feelNotes = {
    easy: 'Lighter session (-10%, 1 fewer set).',
    normal: 'Match last session reps.',
    push: state.unit === 'kg' ? 'Add 1–2.5 kg or 1 rep.' : 'Add 2.5–5 lb or 1 rep.'
  };
  const { count } = getStreak();
  document.getElementById('feel-note').textContent = state.feel !== 'push' && count > 0
    ? `${feelNotes[state.feel]} Checking in ends your Strong streak.`
    : feelNotes[state.feel];
  document.querySelectorAll('[data-feel]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.feel === state.feel));
  });
  updateCheckInUI();

  // Weekly strip
  const now = new Date();
  const weekStart = addDays(dayKey(now), -6);
  const doneCount = state.workouts.filter((h) => dayKey(h.date) >= weekStart && dayKey(h.date) <= dayKey(now)).length;
  document.getElementById('week-count-text').textContent = `${doneCount}/${state.weeklyGoal}`;

  const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const strip = document.getElementById('week-days-strip');
  strip.innerHTML = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = dayKey(d);
    const trained = state.workouts.some((h) => dayKey(h.date) === key);
    const el = document.createElement('div');
    el.className = `day-dot${trained ? ' done' : ''}`;
    el.textContent = dayNames[d.getDay()];
    strip.appendChild(el);
  }

  // Fuel snapshot
  const meals = state.nutritionLogs.filter((m) => m.day === dayKey());
  const cal = meals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
  const pro = meals.reduce((s, m) => s + (Number(m.protein) || 0), 0);
  document.getElementById('today-cal-text').textContent = cal.toLocaleString();
  document.getElementById('today-pro-text').textContent = `${pro}g protein`;
  document.getElementById('today-cal-bar').style.width = `${Math.min(100, Math.round((cal / Math.max(1, state.calorieTarget)) * 100))}%`;

  document.getElementById('live-dot').hidden = !state.activeSession;
}

document.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => {
  state.recIndex = 0;
  persistSettings({ equip: b.dataset.equip });
  renderToday();
}));
document.querySelectorAll('[data-feel]').forEach((b) => b.addEventListener('click', () => {
  state.feel = normalizeFeel(b.dataset.feel);
  renderToday();
}));

function updateCheckInUI(checkIns = loadCheckIns()) {
  const streak = getStreak(checkIns);
  const checkedIn = checkIns[dayKey()];
  const submitBtn = document.getElementById('feel-submit-btn');
  submitBtn.textContent = checkedIn ? 'Update check-in' : 'Check in';
  submitBtn.hidden = checkedIn === state.feel;

  // Before the unlock, only hint at a secret
  const chip = document.getElementById('strong-streak-text');
  if (streak.alive) chip.textContent = '';
  else chip.textContent = streak.count ? `Strong streak: ${streak.count}/${UNLOCK_DAYS}` : `${UNLOCK_DAYS} Strong days unlock a secret`;

  document.getElementById('streak-card').hidden = !streak.alive;
  document.querySelector('.brand-mark').classList.toggle('gold', streak.alive);
  document.getElementById('panel-today').classList.toggle('streak-alive', streak.alive);
  document.getElementById('tab-plusultra').hidden = !streak.open;
  document.getElementById('enter-ultra-btn').hidden = !(streak.open && state.feel === 'push');
  if (streak.alive) renderStreakCard(streak);
}

function renderStreakCard(streak) {
  document.getElementById('streak-card-count').textContent = `${streak.count} Strong days`;
  const today = dayKey();
  const names = { strong: 'Strong', rest: 'Rest day', today: 'Today, not checked in', off: 'Before this streak' };
  document.getElementById('streak-strip').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    const mark = streak.marks[key] || (key === today ? 'today' : 'off');
    const d = new Date(`${key}T12:00:00`);
    const full = d.toLocaleDateString(undefined, { weekday: 'long' });
    return `<div role="listitem" aria-label="${esc(full)}: ${names[mark]}">
      <span class="streak-dot ${mark}" aria-hidden="true">${mark === 'strong' ? BOLT : ''}</span>
      <span class="muted" aria-hidden="true">${'SMTWTFS'[d.getDay()]}</span>
    </div>`;
  }).join('');
  const rest = streak.allowance === 0
    ? 'Your goal leaves no rest days, so check in Strong every day.'
    : streak.restsLeft > 0
      ? `Rest days keep your streak: ${streak.restsLeft} of ${streak.allowance} left this week.`
      : 'No rest days left right now. Your next day needs to be Strong.';
  document.getElementById('streak-note').textContent = streak.open ? rest : `${rest} Check in Strong to open Plus Ultra.`;
}

document.getElementById('feel-submit-btn').addEventListener('click', () => {
  const feel = normalizeFeel(state.feel);
  startNewDay();
  const checkIns = loadCheckIns();
  const before = getStreak(checkIns);
  state.feel = feel;
  checkIns[dayKey()] = feel;
  saveCheckIns(checkIns);

  const streak = getStreak(checkIns);
  const feedbackEl = document.getElementById('feel-feedback');
  if (feel !== 'push') {
    feedbackEl.textContent = before.count > 0 ? `Strong streak ended at ${before.count}. ${FEEL_FEEDBACK[feel]}` : FEEL_FEEDBACK[feel];
  } else if (streak.alive) {
    feedbackEl.textContent = 'Go beyond! Plus Ultra is open today.';
  } else {
    feedbackEl.textContent = `Locked in! Push for extra weight or reps today. Strong streak ${streak.count}/${UNLOCK_DAYS}, and rest days won't break it.`;
  }

  renderToday();
  if (!before.alive && streak.alive) document.getElementById('unlock-dialog').showModal();
});
document.getElementById('unlock-dialog').addEventListener('close', (e) => {
  const entered = e.target.returnValue === 'enter';
  e.target.returnValue = '';
  if (!entered) return;
  switchTab('plusultra');
  window.scrollTo(0, 0);
  document.getElementById('tab-plusultra').focus({ preventScroll: true });
});

// Start fresh when the app is reopened on a new day
let shownDay = dayKey();
function startNewDay() {
  const today = dayKey();
  if (today === shownDay) return;
  if (state.selectedDay === shownDay) state.selectedDay = today;
  shownDay = today;
  state.feel = normalizeFeel(loadCheckIns()[today]);
  document.getElementById('feel-feedback').textContent = '';
  renderAll();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) startNewDay(); });
document.getElementById('weekly-goal-select').addEventListener('change', (e) => {
  persistSettings({ weeklyGoal: clampNum(e.target.value, 1, 7, 4) });
  renderToday();
});
document.getElementById('swap-plan-btn').addEventListener('click', () => { state.recIndex++; renderToday(); });
document.getElementById('start-rec-btn').addEventListener('click', () => {
  if (state.activeSession) switchTab('workout');
  else startSession(getFilteredRoutines()[state.recIndex % getFilteredRoutines().length]);
});

document.querySelectorAll('[data-cardio]').forEach((b) => b.addEventListener('click', async () => {
  b.disabled = true;
  try {
    const user = await requireAuthUser();
    await addEntry('workouts', {
      ownerId: user.uid,
      name: b.dataset.cardio,
      date: new Date().toISOString(),
      durationSec: 0,
      type: 'cardio',
      exercises: []
    }, `Logged ${b.dataset.cardio}`);
  } catch (err) {
    reportWriteError(err, OperationType.CREATE, 'workouts');
  } finally {
    b.disabled = false;
  }
}));

// ============== WORKOUT (REP-FIRST, ZERO TIMERS) ==============
function startSession(routine) {
  if (!routine) return;
  state.activeSession = {
    name: String(routine.name || 'Workout').trim().slice(0, 80),
    exercises: (routine.items || []).map((item) => {
      const t = getTarget(item.id, item.reps);
      const baseCount = Math.max(1, Math.round(clampNum(item.sets, 1, 20, 3)));
      const count = state.feel === 'easy' ? Math.max(1, baseCount - 1) : baseCount;
      return {
        id: item.id,
        sets: Array.from({ length: count }, () => ({ w: t.w, r: t.r, plan: t.r, done: false }))
      };
    })
  };
  saveActiveSession();
  switchTab('workout');
}

function updateWorkoutMetrics() {
  if (!state.activeSession) return;
  let vol = 0, done = 0, total = 0;
  for (const e of state.activeSession.exercises) {
    for (const s of e.sets) {
      total++;
      if (s.done) { done++; vol += (Number(s.w) || 0) * (Number(s.r) || 0); }
    }
  }
  document.getElementById('session-sets-count').textContent = `${done}/${total}`;
  document.getElementById('session-volume').textContent = `${Math.round(fmtWeight(vol)).toLocaleString()} ${state.unit}`;
}

function renderWorkout() {
  const emptyEl = document.getElementById('workout-empty');
  const activeEl = document.getElementById('workout-active');
  document.getElementById('live-dot').hidden = !state.activeSession;

  if (!state.activeSession) {
    emptyEl.hidden = false;
    activeEl.hidden = true;
    return;
  }
  emptyEl.hidden = true;
  activeEl.hidden = false;
  document.getElementById('active-session-title').textContent = state.activeSession.name;
  updateWorkoutMetrics();

  const wrap = document.getElementById('active-exercises-container');
  wrap.innerHTML = '';
  wrap.dataset.unit = state.unit;

  if (!state.activeSession.exercises.length) {
    wrap.innerHTML = `<div class="card"><p class="muted">Nothing here yet. Add your next exercise below.</p></div>`;
    return;
  }

  state.activeSession.exercises.forEach((exEntry, exIdx) => {
    const ex = EX_MAP[exEntry.id] || { id: exEntry.id, name: exEntry.id, barbell: false };
    const card = document.createElement('div');
    card.className = 'ex-card';

    const rows = exEntry.sets.map((s, sIdx) => `
      <div class="set-grid${s.done ? ' set-done' : ''}">
        <span class="tabular muted" style="font-weight:600;text-align:center">${sIdx + 1}</span>
        <input type="number" inputmode="decimal" step="2.5" min="0" value="${s.w > 0 ? fmtWeight(s.w) : ''}" placeholder="0" data-ex="${exIdx}" data-set="${sIdx}" data-field="w" class="set-input" aria-label="Weight set ${sIdx + 1}" />
        <input type="number" inputmode="numeric" step="1" min="0" value="${s.r || ''}" placeholder="0" data-ex="${exIdx}" data-set="${sIdx}" data-field="r" class="set-input" aria-label="Reps set ${sIdx + 1}" />
        <button type="button" data-toggle-done="${exIdx}:${sIdx}" aria-pressed="${s.done}" aria-label="Mark set ${sIdx + 1} complete" class="check-btn">✓</button>
      </div>
    `).join('');

    card.innerHTML = `
      <div class="ex-card-head">
        <h3>${esc(ex.name)}</h3>
        <div class="btn-row">
          ${ex.barbell ? `<button type="button" data-plate-ex="${exIdx}" class="btn btn-ghost btn-xs open-plate-btn">Plates</button>` : ''}
          <button type="button" data-rm-ex="${exIdx}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
        </div>
      </div>
      <div class="set-grid set-head">
        <span style="text-align:center">Set</span>
        <span style="text-align:center">${state.unit}</span>
        <span style="text-align:center">Reps</span>
        <span style="text-align:center">Done</span>
      </div>
      <div>${rows}</div>
      <div class="ex-card-foot">
        <button type="button" data-add-set="${exIdx}" class="link-btn">+ Add set</button>
        ${exEntry.sets.length > 1 ? `<button type="button" data-del-set="${exIdx}" class="btn btn-ghost btn-xs">Remove set</button>` : ''}
      </div>
    `;
    wrap.appendChild(card);
  });
}

document.getElementById('empty-start-btn').addEventListener('click', () => {
  startSession(getFilteredRoutines()[state.recIndex % getFilteredRoutines().length]);
});
document.getElementById('empty-plans-btn').addEventListener('click', () => switchTab('plans'));

document.getElementById('active-exercises-container').addEventListener('input', (e) => {
  const inp = e.target.closest('.set-input');
  if (!inp || !state.activeSession) return;
  const exIdx = Number(inp.dataset.ex), setIdx = Number(inp.dataset.set);
  const s = state.activeSession.exercises[exIdx]?.sets[setIdx];
  if (!s) return;
  if (inp.dataset.field === 'w') s.w = toBaseLb(inp.value);
  else s.r = Math.round(clampNum(inp.value, 0, 500, 0));
  saveActiveSession();
  updateWorkoutMetrics();
});

// The first weight typed fills the sets below it that are still blank
document.getElementById('active-exercises-container').addEventListener('change', (e) => {
  // A set left without reps can't stay checked off
  const reps = e.target.closest('.set-input[data-field="r"]');
  const emptied = reps && state.activeSession?.exercises[Number(reps.dataset.ex)]?.sets[Number(reps.dataset.set)];
  if (emptied?.done && !emptied.r) {
    emptied.done = false;
    saveActiveSession();
    updateWorkoutMetrics();
    reps.closest('.set-grid').classList.remove('set-done');
    reps.closest('.set-grid').querySelector('.check-btn').setAttribute('aria-pressed', 'false');
    showToast('Enter your reps first');
    return;
  }
  const inp = e.target.closest('.set-input[data-field="w"]');
  const entry = inp && state.activeSession?.exercises[Number(inp.dataset.ex)];
  const from = Number(inp?.dataset.set);
  const w = entry?.sets[from]?.w;
  if (!(w > 0) || EX_MAP[entry.id]?.equip === 'bw') return;
  entry.sets.forEach((s, i) => {
    if (i <= from || s.done || s.w > 0) return;
    s.w = w;
    const next = document.querySelector(`.set-input[data-field="w"][data-ex="${inp.dataset.ex}"][data-set="${i}"]`);
    if (next) next.value = inp.value;
  });
  saveActiveSession();
});

document.getElementById('active-exercises-container').addEventListener('click', (e) => {
  if (!state.activeSession) return;
  const doneBtn = e.target.closest('[data-toggle-done]');
  if (doneBtn) {
    const [exIdx, setIdx] = doneBtn.dataset.toggleDone.split(':').map(Number);
    const ex = state.activeSession.exercises[exIdx];
    const s = ex?.sets[setIdx];
    if (!s) return;
    if (!s.done && !s.r) {
      showToast('Enter your reps first');
      document.querySelector(`.set-input[data-field="r"][data-ex="${exIdx}"][data-set="${setIdx}"]`)?.focus();
      return;
    }
    s.done = !s.done;
    if (s.done) {
      const prevBest = getBestE1RM(ex.id);
      const nowEst = epley(s.w, s.r);
      if (nowEst > prevBest && prevBest > 0) showToast(`New best! About ${fmtWeight(nowEst)} ${state.unit} for one rep`);
    }
    saveActiveSession();
    renderWorkout();
    return;
  }
  const addBtn = e.target.closest('[data-add-set]');
  if (addBtn) {
    const sets = state.activeSession.exercises[Number(addBtn.dataset.addSet)]?.sets;
    if (!sets) return;
    const last = sets[sets.length - 1] || { w: 45, r: 8 };
    sets.push({ w: last.w, r: last.r, done: false });
    saveActiveSession();
    renderWorkout();
    return;
  }
  const delBtn = e.target.closest('[data-del-set]');
  if (delBtn) {
    const sets = state.activeSession.exercises[Number(delBtn.dataset.delSet)]?.sets;
    if (sets && sets.length > 1 && (!sets[sets.length - 1].done || confirmTap(delBtn))) { sets.pop(); saveActiveSession(); renderWorkout(); }
    return;
  }
  const rmEx = e.target.closest('[data-rm-ex]');
  if (rmEx) {
    if (!confirmTap(rmEx)) return;
    state.activeSession.exercises.splice(Number(rmEx.dataset.rmEx), 1);
    saveActiveSession();
    renderWorkout();
    return;
  }
  const plateBtn = e.target.closest('.open-plate-btn');
  const plateEx = state.activeSession.exercises[Number(plateBtn?.dataset.plateEx)];
  if (plateEx) openPlateCalculator((plateEx.sets.find((s) => !s.done) || plateEx.sets[0]).w, EX_MAP[plateEx.id]?.name);
});

document.getElementById('discard-session-btn').addEventListener('click', (ev) => {
  if (!confirmTap(ev.currentTarget)) return;
  const { docId } = state.activeSession || {};
  state.activeSession = null;
  saveActiveSession();
  // Finish was already tapped, so cancel the queued save too
  if (docId && auth.currentUser) {
    deleteDoc(doc(db, 'workouts', docId)).catch((err) => reportWriteError(err, OperationType.DELETE, `workouts/${docId}`));
  }
  switchTab('today');
  showToast('Workout discarded');
});

// The checked-off sets, as they are saved
function completedExercises(session) {
  return session.exercises
    .map((e) => ({
      id: e.id,
      sets: e.sets
        .filter((s) => s.done && clampNum(s.r, 0, 500, 0) > 0)
        .map(({ w, r }) => ({ w: clampNum(w, 0, 5000, 0), r: Math.round(clampNum(r, 1, 500, 1)) }))
    }))
    .filter((e) => e.sets.length > 0);
}

function finishFailed(err) {
  // A rejected save was never stored, so the next try starts with a new ID
  if (state.activeSession && err?.code === 'permission-denied') {
    delete state.activeSession.docId;
    delete state.activeSession.finishedAt;
    saveActiveSession();
  }
  reportWriteError(err, OperationType.CREATE, 'workouts');
}

const finishBtns = [document.getElementById('finish-session-btn'), document.getElementById('finish-session-btn-end')];
async function finishSession() {
  if (!state.activeSession) return;
  if (!completedExercises(state.activeSession).length) { showToast('Check off at least one set'); return; }
  finishBtns.forEach((b) => { b.disabled = true; });
  let user;
  try {
    user = await requireAuthUser();
  } catch (err) {
    reportWriteError(err, OperationType.CREATE, 'workouts');
    return;
  } finally {
    finishBtns.forEach((b) => { b.disabled = false; });
  }
  if (!state.activeSession) return;
  const completedEx = completedExercises(state.activeSession);
  if (!completedEx.length) return;

  const bests = new Map();
  let totalVol = 0, totalSets = 0;
  for (const e of completedEx) {
    for (const s of e.sets) { totalSets++; totalVol += s.w * s.r; bests.set(e.id, Math.max(bests.get(e.id) || 0, epley(s.w, s.r))); }
  }
  const newPrs = [...bests]
    .filter(([id, best]) => getBestE1RM(id) > 0 && best > getBestE1RM(id))
    .map(([id, best]) => ({ name: EX_MAP[id]?.name || id, val: `${fmtWeight(best)} ${state.unit}` }));

  const name = state.activeSession.name || 'Workout';
  const finishers = sessionFinishers(state.activeSession);
  finishBtns.forEach((b) => { b.disabled = true; });
  try {
    const session = state.activeSession;
    session.docId ||= doc(collection(db, 'workouts')).id;
    session.finishedAt ||= new Date().toISOString();
    finishedThisVisit.add(session.docId);
    saveActiveSession();
    const sent = JSON.stringify(session);
    const unchanged = () => state.activeSession === session && JSON.stringify(session) === sent;

    const save = setDoc(doc(db, 'workouts', session.docId), {
      ownerId: user.uid,
      name,
      date: session.finishedAt,
      durationSec: 0,
      type: 'strength',
      exercises: completedEx
    });
    save.then(() => rememberFinishers(finishers), () => {});
    if (!(await settlesInTime(save, FINISH_WAIT_MS))) {
      showToast('No connection. Workout kept on this phone');
      save.then(() => {
        if (!unchanged()) return;
        state.activeSession = null;
        saveActiveSession();
        renderToday();
        renderWorkout();
        showToast('Workout saved');
      }, (err) => {
        if (state.activeSession === session) finishFailed(err);
      });
      return;
    }
    if (!unchanged()) return;
    state.activeSession = null;
    saveActiveSession();

    document.getElementById('summary-session-name').textContent = name;
    document.getElementById('summary-stats').innerHTML = `
      <div class="card kpi"><span class="muted">Sets</span><strong class="tabular">${totalSets}</strong></div>
      <div class="card kpi"><span class="muted">Volume</span><strong class="tabular">${Math.round(fmtWeight(totalVol)).toLocaleString()} ${state.unit}</strong></div>
    `;
    document.getElementById('summary-prs').innerHTML = newPrs.length
      ? newPrs.map((p) => `<div class="badge" style="width:100%;justify-content:space-between;padding:8px 12px"><span>New best · ${esc(p.name)}</span><strong>${p.val}</strong></div>`).join('')
      : '';
    const dlg = document.getElementById('summary-dialog');
    dlg.showModal();
    dlg.addEventListener('close', () => { dlg.returnValue = ''; switchTab('today'); }, { once: true });
  } catch (err) {
    finishFailed(err);
  } finally {
    finishBtns.forEach((b) => { b.disabled = false; });
  }
}
finishBtns.forEach((b) => b.addEventListener('click', finishSession));

// Exercise Picker. Also starts a workout without a plan: the first pick begins it.
const pickerDlg = document.getElementById('exercise-picker-dialog');
const pickerSearch = document.getElementById('picker-search');
let pickerMuscle = 'All';

// Built-in exercises plus any the user typed in themselves, which use their name as the id
function getAllExercises() {
  const done = [...new Set(state.workouts.flatMap((h) => (h.type === 'strength' ? h.exercises || [] : []).map((e) => e.id)))].filter((id) => id !== BONUS_REPS.id);
  const known = done.map((id) => EX_MAP[id] || { id, name: id, muscle: 'Your exercise' });
  return [...known, ...EXERCISES.filter((ex) => !done.includes(ex.id))];
}

function renderPickerList() {
  const typed = pickerSearch.value.trim().replace(/\s+/g, ' ');
  const words = searchWords(typed);
  // Leaves room for the results above the phone's keyboard
  document.getElementById('picker-filters').hidden = Boolean(typed);
  const all = getAllExercises();
  const list = all
    .filter((ex) => pickerMuscle === 'All' || ex.muscle === pickerMuscle)
    .map((ex) => [searchRank(words, `${ex.name} ${ex.also || ''} ${ex.muscle}`), ex])
    .filter(([rank]) => rank >= 0)
    .sort((a, b) => a[0] - b[0])
    .map(([, ex]) => ex);
  const own = typed.length > 1 && !all.some((ex) => ex.name.toLowerCase() === typed.toLowerCase())
    ? typed[0].toUpperCase() + typed.slice(1) : '';
  document.getElementById('picker-list').innerHTML = list.map((ex) => `
    <button type="button" data-pick-ex="${esc(ex.id)}">
      <span><strong>${esc(ex.name)}</strong><span class="muted">${esc(ex.muscle)}</span></span>
      <span class="picker-add">+ Add</span>
    </button>
  `).join('') + (own ? `
    <button type="button" data-pick-ex="${esc(own)}">
      <span><strong>${esc(own)}</strong><span class="muted">Not listed? Add it as your own</span></span>
      <span class="picker-add">+ Add</span>
    </button>` : '');
}

function setPickerMuscle(muscle) {
  pickerMuscle = muscle;
  document.querySelectorAll('[data-pf]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.pf === muscle)));
  renderPickerList();
}

function openExercisePicker() {
  document.getElementById('picker-title').textContent = state.activeSession ? 'Add exercise' : 'What are you doing first?';
  pickerSearch.value = '';
  pickerMuscle = 'All';
  document.getElementById('picker-filters').innerHTML = ['All', ...MUSCLES].map((m) => `<button type="button" data-pf="${esc(m)}" aria-pressed="${m === pickerMuscle}" class="filter-chip">${esc(m)}</button>`).join('');
  renderPickerList();
  pickerDlg.showModal();
  document.getElementById('picker-list').scrollTop = 0;
}
document.getElementById('open-exercise-picker').addEventListener('click', openExercisePicker);
document.querySelectorAll('[data-own-workout]').forEach((b) => b.addEventListener('click', openExercisePicker));
document.getElementById('picker-filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pf]');
  if (!b) return;
  setPickerMuscle(b.dataset.pf);
});
// Typing searches every muscle group
pickerSearch.addEventListener('input', () => setPickerMuscle('All'));
document.getElementById('picker-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick-ex]');
  if (!b) return;
  const id = b.dataset.pickEx;
  // Only suggest a weight the user has lifted before
  const t = getLastPerformance(id) ? getTarget(id, 8) : { w: 0, r: 8 };
  if (!state.activeSession) startSession({ name: 'My workout' });
  state.activeSession.exercises.push({ id, sets: Array.from({ length: 3 }, () => ({ w: t.w, r: t.r, plan: t.r, done: false })) });
  saveActiveSession();
  pickerDlg.close();
  renderWorkout();
});

// Plate Calculator
const plateDlg = document.getElementById('plate-calc-dialog');
function renderPlateMath() {
  const target = clampNum(document.getElementById('plate-target-input').value, 0, 2000, 0);
  const bar = clampNum(document.getElementById('plate-bar-input').value, 0, 200, 0);
  const plates = state.unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
  let perSide = Math.max(0, (target - bar) / 2);
  const chosen = [];
  for (const p of plates) {
    while (perSide >= p - 0.001 && chosen.length < 40) {
      chosen.push(p);
      perSide -= p;
    }
  }
  const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];
  document.getElementById('plate-visual').innerHTML = target <= bar
    ? `<p class="muted">Empty ${bar} ${state.unit} bar.</p>`
    : `<div><strong>${chosen.join(' + ') || '0'} ${state.unit}</strong> <span class="muted">per side</span></div>
       <div class="plate-bar">${chosen.map((p) => { const idx = plates.indexOf(p); return `<div class="plate-chip" style="height:${Math.max(30, 58 - idx * 5)}px;background:${colors[idx % colors.length]}">${p}</div>`; }).join('')}</div>
       ${perSide > 0.05 ? `<p class="muted" style="margin-top:8px">${perSide.toFixed(2)} ${state.unit} short per side</p>` : ''}`;
}
function openPlateCalculator(weightLb, name) {
  document.getElementById('plate-subtitle').textContent = name || 'Barbell';
  document.querySelectorAll('.unit-txt').forEach((el) => { el.textContent = state.unit; });
  document.getElementById('plate-target-input').value = String(fmtWeight(clampNum(weightLb, 0, 5000, 0)));
  document.getElementById('plate-bar-input').value = state.unit === 'kg' ? '20' : '45';
  renderPlateMath();
  plateDlg.showModal();
}
document.getElementById('plate-target-input').addEventListener('input', renderPlateMath);
document.getElementById('plate-bar-input').addEventListener('input', renderPlateMath);

// ============== PLANS ==============
const EQUIP_LABELS = { gym: 'Gym', db: 'Dumbbells', bw: 'Bodyweight' };
const planCard = (r) => `
  <div class="card plan-card">
    <div class="stack-sm">
      <div class="row-between">
        <h4>${esc(r.name)}</h4>
        <span class="badge">${EQUIP_LABELS[r.equip] || 'Gym'}</span>
      </div>
      <ul class="plan-list">
        ${(Array.isArray(r.items) ? r.items : []).slice(0, 5).map((it) => `<li><span>${esc(EX_MAP[it.id]?.name || it.id)}</span><span class="tabular">${Number(it.sets) || 0}×${Number(it.reps) || 0}</span></li>`).join('')}
      </ul>
    </div>
    <div class="row-between" style="border-top:1px solid var(--border);padding-top:10px">
      ${r.isCustom ? `<button type="button" data-del-routine="${esc(r.docId)}" class="btn btn-ghost btn-xs btn-danger-hover">Delete</button>` : '<span></span>'}
      <button type="button" data-start-routine="${esc(r.id)}" class="btn btn-primary btn-sm">Start</button>
    </div>
  </div>`;

function renderPlans() {
  const chips = [{ id: 'all', name: 'All' }, ...PLAN_GOALS, { id: 'mine', name: 'My plans' }];
  document.getElementById('plans-filter-row').innerHTML = chips.map((c) => `
    <button type="button" data-plan-goal="${c.id}" aria-pressed="${c.id === state.planGoal}" class="filter-chip">${c.name}</button>
  `).join('');

  const all = getAllRoutines();
  const mine = { id: 'mine', name: 'My plans', about: 'Plans you made.', plans: all.filter((r) => r.isCustom) };
  const groups = [mine, ...PLAN_GOALS.map((g) => ({ ...g, plans: all.filter((r) => !r.isCustom && r.goal === g.id) }))]
    .filter((g) => (state.planGoal === 'all' ? g.plans.length : g.id === state.planGoal));

  document.getElementById('plans-groups').innerHTML = groups.map((g) => `
    <section class="stack-sm" aria-labelledby="plan-goal-${g.id}">
      <div>
        <h3 id="plan-goal-${g.id}" class="title-md">${g.name}</h3>
        <p class="muted">${g.about}</p>
      </div>
      <div class="grid grid-2">
        ${g.plans.map(planCard).join('') || '<div class="card"><p class="muted">Tap “+ New plan” to make your first one.</p></div>'}
      </div>
    </section>
  `).join('');
}

document.getElementById('plans-filter-row').addEventListener('click', (e) => {
  const b = e.target.closest('[data-plan-goal]');
  if (!b) return;
  state.planGoal = b.dataset.planGoal;
  renderPlans();
});
// Starting a plan never throws away the workout in progress without asking
const replaceDlg = document.getElementById('replace-dialog');
function askToReplace(routine) {
  const done = allSets(state.activeSession).filter((s) => s.done).length;
  document.getElementById('replace-text').textContent = `${state.activeSession.name} has ${done === 1 ? '1 finished set' : `${done} finished sets`}. Starting ${routine.name} erases it.`;
  replaceDlg.returnValue = '';
  replaceDlg.showModal();
  replaceDlg.addEventListener('close', () => {
    if (replaceDlg.returnValue === 'replace') startSession(routine);
    if (replaceDlg.returnValue === 'keep') switchTab('workout');
  }, { once: true });
}
document.getElementById('plans-groups').addEventListener('click', async (e) => {
  const sBtn = e.target.closest('[data-start-routine]');
  if (sBtn) {
    const r = getAllRoutines().find((x) => x.id === sBtn.dataset.startRoutine);
    if (r && state.activeSession?.exercises.length && !state.activeSession.docId) askToReplace(r);
    else if (r) startSession(r);
    return;
  }
  const dBtn = e.target.closest('[data-del-routine]');
  if (dBtn && confirmTap(dBtn)) {
    try {
      await settlesInTime(deleteDoc(doc(db, 'routines', dBtn.dataset.delRoutine)), LOG_WAIT_MS);
      showToast('Plan deleted');
    } catch (err) {
      reportWriteError(err, OperationType.DELETE, `routines/${dBtn.dataset.delRoutine}`);
    }
  }
});

const routineDlg = document.getElementById('routine-dialog');
document.getElementById('open-routine-builder').addEventListener('click', () => {
  document.getElementById('routine-ex-checklist').innerHTML = getAllExercises().map((ex) => `
    <label class="check-item"><input type="checkbox" value="${esc(ex.id)}" /> <span>${esc(ex.name)}</span></label>
  `).join('');
  document.getElementById('routine-name-input').value = '';
  routineDlg.showModal();
});
document.getElementById('cancel-routine-btn').addEventListener('click', () => routineDlg.close());
document.getElementById('routine-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('routine-name-input').value.trim().slice(0, 80);
  const rawEquip = document.getElementById('routine-equip-input').value;
  const equip = ['gym', 'db', 'bw'].includes(rawEquip) ? rawEquip : 'gym';
  const checked = Array.from(document.querySelectorAll('#routine-ex-checklist input:checked')).map((c) => c.value);
  if (!name || !checked.length) { showToast('Pick a name and exercise'); return; }
  const btn = e.target.querySelector('[type="submit"]');
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    const user = await requireAuthUser();
    await addEntry('routines', {
      ownerId: user.uid,
      name,
      equip,
      estMin: 40,
      tag: 'Custom',
      items: checked.map((id) => ({ id, sets: 3, reps: 8 })),
      createdAt: new Date().toISOString()
    }, `Saved ${name}`);
    routineDlg.close();
  } catch (err) {
    reportWriteError(err, OperationType.CREATE, 'routines');
  } finally {
    btn.disabled = false;
  }
});

// ============== FOOD ==============
function renderMacroPie(pro, carbs, fat, cal) {
  const wrap = document.getElementById('macro-pie-wrap');
  if (!wrap) return;

  const p = clampNum(pro, 0, 100000, 0);
  const c = clampNum(carbs, 0, 100000, 0);
  const f = clampNum(fat, 0, 100000, 0);
  const totalCal = Math.round(clampNum(cal, 0, 1000000, 0));

  const pCal = p * 4;
  const cCal = c * 4;
  const fCal = f * 9;
  const macroCal = pCal + cCal + fCal;

  const slices = [
    { label: 'Protein', grams: Math.round(p), target: state.proteinTarget, cal: pCal, color: 'var(--chart-4)' },
    { label: 'Carbs', grams: Math.round(c), target: state.carbsTarget, cal: cCal, color: 'var(--chart-2)' },
    { label: 'Fat', grams: Math.round(f), target: state.fatTarget, cal: fCal, color: 'var(--chart-3)' }
  ];

  // Largest-remainder integer percentages summing to 100 when macroCal > 0
  if (macroCal > 0) {
    const raw = slices.map((s, idx) => {
      const exact = (s.cal / macroCal) * 100;
      return { idx, floor: Math.floor(exact), frac: exact - Math.floor(exact), active: s.cal > 0 };
    });
    let rem = 100 - raw.reduce((sum, r) => sum + r.floor, 0);
    const ranked = raw.filter((r) => r.active).sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < rem && i < ranked.length; i++) {
      raw[ranked[i].idx].floor += 1;
    }
    raw.forEach((r) => { slices[r.idx].pct = r.floor; });
  } else {
    slices.forEach((s) => { s.pct = 0; });
  }

  const size = 144;
  const cx = size / 2;
  const cy = size / 2;
  const r = 54;
  const stroke = 18;
  const circ = 2 * Math.PI * r;

  let offset = 0;
  const ringSegments = macroCal > 0
    ? slices.filter((s) => s.cal > 0).map((s) => {
        const segLen = (s.cal / macroCal) * circ;
        const dashOff = (-offset).toFixed(2);
        offset += segLen;
        return `<circle class="macro-pie-segment" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${segLen.toFixed(2)} ${Math.max(0, circ - segLen).toFixed(2)}" stroke-dashoffset="${dashOff}" transform="rotate(-90 ${cx} ${cy})" />`;
      }).join('')
    : '';

  const centerText = macroCal > 0
    ? `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="21" font-weight="700" fill="var(--foreground)" class="tabular">${totalCal.toLocaleString()}</text>
       <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="11" fill="var(--muted-foreground)">cal</text>`
    : `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="500" fill="var(--muted-foreground)">No macros yet</text>`;

  const legendHtml = slices.map((s) => `
    <div class="macro-legend-row">
      <span class="macro-legend-label">
        <span class="macro-swatch" style="background:${s.color}"></span>
        <span>${esc(s.label)}</span>
      </span>
      <span class="macro-legend-values">
        <strong class="macro-legend-grams">${s.grams} / ${s.target}g</strong>
        <span class="macro-legend-pct">${s.pct}%</span>
      </span>
    </div>
  `).join('');

  wrap.innerHTML = `
    <svg class="macro-pie-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Macro calorie breakdown">
      <circle class="macro-pie-track" cx="${cx}" cy="${cy}" r="${r}" stroke-width="${stroke}" />
      ${ringSegments}
      ${centerText}
    </svg>
    <div class="macro-legend">${legendHtml}</div>
  `;
}

function renderFood() {
  document.getElementById('nutrition-day-input').value = state.selectedDay;
  // Keep goals that are still being typed
  if (!goalsEdited) {
    document.getElementById('target-cal-input').value = String(state.calorieTarget);
    document.getElementById('target-pro-input').value = String(state.proteinTarget);
    document.getElementById('target-c-input').value = String(state.carbsTarget);
    document.getElementById('target-f-input').value = String(state.fatTarget);
  }

  const meals = state.nutritionLogs.filter((m) => m.day === state.selectedDay);
  const cal = meals.reduce((s, m) => s + clampNum(m.calories, 0, 15000, 0), 0);
  const pro = meals.reduce((s, m) => s + clampNum(m.protein, 0, 1000, 0), 0);
  const carbs = meals.reduce((s, m) => s + clampNum(m.carbs, 0, 2000, 0), 0);
  const fat = meals.reduce((s, m) => s + clampNum(m.fat, 0, 1000, 0), 0);

  document.getElementById('cal-headline').textContent = `${cal.toLocaleString()} / ${state.calorieTarget.toLocaleString()} cal`;
  document.getElementById('pro-headline').textContent = `${pro} / ${state.proteinTarget}g protein`;
  document.getElementById('cal-bar').style.width = `${Math.min(100, Math.round((cal / Math.max(1, state.calorieTarget)) * 100))}%`;
  document.getElementById('pro-bar').style.width = `${Math.min(100, Math.round((pro / Math.max(1, state.proteinTarget)) * 100))}%`;

  renderMacroPie(pro, carbs, fat, cal);

  document.getElementById('meal-count-label').textContent = `${meals.length} ${meals.length === 1 ? 'item' : 'items'}`;
  document.getElementById('meal-list').innerHTML = meals.length ? meals.map((m) => {
    const mCal = Math.round(clampNum(m.calories, 0, 15000, 0));
    const mPro = Math.round(clampNum(m.protein, 0, 1000, 0));
    const mCarb = Math.round(clampNum(m.carbs, 0, 2000, 0));
    const mFat = Math.round(clampNum(m.fat, 0, 1000, 0));
    return `
    <div>
      <div>
        <strong>${esc(m.label)}</strong>
        <div class="muted tabular">${mCal} cal · ${mPro}g protein · ${mCarb}g carbs · ${mFat}g fat</div>
      </div>
      <button type="button" data-del-meal="${esc(m.docId)}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
    </div>`;
  }).join('') : `<div><span class="muted">Nothing logged for ${esc(fmtDay(state.selectedDay))}.</span></div>`;

  const todayLocal = dayKey();
  const days = [...new Set(state.nutritionLogs.map((m) => m.day))].filter((d) => d && d !== todayLocal).sort().reverse().slice(0, 7);
  document.getElementById('nutrition-history').innerHTML = days.length ? days.map((d) => {
    const dm = state.nutritionLogs.filter((m) => m.day === d);
    const dCal = Math.round(dm.reduce((s, m) => s + clampNum(m.calories, 0, 15000, 0), 0));
    const dPro = Math.round(dm.reduce((s, m) => s + clampNum(m.protein, 0, 1000, 0), 0));
    return `<button type="button" class="history-row-btn" data-jump-day="${esc(d)}"><strong>${esc(fmtDay(d))}</strong><span class="muted tabular">${dCal.toLocaleString()} cal · ${dPro}g protein</span></button>`;
  }).join('') : `<div><span class="muted">No past days yet.</span></div>`;
}

document.getElementById('nutrition-history').addEventListener('click', (e) => {
  const b = e.target.closest('[data-jump-day]');
  if (!b) return;
  state.selectedDay = b.dataset.jumpDay;
  renderFood();
});
document.getElementById('nutrition-day-input').addEventListener('change', (e) => {
  state.selectedDay = e.target.value || dayKey();
  renderFood();
});

async function saveMeal(entry) {
  const label = String(entry?.label ?? '').trim().slice(0, 80);
  if (!label) { showToast('Enter a food name'); return false; }
  const calories = Math.round(clampNum(entry?.calories, 0, 15000, 0));
  const protein = Math.round(clampNum(entry?.protein, 0, 1000, 0));
  const carbs = Math.round(clampNum(entry?.carbs, 0, 2000, 0));
  const fat = Math.round(clampNum(entry?.fat, 0, 1000, 0));
  const day = () => { startNewDay(); return state.selectedDay; };
  try {
    const user = await requireAuthUser();
    await addEntry('nutritionLogs', {
      ownerId: user.uid,
      day: day(),
      label,
      calories,
      protein,
      carbs,
      fat,
      createdAt: new Date().toISOString()
    }, `Added ${label}`);
    return true;
  } catch (err) {
    reportWriteError(err, OperationType.CREATE, 'nutritionLogs');
    return false;
  }
}

// Food search: picking a result fills the form with one serving, and −/+ scales it
let pickedFood = null;
const foodFields = { calories: 'meal-cal', protein: 'meal-p', carbs: 'meal-c', fat: 'meal-f' };

function findFoods(text) {
  const words = searchWords(text);
  if (words.join('').length < 2) return [];
  const mine = new Map();
  [...state.nutritionLogs]
    .sort((a, b) => String(b.createdAt || b.day).localeCompare(String(a.createdAt || a.day)))
    .forEach((m) => {
      const key = String(m.label || '').toLowerCase();
      if (key && !mine.has(key)) mine.set(key, { name: String(m.label), serving: 'You logged this before', mine: true, calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat });
    });
  const rank = (f) => searchRank(words, `${f.name} ${f.also || ''}`);
  const top = (list, max) => list.map((f) => [rank(f), f]).filter(([r]) => r >= 0).sort((a, b) => a[0] - b[0]).slice(0, max).map(([, f]) => f);
  return [...top([...mine.values()], 2), ...top(FOODS, 8)];
}

let foodMatches = [];
function renderFoodMatches(list) {
  foodMatches = list;
  const el = document.getElementById('food-matches');
  el.hidden = !list.length;
  el.innerHTML = list.map((f, i) => `
    <button type="button" data-food="${i}" class="food-match">
      <span><strong>${esc(f.name)}</strong><span class="muted">${esc(f.serving)}</span></span>
      <span class="muted tabular">${Math.round(clampNum(f.calories, 0, 15000, 0))} cal · ${Math.round(clampNum(f.protein, 0, 1000, 0))}g protein</span>
    </button>`).join('');
}

function renderServing() {
  document.getElementById('serving-row').hidden = !pickedFood;
  if (!pickedFood) return;
  document.getElementById('serving-size').textContent = pickedFood.serving;
  document.getElementById('serving-count').textContent = pickedFood.count;
  document.getElementById('serving-less').disabled = pickedFood.count <= 0.5;
  document.getElementById('serving-more').disabled = pickedFood.count >= 20;
  Object.entries(foodFields).forEach(([key, id]) => {
    document.getElementById(id).value = Math.round(clampNum(pickedFood[key], 0, 15000, 0) * pickedFood.count);
  });
}

function servingLabel() {
  if (!pickedFood) return '';
  const times = pickedFood.count === 1 ? '' : `${pickedFood.count} × `;
  if (pickedFood.mine) return times && ` × ${pickedFood.count}`;
  return ` (${times}${pickedFood.serving})`;
}

const mealForm = document.getElementById('meal-form');
function updateMealClear() {
  document.getElementById('meal-clear').hidden = ![...mealForm.querySelectorAll('input')].some((i) => i.value);
}

function resetMealForm() {
  mealForm.reset();
  pickedFood = null;
  renderFoodMatches([]);
  renderServing();
  updateMealClear();
}

document.getElementById('meal-clear').addEventListener('click', () => {
  resetMealForm();
  document.getElementById('meal-label').focus();
});
document.getElementById('meal-label').addEventListener('input', (e) => {
  // The numbers belong to the picked food, so they go when its name changes
  if (pickedFood) Object.values(foodFields).forEach((id) => { document.getElementById(id).value = ''; });
  pickedFood = null;
  renderServing();
  renderFoodMatches(findFoods(e.target.value));
});
Object.entries(foodFields).forEach(([key, id]) => document.getElementById(id).addEventListener('input', (e) => {
  // A corrected number becomes part of the serving, so − and + keep it
  if (pickedFood) pickedFood[key] = clampNum(e.target.value, 0, 15000, 0) / pickedFood.count;
}));
mealForm.addEventListener('input', updateMealClear);
document.getElementById('food-matches').addEventListener('click', (e) => {
  const b = e.target.closest('[data-food]');
  const food = b && foodMatches[Number(b.dataset.food)];
  if (!food) return;
  pickedFood = { ...food, count: 1 };
  document.getElementById('meal-label').value = food.name;
  renderFoodMatches([]);
  renderServing();
  updateMealClear();
  document.getElementById('serving-more').focus();
});
[['serving-less', -0.5], ['serving-more', 0.5]].forEach(([id, step]) => document.getElementById(id).addEventListener('click', () => {
  if (!pickedFood) return;
  pickedFood.count = Math.min(20, Math.max(0.5, pickedFood.count + step));
  renderServing();
}));

document.getElementById('meal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('[type="submit"]');
  if (btn.disabled) return;
  btn.disabled = true;
  const typed = document.getElementById('meal-label').value;
  const ok = await saveMeal({
    label: document.getElementById('meal-label').value + servingLabel(),
    calories: document.getElementById('meal-cal').value,
    protein: document.getElementById('meal-p').value,
    carbs: document.getElementById('meal-c')?.value,
    fat: document.getElementById('meal-f')?.value
  });
  btn.disabled = false;
  // Keep the next food if it was typed while this one was still saving
  if (ok && document.getElementById('meal-label').value === typed) resetMealForm();
});
document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', async () => {
  b.disabled = true;
  try {
    const preset = JSON.parse(b.dataset.preset);
    await saveMeal({
      label: preset?.label,
      calories: preset?.calories,
      protein: preset?.protein,
      carbs: preset?.carbs ?? 0,
      fat: preset?.fat ?? 0
    });
  } catch {
    showToast('Invalid preset');
  } finally {
    b.disabled = false;
  }
}));
document.getElementById('meal-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-meal]');
  if (!b || !confirmTap(b)) return;
  try {
    await settlesInTime(deleteDoc(doc(db, 'nutritionLogs', b.dataset.delMeal)), LOG_WAIT_MS);
    showToast('Removed');
  } catch (err) {
    reportWriteError(err, OperationType.DELETE, `nutritionLogs/${b.dataset.delMeal}`);
  }
});
document.getElementById('target-form').addEventListener('input', () => { goalsEdited = true; });
document.getElementById('target-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const parseTarget = (id, min, max, fallback) => {
    const raw = document.getElementById(id)?.value?.trim();
    return raw ? Math.round(clampNum(raw, min, max, fallback)) : fallback;
  };
  const nextCal = parseTarget('target-cal-input', 800, 10000, state.calorieTarget);
  const nextPro = parseTarget('target-pro-input', 20, 500, state.proteinTarget);
  const nextCarbs = parseTarget('target-c-input', 0, 1500, state.carbsTarget);
  const nextFat = parseTarget('target-f-input', 10, 400, state.fatTarget);
  try {
    await requireAuthUser();
    goalsEdited = false;
    const saved = await persistSettings({ calorieTarget: nextCal, proteinTarget: nextPro, carbsTarget: nextCarbs, fatTarget: nextFat });
    renderFood();
    renderToday();
    if (saved) showToast('Goals saved');
  } catch (err) {
    reportWriteError(err, OperationType.WRITE, 'userSettings');
  }
});

// ============== PROGRESS ==============
function renderProgress() {
  const sHist = state.workouts.filter((h) => h.type === 'strength');
  const vol = sHist
    .filter((h) => Date.now() - new Date(h.date).getTime() <= 30 * 86400000)
    .reduce((sum, h) => sum + (h.exercises || []).reduce((s2, e) => s2 + (e.sets || []).reduce((s3, st) => s3 + (Number(st.w) || 0) * (Number(st.r) || 0), 0), 0), 0);
  const cardioCount = state.workouts.filter((h) => h.type === 'cardio').length;

  document.getElementById('stat-total-workouts').textContent = String(state.workouts.length);
  document.getElementById('stat-total-volume').textContent = `${Math.round(fmtWeight(vol)).toLocaleString()} ${state.unit}`;
  document.getElementById('stat-cardio-count').textContent = String(cardioCount);

  const sel = document.getElementById('chart-exercise-select');
  const ids = Array.from(new Set(sHist.flatMap((h) => (h.exercises || []).map((e) => e.id)))).filter((id) => id !== BONUS_REPS.id);
  const prev = sel.value;
  sel.innerHTML = ids.length ? ids.map((id) => `<option value="${esc(id)}">${esc(EX_MAP[id]?.name || id)}</option>`).join('') : `<option value="">No lifts yet</option>`;
  if (ids.includes(prev)) sel.value = prev;
  drawE1RMChart(sel.value);

  document.getElementById('history-list').innerHTML = state.workouts.length ? state.workouts.slice(0, 15).map((h) => {
    const d = fmtShortDate(h.date);
    const n = (h.exercises || []).length;
    const summary = h.type === 'strength' ? `${n} ${n === 1 ? 'exercise' : 'exercises'}` : 'Cardio';
    return `<div>
      <div><strong>${esc(h.name)}</strong><div class="muted tabular">${esc(d)} · ${summary}</div></div>
      <button type="button" data-del-workout="${esc(h.docId)}" aria-label="Remove ${esc(h.name)}, ${esc(d)}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
    </div>`;
  }).join('') : `<div><span class="muted">No workouts logged yet.</span></div>`;
}

document.getElementById('history-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-workout]');
  if (!b || !confirmTap(b)) return;
  const id = b.dataset.delWorkout;
  try {
    await settlesInTime(deleteDoc(doc(db, 'workouts', id)), LOG_WAIT_MS);
    showToast('Workout removed');
  } catch (err) {
    reportWriteError(err, OperationType.DELETE, `workouts/${id}`);
  }
});

function drawE1RMChart(exId) {
  const wrap = document.getElementById('e1rm-chart-wrap');
  if (!exId) { wrap.innerHTML = `<p class="muted" style="padding:22px 0;text-align:center">Log lifts to see your strength trend.</p>`; return; }
  const pts = [];
  const reps = [];
  for (const h of [...state.workouts].reverse()) {
    if (h.type !== 'strength') continue;
    const sets = setsOf(h, exId);
    if (!sets.length) continue;
    const best = Math.max(...sets.map((s) => epley(s.w, s.r)));
    if (best > 0) pts.push({ date: fmtShortDate(h.date), val: fmtWeight(best) });
    else reps.push({ date: fmtShortDate(h.date), val: Math.max(...sets.map((s) => Number(s.r) || 0)) });
  }
  // Lifts done without weight show their best reps instead
  const byReps = !pts.length && reps.length > 0;
  if (byReps) pts.push(...reps);
  if (!pts.length) { wrap.innerHTML = `<p class="muted" style="padding:22px 0;text-align:center">No sets yet for this lift.</p>`; return; }
  // Draw at the real width so the newest lift always fits and labels stay readable
  const w = Math.max(240, wrap.clientWidth || 340), h = 170, padL = 38, padR = 24, padT = 22, padB = 26;
  const minV = Math.min(...pts.map((p) => p.val)) * 0.94, maxV = Math.max(...pts.map((p) => p.val)) * 1.04;
  const span = Math.max(10, maxV - minV);
  const xStep = pts.length > 1 ? (w - padL - padR) / (pts.length - 1) : 0;
  const coords = pts.map((p, i) => ({ x: pts.length > 1 ? padL + i * xStep : w / 2, y: padT + (1 - (p.val - minV) / span) * (h - padT - padB), ...p }));
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  // Label every nth point, counting back from the newest
  const labeled = (i, room) => (coords.length - 1 - i) % Math.max(1, Math.ceil(room / (xStep || room))) === 0;
  wrap.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">
      <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="var(--border)" stroke-dasharray="3 3" />
      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="var(--border)" />
      <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="12" fill="var(--muted-foreground)">${Math.round(maxV)}</text>
      <text x="${padL - 6}" y="${h - padB + 4}" text-anchor="end" font-size="12" fill="var(--muted-foreground)">${Math.round(minV)}</text>
      ${coords.length > 1 ? `<path d="${pathD}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${coords.map((c, i) => `<circle cx="${c.x}" cy="${c.y}" r="4.5" fill="var(--card)" stroke="var(--primary)" stroke-width="2.5" />${labeled(i, 34) ? `<text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--foreground)">${Math.round(c.val)}</text>` : ''}${labeled(i, 48) ? `<text x="${c.x}" y="${h - 7}" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">${esc(c.date)}</text>` : ''}`).join('')}
    </svg>${byReps ? '<p class="muted" style="text-align:center">Most reps in one set</p>' : ''}`;
}
document.getElementById('chart-exercise-select').addEventListener('change', (e) => drawE1RMChart(e.target.value));
window.addEventListener('resize', () => {
  if (!document.getElementById('panel-progress').hidden) drawE1RMChart(document.getElementById('chart-exercise-select').value);
});

document.getElementById('export-csv-btn').addEventListener('click', () => {
  if (!state.workouts.length) { showToast('No workouts to export'); return; }
  const rows = ['date,workout,type,exercise,weight_lb,reps'];
  for (const h of state.workouts) {
    // The day and time on this phone, not universal time
    const when = `${dayKey(h.date)} ${new Date(h.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    if (h.type === 'cardio') {
      rows.push([when, h.name, 'cardio', '', 0, 0].map(csvCell).join(','));
    } else {
      for (const e of h.exercises || []) {
        for (const s of e.sets || []) {
          rows.push([when, h.name, 'strength', EX_MAP[e.id]?.name || e.id, Number(s.w) || 0, Number(s.r) || 0].map(csvCell).join(','));
        }
      }
    }
  }
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'kinetik-workouts.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Spreadsheet saved');
});

document.getElementById('delete-account-btn').addEventListener('click', async (ev) => {
  const btn = ev.currentTarget;
  const user = auth.currentUser;
  if (!user) { showToast('Sign in first'); return; }
  if (!confirmTap(btn)) return;
  btn.disabled = true;
  const { uid } = user;
  // Without a connection nothing may be deleted, so stop instead of queuing it
  const online = async (work) => {
    if (!navigator.onLine || !(await settlesInTime(work, 20000))) throw Object.assign(new Error('Offline'), { code: 'unavailable' });
    return work;
  };
  try {
    if (!navigator.onLine) throw Object.assign(new Error('Offline'), { code: 'unavailable' });
    // Prove the account can be deleted before touching any data
    await confirmRecentSignIn(user);
    clearListeners();
    for (const col of ['workouts', 'routines', 'nutritionLogs']) {
      const snap = await online(getDocsFromServer(query(collection(db, col), where('ownerId', '==', uid))));
      await online(Promise.all(snap.docs.map((d) => deleteDoc(d.ref))));
    }
    await online(deleteDoc(doc(db, 'userSettings', uid)));
    await deleteUser(user);
    [SESSION_KEY, CHECKINS_KEY, PU_DONE_KEY, GOALS_KEY, SETTINGS_KEY].forEach((base) => writePhone(keyFor(base, uid), null));
    useAccount(null);
    switchTab('today');
    showToast('Account deleted');
    // Also erase the copy kept on this phone, then restart with an empty one
    await terminate(db).then(() => clearIndexedDbPersistence(db)).catch(() => {});
    setTimeout(() => location.reload(), 1200);
  } catch (err) {
    const code = String(err?.code || '');
    showToast(code === 'unavailable' || code === 'auth/network-request-failed' ? 'Connect to the internet to delete your account'
      : code === 'auth/user-mismatch' ? 'Pick the Google account you use here'
        : code === 'auth/cancelled-by-user' || code === 'auth/popup-closed-by-user' ? 'Account not deleted'
          : code.startsWith('auth/') ? 'Sign out, sign in again, then delete' : 'Could not delete everything. Try again');
    if (auth.currentUser) startSync(auth.currentUser);
  } finally {
    btn.disabled = false;
  }
});

// ============== PLUS ULTRA ==============
const BONUS_GOAL = 100;
const allSets = (session) => (session?.exercises || []).flatMap((e) => e.sets.map((s) => ({ ...s, id: e.id })));
const sumReps = (exercises) => (exercises || [])
  .filter((e) => e.id === BONUS_REPS.id)
  .reduce((sum, e) => sum + (e.sets || []).reduce((n, s) => n + (Number(s.r) || 0), 0), 0);

// Finishers proven by the sets in a workout
function sessionFinishers(session) {
  const done = allSets(session).filter((s) => s.done);
  return [
    done.some((s) => s.plan && s.r > s.plan) && 'one-more-rep',
    done.some((s) => s.drop) && 'drop-set'
  ].filter(Boolean);
}

function bonusRepsToday() {
  const saved = state.workouts
    .filter((h) => dayKey(h.date) === dayKey() && h.docId !== state.activeSession?.docId)
    .reduce((sum, h) => sum + sumReps(h.exercises), 0);
  return saved + sumReps(completedExercises(state.activeSession || { exercises: [] }));
}

// The smallest step up from your best set
function getNextPeak(exId) {
  let best = null;
  for (const h of state.workouts) {
    if (h.type !== 'strength' || (h.docId && h.docId === state.activeSession?.docId)) continue;
    for (const s of setsOf(h, exId)) {
      const est = epley(s.w, s.r);
      if (est > (best?.est || 0)) best = { w: Number(s.w), r: Number(s.r), est };
    }
  }
  if (!best) return null;
  const inc = EX_MAP[exId]?.inc || 5;
  const w = state.unit === 'kg' ? toBaseLb(fmtWeight(best.w) + (inc >= 5 ? 2.5 : 1)) : best.w + inc;
  return { id: exId, best, w, r: best.r };
}

// Three quarters of the last weighted set you checked off
function getDropSet() {
  const last = allSets(state.activeSession).filter((s) => s.done && s.w > 0 && !s.drop).pop();
  if (!last) return null;
  const shown = fmtWeight(last.w);
  const step = state.unit === 'kg' ? 2.5 : 5;
  const drop = Math.max(step, roundToInc(shown * 0.75, step));
  return drop < shown ? { id: last.id, from: last.w, w: toBaseLb(drop), r: last.r } : null;
}

// Add a set to the workout in progress, starting one if needed
function addUltraSet(exId, set) {
  state.activeSession ||= { name: 'Plus Ultra', exercises: [] };
  const entry = state.activeSession.exercises.find((e) => e.id === exId);
  if (entry) entry.sets.push(set);
  else state.activeSession.exercises.push({ id: exId, sets: [set] });
  saveActiveSession();
  renderPlusUltra();
  document.getElementById('live-dot').hidden = false;
}

const puStatus = (done, label) => `<span class="pu-status${done ? ' done' : ''}" role="img" aria-label="${label}: ${done ? 'done' : 'not done yet'}">${done ? '✓' : ''}</span>`;

function renderPlusUltra() {
  document.getElementById('pu-streak-text').textContent = `${getStreak().count} Strong days and counting`;
  document.getElementById('pu-workout-btn').hidden = !state.activeSession;

  const ids = [...new Set(state.workouts
    .filter((h) => h.type === 'strength')
    .flatMap((h) => (h.exercises || []).map((e) => e.id)))];
  const peaks = ids.map(getNextPeak).filter(Boolean).sort((a, b) => b.best.est - a.best.est).slice(0, 4);
  const sets = allSets(state.activeSession);
  document.getElementById('pu-peaks-list').innerHTML = peaks.length ? peaks.map((p) => {
    const name = esc(EX_MAP[p.id]?.name || p.id);
    const beaten = sets.some((s) => s.id === p.id && s.done && epley(s.w, s.r) > p.best.est);
    const added = sets.some((s) => s.id === p.id && !s.done && s.w === p.w && s.r === p.r);
    const action = beaten
      ? puStatus(true, `New best on ${name}`)
      : `<button type="button" data-pu-peak="${esc(p.id)}" aria-label="Add ${name} to workout" class="pu-add-btn"${added ? ' disabled' : ''}>${added ? 'Added' : 'Add'}</button>`;
    return `<div class="pu-row">
      <div class="pu-info"><strong>${name}</strong><span class="muted tabular">Best ${fmtWeight(p.best.w)} × ${p.best.r}</span></div>
      <strong class="pu-value tabular">${fmtWeight(p.w)} ${state.unit} × ${p.r}</strong>
      ${action}
    </div>`;
  }).join('') : `<div class="pu-empty">Finish a workout with weights and your next peak shows up here.</div>`;

  const doneToday = new Set([...(loadPuDone()[dayKey()] || []), ...sessionFinishers(state.activeSession)]);
  const bonus = bonusRepsToday();
  const canUndo = sumReps(state.activeSession?.exercises) > 0;
  const drop = getDropSet();
  const dropAdded = sets.some((s) => s.drop);
  const dropDone = doneToday.has('drop-set');
  const extraRep = doneToday.has('one-more-rep');
  document.getElementById('pu-finishers-list').innerHTML = `
    <div class="pu-finisher${bonus >= BONUS_GOAL ? ' done' : ''}">
      <div class="pu-row">
        <div class="pu-info"><strong>100 Bonus Reps</strong><span class="muted">Push-ups, squats or lunges</span></div>
        <strong class="pu-value pu-count tabular">${bonus}<span class="muted"> / ${BONUS_GOAL}</span></strong>
      </div>
      <div class="bar-track" aria-hidden="true"><div class="bar-fill gold" style="width:${Math.min(100, bonus)}%"></div></div>
      <div class="pu-bonus-btns">
        <button type="button" data-pu-bonus="10" aria-label="Add 10 bonus reps" class="btn btn-gold">+10</button>
        <button type="button" data-pu-bonus="25" aria-label="Add 25 bonus reps" class="btn btn-gold">+25</button>
        <button type="button" data-pu-undo aria-label="Undo last bonus reps" class="btn btn-ghost"${canUndo ? '' : ' disabled'}>Undo</button>
      </div>
    </div>
    <div class="pu-finisher pu-row${dropDone ? ' done' : ''}">
      <div class="pu-info"><strong>Drop Set</strong><span class="muted">${dropDone
        ? 'Done today'
        : dropAdded
          ? 'Added. Check it off in your workout'
          : drop ? `${esc(EX_MAP[drop.id]?.name || drop.id)}: last set ${fmtWeight(drop.from)} ${state.unit}` : 'Check off a weighted set first'}</span></div>
      ${!dropDone && !dropAdded && drop ? `<strong class="pu-value tabular">${fmtWeight(drop.w)} ${state.unit}</strong><button type="button" data-pu-drop aria-label="Add drop set to workout" class="pu-add-btn">Add</button>` : puStatus(dropDone, 'Drop Set')}
    </div>
    <div class="pu-finisher pu-row${extraRep ? ' done' : ''}">
      <div class="pu-info"><strong>One More Rep</strong><span class="muted">${extraRep ? 'You beat your planned reps' : 'Beat your planned reps on any set'}</span></div>
      ${puStatus(extraRep, 'One More Rep')}
    </div>`;
}

document.getElementById('panel-plusultra').addEventListener('click', (e) => {
  const peakBtn = e.target.closest('[data-pu-peak]');
  if (peakBtn) {
    const p = getNextPeak(peakBtn.dataset.puPeak);
    if (!p) return;
    addUltraSet(p.id, { w: p.w, r: p.r, plan: p.r, done: false });
    showToast('Added to your workout');
    return;
  }
  if (e.target.closest('[data-pu-drop]')) {
    const drop = getDropSet();
    if (!drop) return;
    addUltraSet(drop.id, { w: drop.w, r: drop.r, drop: true, done: false });
    showToast('Drop set added to your workout');
    return;
  }
  const bonusBtn = e.target.closest('[data-pu-bonus]');
  if (bonusBtn) {
    const reps = Number(bonusBtn.dataset.puBonus);
    const before = bonusRepsToday();
    addUltraSet(BONUS_REPS.id, { w: 0, r: reps, done: true });
    if (before < BONUS_GOAL && before + reps >= BONUS_GOAL) showToast('100 Bonus Reps done!');
    document.querySelector(`[data-pu-bonus="${reps}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (e.target.closest('[data-pu-undo]')) {
    const { activeSession } = state;
    const entry = activeSession?.exercises.find((x) => x.id === BONUS_REPS.id);
    if (!entry) return;
    entry.sets.pop();
    if (!entry.sets.length) activeSession.exercises.splice(activeSession.exercises.indexOf(entry), 1);
    // Drop a workout that only existed for these reps
    if (!activeSession.exercises.length && activeSession.name === 'Plus Ultra' && !activeSession.docId) state.activeSession = null;
    saveActiveSession();
    renderPlusUltra();
    document.getElementById('live-dot').hidden = !state.activeSession;
  }
});

function renderAll() {
  document.querySelectorAll('.unit-txt').forEach((el) => { el.textContent = state.unit; });
  const { open } = getStreak();
  const onUltra = document.getElementById('tab-plusultra').getAttribute('aria-selected') === 'true';
  if (onUltra && !open) switchTab('today');
  else renderToday();
  renderPlans();
  renderFood();
  renderProgress();
  if (open) renderPlusUltra();
  // The boxes hold numbers in the old unit until they are redrawn
  const boxes = document.getElementById('active-exercises-container');
  if (state.activeSession && boxes.dataset.unit !== state.unit) renderWorkout();
}

renderAll();
