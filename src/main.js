import {
  collection,
  deleteDoc,
  getDocsFromServer,
  doc,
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
import { UNSENT_KEY, saveDoc, removeDoc, sendUnsent, watchForCrash } from './store.js';
import { EXERCISES, EX_MAP, BONUS_REPS, MUSCLES, BUILT_IN_ROUTINES, PLAN_GOALS } from './data.js';
import { mondayOf, liftStories, newBests } from './progress.js';
import { makeWeek, weekDays, sortGoals, aboutMix, WEEK_DAYS } from './week.js';
import { FOODS } from './foods.js';
import { foodFacts, foodNamed } from './food-facts.js';
import { otisSvg, sayingFor, blazeSvg, drawBlaze, sproutSvg } from './crew.js';
import { SKIPS, STARTER_FOODS, AFTER_FOODS, CARDIO_MUSCLES, afterFood, isLong, suits } from './after.js';
import { OWN_SUPPLEMENT, factsFor, findSupplements, COMMON, cleanSupplement, isFood, sameName, readSupplements, mergeSupplements, packSupplements } from './supplements.js';
import { hasGuide, guideText, guideSvg, drawGuide, guidePosition, guideEnd } from './guide.js';
import { PARTS, STRETCHES, partOf, everyStretch, stretchesFor, pickStretches, stretchSvg, stretchFrame, bodyMap, agoShade } from './recovery.js';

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
const STRETCHED_KEY = 'kinetik.stretched.v1';
const SUPPLEMENTS_KEY = 'kinetik.supplements.v1';
const SKIP_FOODS_KEY = 'kinetik.skipFoods.v1';
const GOALS_KEY = 'kinetik.weeklyGoals.v1';
const SETTINGS_KEY = 'kinetik.settings.v1';
const WEEK_KEY = 'kinetik.week.v1';
const WEEK_PENDING_KEY = 'kinetik.weekPending.v1';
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
  if (Number.isInteger(raw.week?.id) && Number.isInteger(raw.week.day)) session.week = { id: raw.week.id, day: raw.week.day };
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

// My week: the goal (also: a second one mixed in), and which of its workouts are done. The days and the place come from settings.
// hidden: someone said "Not now", so Today stops asking.
// own: the workouts someone chose, each with a copy of its exercises, so a deleted plan does not leave a hole
function cleanOwnWeek(list) {
  if (!Array.isArray(list) || list.length < 2 || list.length > 6) return null;
  const own = list.map((d) => ({
    plan: String(d?.plan || ''),
    name: typeof d?.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 80) : 'Workout',
    equip: ['gym', 'db', 'bw'].includes(d?.equip) ? d.equip : 'gym',
    ...(d?.fit === true && { fit: true }),
    items: (Array.isArray(d?.items) ? d.items : []).filter((it) => typeof it?.id === 'string' && it.id).slice(0, 40)
      .map((it) => ({ id: it.id, sets: Math.round(clampNum(it.sets, 1, 20, 3)), reps: Math.round(clampNum(it.reps, 1, 500, 8)) }))
  }));
  return own.every((d) => d.items.length) ? own : null;
}
function cleanWeek(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const own = cleanOwnWeek(raw.own);
  if (!(own || PLAN_GOALS.some((g) => g.id === raw.goal)) || !Number.isInteger(raw.id)) return raw.hidden === true ? { hidden: true } : null;
  return { id: raw.id, ...(own ? { own } : { goal: raw.goal, ...(raw.also !== raw.goal && PLAN_GOALS.some((g) => g.id === raw.also) && { also: raw.also }) }), done: Array.isArray(raw.done) ? [...new Set(raw.done.filter((n) => Number.isInteger(n) && n >= 0 && n < 6))] : [] };
}
const loadWeek = (account) => cleanWeek(readPhoneObject(WEEK_KEY, account));
const keepWeek = (week) => writePhone(keyFor(WEEK_KEY), week ? JSON.stringify(week) : null);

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
// The stretches checked off today
function loadStretched(account) {
  const { day, ids } = readPhoneObject(STRETCHED_KEY, account);
  return day === dayKey() && Array.isArray(ids) ? ids.filter((id) => Object.hasOwn(STRETCHES, id)) : [];
}
const saveStretched = (ids) => writePhone(keyFor(STRETCHED_KEY), ids.length ? JSON.stringify({ day: dayKey(), ids }) : null);
const loadSupplements = (account) => readSupplements(readPhoneObject(SUPPLEMENTS_KEY, account));
const saveSupplements = (data) => writePhone(keyFor(SUPPLEMENTS_KEY), data.list.length ? packSupplements(data) : null);
const loadSkips = (account) => {
  const { ids } = readPhoneObject(SKIP_FOODS_KEY, account);
  return Array.isArray(ids) ? SKIPS.map((s) => s.id).filter((id) => ids.includes(id)) : [];
};
const saveSkips = (ids) => writePhone(keyFor(SKIP_FOODS_KEY), ids.length ? JSON.stringify({ ids }) : null);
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
  equip: d?.equip === 'bw' ? 'bw' : 'gym', // older versions also saved 'db'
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
let weekSynced = false; // true once the server has said which week the account has
let weekRefused = false;
let goalsEdited = false;

// State
const state = {
  user: null,
  ...DEFAULT_SETTINGS,
  ...startSettings?.values,
  feel: normalizeFeel(loadCheckIns()[dayKey()]), // easy | normal | push
  planGoals: [], // none means all of them
  week: loadWeek(),
  recIndex: 0,
  customRoutines: [],
  workouts: [],
  nutritionLogs: [],
  selectedDay: dayKey(),
  activeSession: loadActiveSession()
};

let unsubs = [];
let workoutsLoaded = false;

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
// Pass undo to offer a way back for a few seconds
function showToast(msg, undo = null) {
  const el = document.getElementById('toast');
  // Reopen the popover so the message sits above any open dialog
  if (el.showPopover) {
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }
  el.textContent = msg;
  if (undo) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Undo';
    btn.addEventListener('click', () => {
      el.classList.remove('show');
      undo();
    }, { once: true });
    el.append(btn);
  }
  el.classList.toggle('has-undo', Boolean(undo));
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), undo ? 7000 : 2400);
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
// Counts removals, so a slow "Added" message never replaces the Undo of something removed since
let removals = 0;
async function addEntry(col, data, savedMsg, canUndo = false) {
  const ref = doc(collection(db, col));
  const removedBefore = removals;
  const tell = (msg, undoFn) => { if (removals === removedBefore) showToast(msg, undoFn); };
  let undone = false;
  const undo = canUndo ? () => {
    undone = true;
    removeDoc(ref).catch((err) => reportWriteError(err, OperationType.DELETE, col));
  } : null;
  const save = saveDoc(ref, data);
  if (await settlesInTime(save, LOG_WAIT_MS)) {
    tell(savedMsg, undo);
    return ref.id;
  }
  tell('Saved on this phone. Will sync later', undo);
  save.then(() => { if (!undone) tell(savedMsg); }, (err) => reportWriteError(err, OperationType.CREATE, col));
  return ref.id;
}

// Remove something at once, with a way to put it back exactly as it was
function removeEntry(col, item, msg) {
  const { docId, id, isCustom, ...data } = item;
  removals++;
  const owner = accountId;
  const ref = doc(db, col, docId);
  removeDoc(ref).catch((err) => reportWriteError(err, OperationType.DELETE, `${col}/${docId}`));
  showToast(msg, () => {
    if (accountId === owner) saveDoc(ref, data).catch((err) => reportWriteError(err, OperationType.CREATE, `${col}/${docId}`));
  });
}

// Settings
const settingsDlg = document.getElementById('settings-dialog');
function renderSettings() {
  const theme = document.documentElement.dataset.theme || 'auto';
  document.querySelectorAll('[data-set-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setTheme === theme)));
  document.querySelectorAll('[data-unit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === state.unit)));
  const skips = loadSkips();
  document.querySelectorAll('[data-skip]').forEach((b) => b.setAttribute('aria-pressed', String(skips.includes(b.dataset.skip))));
}
document.getElementById('skip-foods').innerHTML = SKIPS.map(({ id, name }) => `<button type="button" data-skip="${id}" aria-pressed="false" class="btn btn-ghost">${esc(name)}</button>`).join('');
document.getElementById('skip-foods').addEventListener('click', (e) => {
  const id = e.target.closest('[data-skip]')?.dataset.skip;
  if (!id) return;
  const now = loadSkips();
  // Pork is red meat, so it follows, and can still be changed on its own
  const ids = id === 'red' ? ['red', 'pork'] : [id];
  saveSkips(now.includes(id) ? now.filter((x) => !ids.includes(x)) : [...now, ...ids]);
  renderToday();
  renderUsualFoods();
});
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
  finishWeekDay(session);
  renderToday();
  renderWorkout();
  showToast('Workout saved');
}

// Switch everything on screen and on the phone to this account. What a guest did moves to the account they sign in to.
function useAccount(user) {
  const uid = user?.uid || '';
  if (uid === accountId) return;
  workoutsLoaded = false;
  const wasGuest = !accountId;
  const guest = {
    session: wasGuest ? state.activeSession : loadActiveSession(''),
    checkIns: loadCheckIns(''),
    puDone: loadPuDone(''),
    stretched: loadStretched(''),
    supplements: loadSupplements(''),
    skips: loadSkips(''),
    goals: loadGoals(''),
    week: loadWeek(''),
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
    saveStretched([...new Set([...loadStretched(), ...guest.stretched])]);
    saveSupplements(mergeSupplements(loadSupplements(), guest.supplements));
    saveSkips([...loadSkips(), ...guest.skips]);
    if (!Object.keys(loadGoals()).length) writePhone(keyFor(GOALS_KEY), JSON.stringify(guest.goals));
    // Not marked as a change: a week already saved to the account comes first
    if (guest.week?.id || !loadWeek()) {
      keepWeek(guest.week);
      writePhone(keyFor(WEEK_PENDING_KEY), null);
    }
    [SESSION_KEY, CHECKINS_KEY, PU_DONE_KEY, STRETCHED_KEY, SUPPLEMENTS_KEY, SKIP_FOODS_KEY, GOALS_KEY, WEEK_KEY].forEach((base) => writePhone(base, null));
    settings = loadSettings() || (guest.settings && { ...guest.settings, pending: {} });
  }

  if (!wasGuest) ['choose-dialog', 'own-week-dialog'].forEach((id) => document.getElementById(id).close());
  pendingSettings = settings?.pending || {};
  settingsOnServer = null;
  weekSynced = false;
  weekRefused = false;
  finishedThisVisit.clear();
  Object.assign(state, DEFAULT_SETTINGS, settings?.values, {
    activeSession: session,
    week: loadWeek(),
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
    workoutsLoaded = true;
    state.workouts = docs.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    renderAll();
  }, (snap) => clearSyncedDraft(snap.docs), (err) => {
    if (String(err?.message || '').includes('index')) ordered = false;
  });

  listenTo('routines', () => mine('routines'), (docs) => {
    state.customRoutines = docs.map((d) => ({ id: d.docId, isCustom: true, ...d }));
    refreshOwnWeek();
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
    } else if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
      // The saved settings are gone, so the next save has to be a complete one
      settingsOnServer = false;
    }
    flushSettings();
    if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) receiveWeek(snap.data()?.week);
  });
}

onAuthStateChanged(auth, (user) => {
  clearListeners();
  state.user = user;
  useAccount(user);
  document.getElementById('auth-btn').textContent = user ? 'Sign out' : 'Sign in';
  if (user) {
    startSync(user);
    sendUnsent(user.uid, (err, path) => reportWriteError(err, OperationType.WRITE, path));
  }
});

// Saving stops working if the database library crashes, and only a restart brings it back.
// Restart as soon as nothing is open or half typed, and come back to the same page.
const REOPEN_KEY = 'kinetik.reopen';
const RESTART_GAP_MS = 30000;
let restartTimer = null;
let saveWaiting = false;
watchForCrash((waiting) => {
  saveWaiting ||= waiting;
  restartTimer ||= setInterval(() => {
    const field = document.activeElement;
    const typing = (field?.matches('input:not([type=date], [type=checkbox])') && field.value) || [...document.querySelectorAll('#meal-form input')].some((i) => i.value);
    if (typing || goalsEdited || document.querySelector('dialog[open]')) return;
    // With nothing waiting, leave a workout that is still going or an Undo alone
    if (!saveWaiting && ((state.activeSession && !state.activeSession.finishedAt) || document.querySelector('#toast.show button'))) return;
    // Without signal, only the copy of the app on this phone can open again
    if (!navigator.onLine && !navigator.serviceWorker?.controller) return;
    try {
      if (Date.now() - (JSON.parse(sessionStorage.getItem(REOPEN_KEY))?.at || 0) < RESTART_GAP_MS) return;
      const tab = document.querySelector('[id^="panel-"]:not([hidden])')?.id.replace('panel-', '');
      sessionStorage.setItem(REOPEN_KEY, JSON.stringify({ at: Date.now(), tab, day: state.selectedDay }));
    } catch {
      return;
    }
    clearInterval(restartTimer);
    location.reload();
  }, 500);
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

// My week, saved with the account as text. A change is remembered on the phone until the server has it:
// 'edit' replaces the week in the account, and 'done' only moves on the same week.
function saveWeek(week, kind = 'done') {
  keepWeek(week);
  if (!accountId) return;
  if (readPhone(keyFor(WEEK_PENDING_KEY)) !== 'edit') writePhone(keyFor(WEEK_PENDING_KEY), kind);
  if (weekSynced) sendWeek();
}
function sendWeek() {
  const uid = auth.currentUser?.uid;
  const text = JSON.stringify(state.week);
  // The server takes at most 40,000 characters
  if (!uid || uid !== accountId || weekRefused || text.length > 40000) return;
  const ref = doc(db, 'userSettings', uid);
  const updatedAt = new Date().toISOString();
  // The first save needs the other settings too. The week goes on its own, so it can never hold them back.
  if (settingsOnServer === false) {
    settingsOnServer = true;
    saveDoc(ref, { ownerId: uid, ...currentSettings(), updatedAt }, { merge: true })
      .catch((err) => { if (uid === accountId) settingsOnServer = false; logFirestoreError(err, OperationType.WRITE, `userSettings/${uid}`); });
  }
  saveDoc(ref, { ownerId: uid, week: text, updatedAt }, { merge: true }).then(() => {
    if (uid === accountId && JSON.stringify(state.week) === text) writePhone(keyFor(WEEK_PENDING_KEY), null);
  }, (err) => {
    // The week stays on this phone, and is offered again the next time the app opens
    if (uid === accountId) weekRefused = true;
    logFirestoreError(err, OperationType.WRITE, `userSettings/${uid}`);
  });
}
function receiveWeek(text) {
  const first = !weekSynced;
  weekSynced = true;
  if (typeof text !== 'string') {
    if (state.week) sendWeek();
    return;
  }
  let raw;
  try { raw = JSON.parse(text); } catch { /* handled below */ }
  const week = cleanWeek(raw);
  const known = Boolean(week) || raw === null;
  const pending = readPhone(keyFor(WEEK_PENDING_KEY));
  if (known && JSON.stringify(week) === JSON.stringify(state.week)) {
    writePhone(keyFor(WEEK_PENDING_KEY), null);
    return;
  }
  if (pending === 'edit' || (pending && week?.id && week.id === state.week?.id)) { sendWeek(); return; }
  // Text this version cannot read is left alone
  if (!known) return;
  const replaced = first && state.week?.id && week?.id !== state.week.id;
  state.week = week;
  keepWeek(week);
  writePhone(keyFor(WEEK_PENDING_KEY), null);
  renderToday();
  renderPlans();
  if (replaced) showToast('Showing the week saved to your account');
}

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
    await settlesInTime(saveDoc(doc(db, 'userSettings', uid), { ownerId: uid, ...changes, updatedAt: new Date().toISOString() }, { merge: true }), LOG_WAIT_MS);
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
  // Progress has no button in the bar: it is part of Today
  const inBar = tabId === 'progress' ? 'today' : tabId;
  tabs.forEach((t) => {
    const active = t.dataset.tab === inBar;
    t.setAttribute('aria-selected', String(active));
    const panel = document.getElementById('panel-' + t.dataset.tab);
    if (panel) panel.hidden = t.dataset.tab !== tabId;
  });
  document.getElementById('panel-progress').hidden = tabId !== 'progress';
  if (tabId === 'today') renderToday();
  if (tabId === 'workout') renderWorkout();
  if (tabId === 'plans') renderPlans();
  if (tabId === 'food') renderFood();
  if (tabId === 'progress') { openLift = null; showAll = {}; renderProgress(); }
  if (tabId === 'recovery') { recoveryPart = null; renderRecovery(); }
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
  b.addEventListener('click', () => {
    switchTab(b.dataset.gotoTab);
    if (b.id === 'week-card-today') document.getElementById('progress-title').focus();
    if (b.id === 'progress-back') document.getElementById('week-card-today').focus();
  });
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
// "185 × 8, 8, 7", or "12, 10 reps" without weight
function fmtSets(sets, unit = '') {
  const groups = [];
  for (const s of sets) {
    const w = fmtWeight(s.w);
    if (groups.at(-1)?.w === w) groups.at(-1).reps.push(Number(s.r) || 0);
    else groups.push({ w, reps: [Number(s.r) || 0] });
  }
  return groups.map((g) => (g.w ? `${g.w}${unit && ` ${unit}`} × ${g.reps.join(', ')}` : `${g.reps.join(', ')} reps`)).join(' · ');
}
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

// forGoal: keep the reps the goal asks for, and work out a weight for them from the last time
function getTarget(exId, defaultReps = 8, forGoal = false) {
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
  if (forGoal && w > 0 && ex.equip !== 'bw' && r !== defaultReps) {
    const step = Math.max(2.5, ex.inc || 5);
    // Far apart rep counts guess badly, so never jump more than a fifth
    const fit = Math.min(w * 1.2, (w * (1 + r / 30)) / (1 + defaultReps / 30));
    w = Math.max(Math.min(w, step), Math.floor(fit / step + 0.001) * step);
    r = defaultReps;
  } else if (forGoal) r = Math.max(r, defaultReps);
  if (state.feel === 'push') {
    if (ex.inc > 0 && w > 0) w += ex.inc;
    else r += 1;
  } else if (state.feel === 'easy' && w > 0) {
    w = roundToInc(w * 0.9, Math.max(2.5, ex.inc || 5));
  }
  return { w, r };
}

// Dumbbells count as gym, so a plan is either gym or bodyweight
const fitsChoice = (r) => (r.equip === 'bw') === (state.equip === 'bw');

function getFilteredRoutines() {
  const all = getAllRoutines();
  const match = all.filter(fitsChoice);
  return match.length ? match : all;
}

// ============== MY WEEK ==============
// fit: the reps follow the goal of the week, not the last workout
function myWeek() {
  if (state.week?.own) {
    return state.week.own.map((d, i) => ({ ...(getAllRoutines().find((r) => r.id === d.plan && planLifts(r).length) || d), id: `week-${i}`, week: i, fit: d.fit === true }));
  }
  return state.week?.goal ? makeWeek(state.week.goal, state.weeklyGoal, state.equip, state.week.also).map((w) => ({ ...w, fit: true })) : [];
}
const copyOfPlan = (r) => ({ plan: r.id, name: String(r.name || 'Workout'), equip: r.equip, items: planLifts(r).map(({ id, sets, reps }) => ({ id, sets, reps })) });
// Keep the copies in step with the plans they came from
function refreshOwnWeek() {
  if (!state.week?.own) return;
  const own = cleanOwnWeek(state.week.own.map((d) => {
    const live = state.customRoutines.find((r) => r.id === d.plan);
    return live && planLifts(live).length ? copyOfPlan(live) : d;
  }));
  if (!own || JSON.stringify(own) === JSON.stringify(state.week.own)) return;
  state.week = { ...state.week, own };
  // Before the server has answered, this phone may still be behind
  if (weekSynced) saveWeek(state.week);
  else keepWeek(state.week);
}
const weekGoals = () => sortGoals([state.week?.goal, state.week?.also]);
const weekDone = (days) => state.week.done.filter((n) => n < days);
const nextInWeek = (week) => week.find((w) => !state.week.done.includes(w.week)) || week[0];
// What Today offers: the next workout of the week, or a plan when there is no week
function upNext() {
  const week = myWeek();
  if (week.length) return nextInWeek(week);
  const options = getFilteredRoutines();
  return options[state.recIndex % options.length];
}
// Only a saved workout counts. After the last one the week starts over.
function finishWeekDay(session) {
  if (!session?.week || session.week.id !== state.week?.id) return;
  const days = myWeek().length;
  const done = [...new Set([...weekDone(days), session.week.day])].filter((n) => n < days);
  state.week = { ...state.week, done: done.length >= days ? [] : done };
  saveWeek(state.week);
  renderPlans();
}

const countOf = (r) => `${planLifts(r).length} ${planLifts(r).length === 1 ? 'exercise' : 'exercises'}`;
const planMuscles = (r) => [...new Set(planLifts(r).map((it) => EX_MAP[it.id]?.muscle).filter(Boolean))].join(', ') || countOf(r);

function renderWeek() {
  const card = document.getElementById('week-card');
  const week = myWeek();
  if (!week.length) {
    card.innerHTML = `<h3 class="title-md">My week</h3>
      <p class="muted">Pick your goal and how many days you train. Kinetik sets up the workouts.</p>
      <button type="button" data-plan-week class="btn btn-primary full">Plan my week</button>`;
    return;
  }
  const next = nextInWeek(week);
  const about = state.week.own ? `Built by you · ${week.length} workouts`
    : `${weekGoals().map((id) => PLAN_GOALS.find((g) => g.id === id).name).join(' + ')} · ${week.length} days · ${EQUIP_LABELS[state.equip]}`;
  card.innerHTML = `<div class="row-between">
      <div><h3 class="title-md">My week</h3><p class="muted">${about}</p></div>
      <button type="button" data-plan-week class="btn btn-ghost btn-sm">Change</button>
    </div>
    <ol class="week-list">${week.map((w) => {
    const done = state.week.done.includes(w.week);
    return `<li><button type="button" data-open-plan="${w.id}" aria-haspopup="dialog">
        <span class="week-num${done ? ' done' : w === next ? ' next' : ''}" aria-hidden="true">${done ? '✓' : w.week + 1}</span>
        <span class="grow"><strong>${esc(w.name)}</strong><span class="muted">${esc(planMuscles(w))}</span></span>
        ${done ? '<span class="sr-only">Done</span>' : w === next ? '<span class="badge">Up next</span>' : ''}
        <span class="chevron" aria-hidden="true">›</span>
      </button></li>`;
  }).join('')}</ol>`;
}

const weekDlg = document.getElementById('week-dialog');
let weekPick = {};
function renderWeekPicks() {
  const buttons = (key, list) => list.map(([value, name]) => `<button type="button" data-week-pick="${key}" value="${value}" aria-pressed="${key === 'goals' ? weekPick.goals.includes(value) : weekPick[key] === value}" class="week-pick">${name}</button>`).join('');
  document.getElementById('week-goals').innerHTML = buttons('goals', PLAN_GOALS.map((g) => [g.id, g.name]));
  document.getElementById('week-days').innerHTML = buttons('days', WEEK_DAYS.map((n) => [n, n]));
  document.getElementById('week-places').innerHTML = buttons('place', [['gym', 'Gym'], ['bw', 'Bodyweight']]);
  renderWeekMix();
}
function renderWeekMix() {
  const { goals, place } = weekPick;
  const mix = document.getElementById('week-mix');
  mix.hidden = goals.length < 2;
  mix.textContent = goals.length < 2 ? '' : aboutMix(...goals, place);
  document.getElementById('week-save').disabled = !goals.length;
}
function openWeekDialog() {
  const has = Boolean(state.week?.goal);
  weekPick = { goals: has ? weekGoals() : [], days: weekDays(state.weeklyGoal), place: state.equip };
  document.getElementById('week-title').textContent = has ? 'Change my week' : 'Plan my week';
  document.getElementById('week-save').textContent = has ? 'Update my week' : 'Make my week';
  document.getElementById('week-stop').hidden = !has;
  document.getElementById('week-note').textContent = has ? 'A new goal or number of days starts at Workout 1. Past workouts stay saved.' : 'You can change this any time.';
  renderWeekPicks();
  weekDlg.showModal();
}
weekDlg.addEventListener('click', (e) => {
  const b = e.target.closest('.week-pick');
  if (!b) return;
  const key = b.dataset.weekPick;
  // Up to two goals. A third takes the place of the one picked first.
  if (key === 'goals') weekPick.goals = weekPick.goals.includes(b.value) ? weekPick.goals.filter((g) => g !== b.value) : [...weekPick.goals, b.value].slice(-2);
  else weekPick[key] = key === 'days' ? Number(b.value) : b.value;
  weekDlg.querySelectorAll(`[data-week-pick=${key}]`).forEach((x) => x.setAttribute('aria-pressed', String(key === 'goals' ? weekPick.goals.includes(x.value) : x === b)));
  renderWeekMix();
});
// Each change to the week can be taken back for a few seconds
function setWeek(week, settings, message) {
  const before = { week: state.week, settings: { weeklyGoal: state.weeklyGoal, equip: state.equip } };
  const owner = accountId;
  const apply = (next, values) => {
    state.week = next;
    saveWeek(next, 'edit');
    state.recIndex = 0;
    const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => state[k] !== v));
    if (Object.keys(changed).length) persistSettings(changed);
    renderToday();
    renderPlans();
  };
  apply(week, settings);
  showToast(message, () => { if (owner === accountId) apply(before.week, before.settings); });
}
document.getElementById('week-save').addEventListener('click', () => {
  const { days, place } = weekPick;
  const [goal, also] = sortGoals(weekPick.goals);
  if (!goal) return;
  const had = state.week?.goal ? state.week : null;
  const sameWeek = had && weekGoals().join() === sortGoals(weekPick.goals).join() && weekDays(state.weeklyGoal) === days;
  weekDlg.close();
  if (sameWeek && state.equip === place) return;
  setWeek(sameWeek ? had : { id: Date.now(), goal, ...(also && { also }), done: [] }, { weeklyGoal: days, equip: place }, had ? 'Your week is updated' : 'Your week is ready');
});
document.getElementById('week-later').addEventListener('click', () => setWeek({ hidden: true }, {}, 'You can find it in Plans'));
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-plan-week]')) return;
  if (state.week?.own) openOwnWeek(state.week.own.length);
  else openWeekDialog();
});

// Build my own week: a plan for each workout. A week that is already set up is the starting point.
const ownDlg = document.getElementById('own-week-dialog');
const chooseDlg = document.getElementById('choose-dialog');
let ownDraft = [];
let ownCount = 4;
let choosing = 0;
let choosePlace = 'gym';
function openOwnWeek(count) {
  ownCount = count;
  // Someone's own plans are looked up again, and anything else keeps its copy
  ownDraft = state.week?.own ? state.week.own.map((d) => ({ ...d }))
    : myWeek().map((w) => ({ ...copyOfPlan(w), plan: '', fit: true }));
  document.getElementById('own-week-title').textContent = state.week?.own ? 'Change my week' : 'Build my own week';
  document.getElementById('own-more').hidden = !state.week?.own;
  renderOwnWeek();
  ownDlg.showModal();
  ownDlg.querySelector('.dialog-body').scrollTop = 0;
}
function renderOwnWeek() {
  document.getElementById('own-days').innerHTML = WEEK_DAYS.map((n) => `<button type="button" data-own-days value="${n}" aria-pressed="${n === ownCount}" class="week-pick">${n}</button>`).join('');
  document.getElementById('own-list').innerHTML = Array.from({ length: ownCount }, (_, i) => {
    const d = ownDraft[i];
    const from = d && (d.plan && !BUILT_IN_ROUTINES.some((r) => r.id === d.plan) ? 'Your plan' : 'Kinetik plan');
    return `<li><button type="button" data-own-day="${i}" aria-haspopup="dialog">
        <span class="week-num" aria-hidden="true">${i + 1}</span>
        <span class="grow"><strong>${d ? esc(d.name) : 'Choose a workout'}</strong><span class="muted">${d ? `${from} · ${countOf(d)}` : 'Pick one or make your own'}</span></span>
        ${d ? '<span class="week-swap">Swap</span>' : '<span class="week-swap">+ Add</span>'}
      </button></li>`;
  }).join('');
}
document.getElementById('own-days').addEventListener('click', (e) => {
  const b = e.target.closest('[data-own-days]');
  if (!b) return;
  ownCount = Number(b.value);
  renderOwnWeek();
  document.querySelector(`#own-days [value="${ownCount}"]`).focus({ preventScroll: true });
});
document.getElementById('own-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-own-day]');
  if (!b) return;
  choosing = Number(b.dataset.ownDay);
  choosePlace = state.equip;
  document.getElementById('choose-title').textContent = `Workout ${choosing + 1}`;
  renderChoices();
  chooseDlg.showModal();
  chooseDlg.querySelector('.dialog-body').scrollTop = 0;
});
function renderChoices() {
  document.querySelectorAll('[data-choose-place]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.choosePlace === choosePlace)));
  const groups = [{ name: 'My plans', plans: state.customRoutines.filter((r) => planLifts(r).length) },
    ...PLAN_GOALS.map((g) => ({ name: g.name, plans: BUILT_IN_ROUTINES.filter((r) => r.goal === g.id && (r.equip === 'bw') === (choosePlace === 'bw')) }))];
  document.getElementById('choose-list').innerHTML = groups.filter((g) => g.plans.length).map((g) => `<section>
      <h2 class="week-question">${g.name}</h2>
      <ul class="week-list">${g.plans.map((r) => `<li><button type="button" data-choose="${esc(r.id)}">
        <span class="grow"><strong>${esc(r.name)}</strong><span class="muted">${r.equip === 'db' ? 'Dumbbells · ' : ''}${countOf(r)} · ${esc(planMuscles(r))}</span></span>
        ${ownDraft[choosing]?.plan === r.id ? '<span class="badge">Chosen</span>' : ''}
      </button></li>`).join('')}</ul>
    </section>`).join('');
}
function choosePlan(plan) {
  ownDraft[choosing] = plan;
  chooseDlg.close();
  renderOwnWeek();
  document.querySelector(`[data-own-day="${choosing}"]`)?.focus();
}
chooseDlg.addEventListener('click', (e) => {
  const place = e.target.closest('[data-choose-place]');
  if (place) { choosePlace = place.dataset.choosePlace; renderChoices(); return; }
  const b = e.target.closest('[data-choose]');
  const plan = b && getAllRoutines().find((r) => r.id === b.dataset.choose);
  if (plan) choosePlan(copyOfPlan(plan));
});
document.getElementById('choose-new').addEventListener('click', () => openPlanBuilder(null, choosePlan));
document.getElementById('own-save').addEventListener('click', () => {
  const missing = Array.from({ length: ownCount }, (_, i) => i).find((i) => !ownDraft[i]);
  if (missing !== undefined) {
    showToast(`Choose workout ${missing + 1} first`);
    document.querySelector(`[data-own-day="${missing}"]`).focus();
    return;
  }
  const own = cleanOwnWeek(ownDraft.slice(0, ownCount));
  if (!own) { showToast('Could not save this week. Try again'); return; }
  ownDlg.close();
  const had = state.week?.id ? state.week : null;
  if (had?.own && JSON.stringify(had.own) === JSON.stringify(own)) return;
  // Swapping a workout keeps the place in the week. Another number of workouts starts over.
  const same = had && myWeek().length === own.length;
  setWeek({ id: same ? had.id : Date.now(), own, done: same ? had.done : [] }, { weeklyGoal: ownCount }, had ? 'Your week is updated' : 'Your week is ready');
});
document.getElementById('own-auto').addEventListener('click', () => { ownDlg.close(); openWeekDialog(); });
const stopWeek = () => {
  weekDlg.close();
  ownDlg.close();
  setWeek({ hidden: true }, {}, 'My week is off');
};
document.getElementById('own-stop').addEventListener('click', stopWeek);
document.getElementById('week-stop').addEventListener('click', stopWeek);
document.getElementById('week-own').addEventListener('click', () => { weekDlg.close(); openOwnWeek(weekPick.days); });

// ============== TODAY ==============
const nextLabel = (rec, week) => [
  week.length ? `Workout ${rec.week + 1} of ${week.length}` : 'Up next',
  state.feel === 'push' ? 'a little heavier today' : state.feel === 'easy' ? 'lighter today' : ''
].filter(Boolean).join(' · ');
// The sets, reps and weight a lift starts with today
function todaysSets(item, rec) {
  const { w, r } = getTarget(item.id, item.reps, rec.fit);
  const planned = Math.max(1, Math.round(clampNum(item.sets, 1, 20, 3)));
  return { w, r, sets: state.feel === 'easy' ? Math.max(1, planned - 1) : planned };
}
// Workouts since Monday, counted the same way on Today and on Progress
const thisWeek = () => {
  const [monday, today] = [mondayOf(dayKey()), dayKey()];
  return state.workouts.filter((h) => dayKey(h.date) >= monday && dayKey(h.date) <= today).length;
};

function renderToday() {
  renderSettings();
  renderAfter();
  document.getElementById('weekly-goal-select').value = String(state.weeklyGoal);

  const week = myWeek();
  const rec = upNext();
  if (!rec) return;
  document.getElementById('today-rec-title').textContent = rec.name;
  document.getElementById('today-mode-label').textContent = nextLabel(rec, week);
  const steps = document.getElementById('week-steps');
  steps.hidden = !week.length;
  steps.innerHTML = week.map((w) => `<i${state.week.done.includes(w.week) ? ' class="on"' : ''}></i>`).join('');
  document.getElementById('week-invite').hidden = Boolean(state.week || state.activeSession);
  document.getElementById('swap-plan-btn').textContent = week.length ? 'My week' : 'Next plan';
  document.getElementById('start-rec-btn').textContent = state.activeSession ? 'Resume workout' : 'Start workout';
  document.getElementById('own-workout-btn').hidden = Boolean(state.activeSession);

  const n = (rec.items || []).length;
  document.getElementById('today-rec-meta').textContent = `${n} ${n === 1 ? 'exercise' : 'exercises'} · ${EQUIP_LABELS[rec.equip] || 'Gym'}`;
  document.getElementById('today-rec-list').innerHTML = (rec.items || []).map((item) => {
    const { sets, ...t } = todaysSets(item, rec);
    const label = t.w > 0 ? `${fmtWeight(t.w)} ${state.unit} × ${t.r}` : `${t.r} reps`;
    return `<div><span>${esc(EX_MAP[item.id]?.name || item.id)}</span><strong class="tabular muted">${sets} × ${label}</strong></div>`;
  }).join('');

  document.querySelectorAll('[data-equip]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.equip === state.equip));
  });

  // Feel buttons
  const feelNotes = {
    easy: 'Lighter weights and one less set today.',
    normal: 'Match your last workout.',
    push: state.unit === 'kg' ? 'Add 1 to 2.5 kg or 1 rep.' : 'Add 2.5 to 5 lb or 1 rep.'
  };
  const checkedIn = loadCheckIns()[dayKey()];
  document.getElementById('feel-note').textContent = checkedIn ? feelNotes[state.feel] : 'Tap one to check in for today.';
  document.querySelectorAll('[data-feel]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.feel === checkedIn));
  });
  updateCheckInUI();

  // Weekly strip
  document.getElementById('week-count-text').textContent = `${thisWeek()} of ${state.weeklyGoal}`;

  // Fuel snapshot
  const meals = state.nutritionLogs.filter((m) => m.day === dayKey());
  const cal = meals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
  document.getElementById('today-cal-text').textContent = cal.toLocaleString();
  document.getElementById('today-goal-text').textContent = `of ${state.calorieTarget.toLocaleString()} calories`;

  document.getElementById('live-dot').hidden = !state.activeSession;
  // Settings can change while another page is open
  renderStart();
  if (!document.getElementById('panel-progress').hidden) renderProgress();
}

document.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => {
  state.recIndex = 0;
  persistSettings({ equip: b.dataset.equip });
  renderToday();
  renderPlans();
  if (pickerDlg.open) {
    renderPickerList();
    document.getElementById('picker-list').scrollTop = 0;
  }
}));
function updateCheckInUI(checkIns = loadCheckIns()) {
  const streak = getStreak(checkIns);
  // Before the unlock, only hint at a secret
  const chip = document.getElementById('strong-streak-text');
  if (streak.alive) chip.textContent = '';
  else chip.textContent = streak.count ? `Strong streak: ${streak.count}/${UNLOCK_DAYS}` : `${UNLOCK_DAYS} Strong days unlock a secret`;

  document.getElementById('streak-card').hidden = !streak.alive;
  document.querySelector('.brand-mark').classList.toggle('gold', streak.alive);
  document.getElementById('panel-today').classList.toggle('streak-alive', streak.alive);
  document.getElementById('tab-plusultra').hidden = !streak.open;
  document.getElementById('enter-ultra-btn').hidden = !streak.open;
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

// One tap checks in. Ending a Strong streak takes a second tap.
const FEEL_NAMES = { easy: 'Tired', normal: 'Good', push: 'Strong' };
let endingFeel = '';
function saveCheckIn(feel) {
  const checkIns = loadCheckIns();
  if (feel) checkIns[dayKey()] = feel;
  else delete checkIns[dayKey()];
  saveCheckIns(checkIns);
  state.feel = normalizeFeel(feel);
  return checkIns;
}
document.querySelectorAll('[data-feel]').forEach((b) => b.addEventListener('click', () => {
  const { feel } = b.dataset;
  startNewDay();
  const earlier = loadCheckIns()[dayKey()];
  if (feel === earlier) return;
  const before = getStreak();
  const feedbackEl = document.getElementById('feel-feedback');
  if (feel !== 'push' && before.count > 0 && endingFeel !== feel) {
    endingFeel = feel;
    feedbackEl.textContent = `This ends your Strong streak of ${before.count}. Tap ${FEEL_NAMES[feel]} again if you're sure.`;
    return;
  }
  endingFeel = '';
  const checkIns = saveCheckIn(feel);

  const streak = getStreak(checkIns);
  if (feel !== 'push') {
    feedbackEl.textContent = before.count > 0 ? `Strong streak ended at ${before.count}. ${FEEL_FEEDBACK[feel]}` : FEEL_FEEDBACK[feel];
  } else if (streak.alive) {
    feedbackEl.textContent = 'Go beyond! Plus Ultra is open today.';
  } else {
    feedbackEl.textContent = `Locked in! Push for extra weight or reps today. Strong streak ${streak.count}/${UNLOCK_DAYS}, and rest days won't break it.`;
  }

  renderToday();
  if (!before.alive && streak.alive) {
    document.getElementById('unlock-dialog').showModal();
    powerUp(document.getElementById('unlock-blaze'), streak.count, UNLOCK_VIEW, true);
    return;
  }
  const day = dayKey();
  const owner = accountId;
  showToast(`Checked in: ${FEEL_NAMES[feel]}`, () => {
    if (day !== dayKey() || owner !== accountId) return;
    saveCheckIn(earlier);
    feedbackEl.textContent = '';
    renderAll();
  });
}));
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
  // Another number of days is another week, so it starts at the first workout
  if (state.week?.goal) {
    state.week = { ...state.week, id: Date.now(), done: [] };
    saveWeek(state.week, 'edit');
  }
  renderToday();
  renderPlans();
});
document.getElementById('swap-plan-btn').addEventListener('click', () => {
  if (state.week?.id) {
    switchTab('plans');
    window.scrollTo(0, 0);
    return;
  }
  state.recIndex++;
  renderToday();
});
document.getElementById('start-rec-btn').addEventListener('click', () => {
  if (state.activeSession) switchTab('workout');
  else startSession(upNext());
});

const cardioDlg = document.getElementById('cardio-dialog');
const cardioMinutes = document.getElementById('cardio-minutes');
let cardioName = 'Run';
function renderCardio() {
  document.querySelectorAll('[data-cardio]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cardio === cardioName)));
  document.querySelectorAll('[data-minutes]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.minutes === cardioMinutes.value)));
  document.getElementById('cardio-save').textContent = `Log ${cardioName.toLowerCase()}`;
}
document.getElementById('open-cardio').addEventListener('click', () => {
  renderCardio();
  cardioDlg.showModal();
});
document.querySelectorAll('[data-cardio]').forEach((b) => b.addEventListener('click', () => {
  cardioName = b.dataset.cardio;
  renderCardio();
}));
// Tapping the chosen time again clears it
document.querySelectorAll('[data-minutes]').forEach((b) => b.addEventListener('click', () => {
  cardioMinutes.value = cardioMinutes.value === b.dataset.minutes ? '' : b.dataset.minutes;
  renderCardio();
}));
cardioMinutes.addEventListener('input', renderCardio);
document.getElementById('cardio-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = cardioName;
  const durationSec = Math.round(Number(cardioMinutes.value) || 0) * 60;
  const date = new Date().toISOString();
  cardioDlg.close();
  const save = document.getElementById('cardio-save');
  save.disabled = true;
  try {
    const user = await requireAuthUser();
    // Kept until here, so closing the sign-in window does not lose the time
    cardioMinutes.value = '';
    await addEntry('workouts', { ownerId: user.uid, name, date, durationSec, type: 'cardio', exercises: [] },
      `Logged ${name}${durationSec ? `, ${fmtMinutes(durationSec)}` : ''}`, true);
  } catch (err) {
    reportWriteError(err, OperationType.CREATE, 'workouts');
  } finally {
    save.disabled = false;
  }
});

// ============== WORKOUT (REP-FIRST, ZERO TIMERS) ==============
function startSession(routine) {
  if (!routine) return;
  const inWeek = Number.isInteger(routine.week) && Boolean(state.week?.id);
  state.activeSession = {
    ...(inWeek && { week: { id: state.week.id, day: routine.week } }),
    name: String(routine.name || 'Workout').trim().slice(0, 80),
    exercises: (routine.items || []).map((item) => {
      const t = todaysSets(item, routine);
      return {
        id: item.id,
        sets: Array.from({ length: t.sets }, () => ({ w: t.w, r: t.r, plan: t.r, done: false }))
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

// A finished exercise folds away. Opening one keeps it open until a set changes.
const keptOpen = new WeakSet();
const isFinished = (entry) => entry.sets.length > 0 && entry.sets.every((s) => s.done);
function foldedExercise(entry, exIdx) {
  const best = entry.sets.reduce((a, b) => (epley(b.w, b.r) > epley(a.w, a.r) || (!a.w && !b.w && b.r > a.r) ? b : a));
  const count = entry.sets.length === 1 ? '1 set' : `${entry.sets.length} sets`;
  return `<button type="button" data-open-ex="${exIdx}" class="ex-fold">
    <span><strong>✓ ${esc(EX_MAP[entry.id]?.name || entry.id)}</strong><span class="tabular">${count} · best ${fmtSets([best])}</span></span>
    <span class="ex-fold-open">Open</span>
  </button>`;
}

// Bell or Ace doing a lift, cropped so there is no empty space around them
function drawFit(el, id, pos) {
  el.innerHTML = guideSvg(id, pos, '');
  const svg = el.querySelector('svg');
  if (el.classList.contains('fit-small')) svg.querySelector('.g-floor')?.remove();
  const box = svg.getBBox();
  if (box.width) svg.setAttribute('viewBox', `${box.x - 8} ${box.y - 10} ${box.width + 16} ${box.height + 18}`);
}

// The Workout page before a workout starts: the next one, your own, or one from before
const LIFTS_SHOWN = 8;
function renderStart() {
  const rec = upNext();
  if (state.activeSession || !rec || document.getElementById('panel-workout').hidden) return;
  const lifts = planLifts(rec);
  const nameOf = (id) => EX_MAP[id]?.name || String(id);
  const guides = lifts.map((it) => guideFor({ id: it.id, name: nameOf(it.id) }));
  const shown = guides.find(Boolean);
  const art = document.getElementById('next-art');
  art.hidden = !shown;
  if (shown) drawFit(art, shown, Math.min(guideEnd(shown), 0.4));
  document.getElementById('next-label').textContent = nextLabel(rec, myWeek());
  document.getElementById('next-title').textContent = rec.name;
  const muscles = planMuscles(rec);
  document.getElementById('next-about').textContent = muscles === countOf(rec) ? muscles : `${countOf(rec)} · ${muscles}`;
  document.getElementById('next-lifts').innerHTML = lifts.slice(0, LIFTS_SHOWN).map((it, i) => {
    const t = todaysSets(it, rec);
    const unit = repUnit(nameOf(it.id));
    const what = `${t.sets} ${t.sets === 1 ? 'set' : 'sets'} × ${t.r}${unit !== 'reps' || !t.w ? ` ${unit}` : ''}${t.w ? ` · ${fmtWeight(t.w)} ${state.unit}` : ''}`;
    return `<div><span class="grow"><strong>${esc(nameOf(it.id))}</strong><span class="muted tabular">${what}</span></span>${guides[i] ? guideButton(guides[i]) : ''}</div>`;
  }).join('');
  const more = document.getElementById('next-more');
  more.hidden = lifts.length <= LIFTS_SHOWN;
  more.textContent = `See all ${countOf(rec)}`;

  const again = againList(rec.name);
  document.getElementById('again-card').hidden = !again.length;
  document.getElementById('again-list').innerHTML = again.map((h) => `
    <button type="button" data-again="${esc(h.docId)}"><span class="grow"><strong>${esc(h.name)}</strong><span class="muted one-line">${dayWord(h.date)} · ${esc(repeatable(h).map((x) => nameOf(x.id)).join(', '))}</span></span><span class="row-action">Repeat</span></button>`).join('');
}
// The last two different workouts, leaving out the one already offered above
function againList(name) {
  const seen = new Set();
  return state.workouts.filter((h) => {
    const same = repeatable(h).map((x) => x.id).join('|');
    if (!same || h.name === name || seen.has(same)) return false;
    seen.add(same);
    return true;
  }).slice(0, 2);
}

function renderWorkout() {
  const emptyEl = document.getElementById('workout-empty');
  const activeEl = document.getElementById('workout-active');
  document.getElementById('live-dot').hidden = !state.activeSession;

  if (!state.activeSession) {
    emptyEl.hidden = false;
    activeEl.hidden = true;
    renderStart();
    return;
  }
  emptyEl.hidden = true;
  activeEl.hidden = false;
  document.getElementById('next-lifts').innerHTML = '';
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
    const allDone = isFinished(exEntry);
    if (allDone && !keptOpen.has(exEntry)) {
      wrap.insertAdjacentHTML('beforeend', foldedExercise(exEntry, exIdx));
      return;
    }
    const ex = EX_MAP[exEntry.id] || { id: exEntry.id, name: exEntry.id, barbell: false };
    const last = ex.id === BONUS_REPS.id ? null : getLastPerformance(ex.id);
    const guide = guideFor(ex);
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
      ${last || guide ? `<div class="ex-sub">
        ${last ? `<p class="last-time tabular">Last time: ${fmtSets(last)}</p>` : ''}
        ${guide ? guideButton(guide) : ''}
      </div>` : ''}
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
        ${allDone ? `<button type="button" data-fold-ex="${exIdx}" class="btn btn-ghost btn-xs">Close</button>` : ''}
      </div>
    `;
    wrap.appendChild(card);
  });
}

document.getElementById('empty-start-btn').addEventListener('click', () => startSession(upNext()));
document.getElementById('empty-plans-btn').addEventListener('click', () => switchTab('plans'));
document.getElementById('next-more').addEventListener('click', () => openPlan(upNext()));
document.getElementById('again-list').addEventListener('click', (e) => {
  const id = e.target.closest('[data-again]')?.dataset.again;
  const workout = id && state.workouts.find((h) => h.docId === id);
  if (workout) repeatWorkout(workout);
});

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

function afterRemoving(msg, putBack) {
  const session = state.activeSession;
  removals++;
  saveActiveSession();
  renderWorkout();
  showToast(msg, () => {
    if (state.activeSession !== session) return;
    putBack();
    saveActiveSession();
    renderWorkout();
  });
}
document.getElementById('active-exercises-container').addEventListener('click', (e) => {
  if (!state.activeSession) return;
  const openBtn = e.target.closest('[data-open-ex], [data-fold-ex]');
  if (openBtn) {
    const idx = openBtn.dataset.openEx ?? openBtn.dataset.foldEx;
    const entry = state.activeSession.exercises[Number(idx)];
    if (!entry) return;
    const opening = 'openEx' in openBtn.dataset;
    if (opening) keptOpen.add(entry);
    else keptOpen.delete(entry);
    renderWorkout();
    document.querySelector(opening ? `[data-fold-ex="${idx}"]` : `[data-open-ex="${idx}"]`)?.focus({ preventScroll: true });
    return;
  }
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
    keptOpen.delete(ex);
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
    if (!sets || sets.length < 2) return;
    const set = sets.pop();
    afterRemoving('Set removed', () => sets.push(set));
    return;
  }
  const rmEx = e.target.closest('[data-rm-ex]');
  if (rmEx) {
    const { exercises } = state.activeSession;
    const at = Number(rmEx.dataset.rmEx);
    const [entry] = exercises.splice(at, 1);
    if (entry) afterRemoving(`${EX_MAP[entry.id]?.name || entry.id} removed`, () => exercises.splice(at, 0, entry));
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
    removeDoc(doc(db, 'workouts', docId)).catch((err) => reportWriteError(err, OperationType.DELETE, `workouts/${docId}`));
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

    const save = saveDoc(doc(db, 'workouts', session.docId), {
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
        finishWeekDay(session);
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
    finishWeekDay(session);

    document.getElementById('summary-session-name').textContent = name;
    document.getElementById('summary-stats').innerHTML = `
      <div class="card kpi"><span class="muted">Sets</span><strong class="tabular">${totalSets}</strong></div>
      <div class="card kpi"><span class="muted">Volume</span><strong class="tabular">${Math.round(fmtWeight(totalVol)).toLocaleString()} ${state.unit}</strong></div>
    `;
    document.getElementById('summary-prs').innerHTML = newPrs.length
      ? newPrs.map((p) => `<div class="badge" style="width:100%;justify-content:space-between;padding:8px 12px"><span>New best · ${esc(p.name)}</span><strong>${p.val}</strong></div>`).join('')
      : '';
    afterSummary = { type: 'strength', name, date: session.finishedAt, exercises: completedEx };
    renderAfter();
    const dlg = document.getElementById('summary-dialog');
    dlg.showModal();
    dlg.addEventListener('close', () => {
      const stretch = dlg.returnValue === 'stretch';
      const workout = afterSummary;
      dlg.returnValue = '';
      afterSummary = null;
      if (stretch) stretchAfter(workout);
      else switchTab('today');
    }, { once: true });
  } catch (err) {
    finishFailed(err);
  } finally {
    finishBtns.forEach((b) => { b.disabled = false; });
  }
}
finishBtns.forEach((b) => b.addEventListener('click', finishSession));

// After a workout: one food and three stretches. It shows on the summary, then waits on Today until the day ends.
let afterSummary = null;
const afterToday = () => state.workouts
  .filter((w) => dayKey(w.date) === dayKey() && musclesIn(w).length)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
function afterRows(workout, characters) {
  const today = dayKey();
  const meals = state.nutritionLogs.filter((m) => m.day === today);
  const eaten = (key) => meals.reduce((sum, m) => sum + clampNum(m[key], 0, 15000, 0), 0);
  const long = isLong(workout);
  const left = state.proteinTarget - eaten('protein');
  const { food, added } = afterFood({
    logs: state.nutritionLogs, today, since: String(workout.date), skips: loadSkips(), long,
    avoid: loadSupplements().list.map((s) => s.name), calLeft: state.calorieTarget - eaten('calories')
  });
  const { name, serving } = foodParts(String(food.label));
  const hit = left <= 0 && !long && !added;
  const carbs = Math.round(food.carbs), protein = Math.round(food.protein);
  const foodText = added ? 'Added to your food today.'
    : hit ? 'You hit your protein goal today.'
    : `${serving ? `${serving}. ` : ''}${long ? `Has ${carbs}g carbs to refill your energy, and ${protein}g protein.` : `Has ${protein}g protein. You have ${left}g left today.`}`;

  const muscles = musclesIn(workout);
  const parts = [...new Set(muscles.map(partOf))];
  const word = parts.length === 1 ? PARTS.find((p) => p.id === parts[0]).word : '';
  const stretched = loadStretched();
  const loose = pickStretches(muscles).every((id) => stretched.includes(id));
  const check = '<span class="check-btn after-done" role="img" aria-label="Done">✓</span>';
  const row = (art, title, text, action) => `<div class="after-row">${characters ? `<span class="after-art">${art}</span>` : ''}<span class="grow"><strong>${title}</strong><span class="muted">${text}</span></span>${action}</div>`;
  return {
    title: workout.type === 'cardio' ? `Good after your ${{ Bike: 'ride' }[workout.name] || workout.name.toLowerCase()}` : word ? `Good after ${word} day` : 'Good after this workout',
    done: Number(added || hit) + Number(loose),
    food,
    html: row(sproutSvg(), hit ? 'Protein' : esc(name), esc(foodText), added || hit ? check : `<button type="button" data-after-food aria-label="Add ${esc(name)}" class="btn btn-ghost">Add</button>`)
      + row(`<span class="otis-art">${otisSvg(loose ? 3 : 0, 3)}</span>`, `3 easy ${word ? `${word} ` : ''}stretches`, loose ? 'All stretched out.' : '5 slow breaths each, with Otis.', loose ? check : '<button type="button" data-after-stretch class="btn btn-ghost">Start</button>')
  };
}
function renderAfter() {
  if (afterSummary) {
    const { title, html } = afterRows(afterSummary, true);
    document.getElementById('summary-after').innerHTML = `<h2>${title}</h2>${html}`;
  }
  const workout = afterToday();
  document.getElementById('after-card').hidden = !workout;
  if (!workout) return;
  const { title, done, html } = afterRows(workout, false);
  document.getElementById('after-title').textContent = title;
  document.getElementById('after-count').textContent = `${done} of 2 done`;
  document.getElementById('after-rows').innerHTML = html;
}
function stretchAfter(workout) {
  recoveryPart = null;
  switchTab('recovery');
  openStretches(pickStretches(musclesIn(workout)));
}
let afterSaving = false;
async function addAfterFood(workout) {
  if (afterSaving || !workout) return;
  afterSaving = true;
  await saveMeal(afterRows(workout, false).food, true);
  afterSaving = false;
}
document.getElementById('summary-after').addEventListener('click', (e) => {
  if (e.target.closest('[data-after-food]')) addAfterFood(afterSummary);
  else if (e.target.closest('[data-after-stretch]')) document.getElementById('summary-dialog').close('stretch');
});
document.getElementById('after-rows').addEventListener('click', (e) => {
  if (e.target.closest('[data-after-food]')) addAfterFood(afterToday());
  else if (e.target.closest('[data-after-stretch]')) stretchAfter(afterToday());
});

// Exercise Picker. Also starts a workout without a plan: the first pick begins it.
const pickerDlg = document.getElementById('exercise-picker-dialog');
const pickerSearch = document.getElementById('picker-search');
let pickerMuscle = 'All';

// Built-in exercises plus any the user typed in themselves, which use their name as the id
function getAllExercises() {
  const done = [...new Set(state.workouts.flatMap((h) => (h.type === 'strength' ? h.exercises || [] : []).map((e) => e.id)))].filter((id) => id !== BONUS_REPS.id);
  const known = done.map((id) => EX_MAP[id] || { id, name: id, muscle: 'Your exercise' });
  // Someone's own exercise with a built-in name keeps its history, so it is listed once
  const names = known.map((ex) => ex.name.toLowerCase());
  return [...known, ...EXERCISES.filter((ex) => !names.includes(ex.name.toLowerCase()))];
}

function renderPickerList() {
  const typed = pickerSearch.value.trim().replace(/\s+/g, ' ');
  // Leaves room for the results above the phone's keyboard
  document.getElementById('picker-filters').hidden = Boolean(typed);
  document.getElementById('picker-equip').hidden = Boolean(typed);
  document.getElementById('picker-list').innerHTML = exerciseChoices(typed, pickerMuscle);
}

// Typing what you hold finds the exercise, even when its name leaves that out
const GEAR_WORDS = { db: 'dumbbells dbs', gym: 'gym ', bw: 'bodyweight' };

// Matching exercises, then the typed text itself when nothing has that name.
// Typing searches everything. Browsing with Bodyweight chosen hides what needs equipment.
function exerciseChoices(typed, muscle = 'All') {
  const words = searchWords(typed);
  const all = getAllExercises();
  const list = all
    .filter((ex) => muscle === 'All' || ex.muscle === muscle || (muscle === 'Legs' && partOf(ex.muscle) === 'legs'))
    .filter((ex) => typed || state.equip !== 'bw' || !ex.equip || ex.equip === 'bw')
    .map((ex) => [searchRank(words, `${ex.name} ${ex.also || ''} ${ex.muscle} ${GEAR_WORDS[ex.equip] || ''}${ex.barbell ? 'barbell' : ''}`), ex])
    .filter(([rank]) => rank >= 0)
    .sort((a, b) => a[0] - b[0])
    .map(([, ex]) => ex);
  const own = typed.length > 1 && !all.some((ex) => ex.name.toLowerCase() === typed.toLowerCase())
    ? typed[0].toUpperCase() + typed.slice(1) : '';
  return list.map((ex) => `
    <button type="button" data-pick-ex="${esc(ex.id)}">
      <span><strong>${esc(ex.name)}</strong><span class="muted">${esc(ex.muscle)}${ex.needs ? ` · needs ${ex.needs}` : ''}</span></span>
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

const PICKER_MUSCLES = ['All', ...MUSCLES.flatMap((m) => (m === 'Quads' ? ['Legs', m] : [m]))];
function openExercisePicker(muscle = 'All') {
  document.getElementById('picker-title').textContent = state.activeSession ? 'Add exercise' : 'What are you doing first?';
  pickerSearch.value = '';
  pickerMuscle = muscle;
  document.getElementById('picker-filters').innerHTML = PICKER_MUSCLES.map((m) => `<button type="button" data-pf="${esc(m)}" aria-pressed="${m === pickerMuscle}" class="filter-chip">${esc(m)}</button>`).join('');
  renderPickerList();
  pickerDlg.showModal();
  document.getElementById('picker-list').scrollTop = 0;
  // A body part shows its list right away, without the keyboard on top of it
  if (muscle !== 'All') document.querySelector('#picker-filters [aria-pressed="true"]').focus();
}
document.getElementById('open-exercise-picker').addEventListener('click', () => openExercisePicker());
document.querySelectorAll('[data-own-workout]').forEach((b) => b.addEventListener('click', () => openExercisePicker()));
document.querySelectorAll('[data-start-muscle]').forEach((b) => b.addEventListener('click', () => openExercisePicker(b.dataset.startMuscle)));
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
const planLifts = (r) => (Array.isArray(r.items) ? r.items : []);
const planCard = (r) => `
  <div class="card plan-card">
    <div class="stack-sm">
      <div class="row-between">
        <h4 class="grow"><button type="button" data-open-plan="${esc(r.id)}" aria-haspopup="dialog" class="plan-open">${esc(r.name)}</button></h4>
        <span class="badge">${EQUIP_LABELS[r.equip] || 'Gym'}</span>
        <span class="chevron" aria-hidden="true">›</span>
      </div>
      <ul class="plan-list">
        ${planLifts(r).slice(0, 5).map((it) => `<li><span>${esc(EX_MAP[it.id]?.name || it.id)}</span><span class="tabular">${Number(it.sets) || 0}×${Number(it.reps) || 0}</span></li>`).join('')}
        ${planLifts(r).length > 5 ? `<li>+${planLifts(r).length - 5} more</li>` : ''}
      </ul>
    </div>
    <div class="row-between" style="border-top:1px solid var(--border);padding-top:10px">
      ${r.isCustom ? `<button type="button" data-edit-routine="${esc(r.docId)}" aria-label="Edit ${esc(r.name)}" class="btn btn-ghost btn-xs">Edit</button>` : '<span></span>'}
      <button type="button" data-start-routine="${esc(r.id)}" class="btn btn-primary btn-sm">Start</button>
    </div>
  </div>`;

function renderPlans() {
  renderWeek();
  const chips = [{ id: 'all', name: 'All' }, ...PLAN_GOALS, { id: 'mine', name: 'My plans' }];
  document.getElementById('plans-filter-row').innerHTML = chips.map((c) => `
    <button type="button" data-plan-goal="${c.id}" aria-pressed="${c.id === 'all' ? !state.planGoals.length : state.planGoals.includes(c.id)}" class="filter-chip">${c.name}</button>
  `).join('');

  const all = getAllRoutines();
  const mine = { id: 'mine', name: 'My plans', about: 'Plans you made.', plans: all.filter((r) => r.isCustom) };
  const groups = [mine, ...PLAN_GOALS.map((g) => ({ ...g, plans: all.filter((r) => !r.isCustom && r.goal === g.id && fitsChoice(r)) }))]
    .filter((g) => (state.planGoals.length ? state.planGoals.includes(g.id) : g.plans.length));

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
  const id = b.dataset.planGoal;
  state.planGoals = id === 'all' ? [] : state.planGoals.includes(id) ? state.planGoals.filter((g) => g !== id) : [...state.planGoals, id];
  renderPlans();
  document.querySelector(`[data-plan-goal="${id}"]`).focus();
});
// Starting a plan never throws away the workout in progress without asking
const replaceDlg = document.getElementById('replace-dialog');
function beginWorkout(name, start) {
  if (state.activeSession?.exercises.length && !state.activeSession.docId) askToReplace(name, start);
  else start();
}
function askToReplace(name, start) {
  const done = allSets(state.activeSession).filter((s) => s.done).length;
  document.getElementById('replace-text').textContent = `${state.activeSession.name} has ${done === 1 ? '1 finished set' : `${done} finished sets`}. Starting ${name} erases it.`;
  replaceDlg.returnValue = '';
  replaceDlg.showModal();
  replaceDlg.addEventListener('close', () => {
    if (replaceDlg.returnValue === 'replace') start();
    if (replaceDlg.returnValue === 'keep') switchTab('workout');
  }, { once: true });
}

// A plan opens to show every lift, each with its "Show me"
const repUnit = (name) => /\((seconds|steps)\)$/.exec(name)?.[1] || 'reps';
const planDlg = document.getElementById('plan-dialog');
let openedPlan = null;
function planTarget(it, name) {
  const sets = Number(it.sets) || 0;
  return `${sets} ${sets === 1 ? 'set' : 'sets'} of ${Number(it.reps) || 0} ${repUnit(name)}`;
}
function openPlan(r) {
  openedPlan = r;
  const lifts = planLifts(r);
  document.getElementById('plan-title').textContent = r.name;
  document.getElementById('plan-about').textContent = `${EQUIP_LABELS[r.equip] || 'Gym'} · ${lifts.length} ${lifts.length === 1 ? 'exercise' : 'exercises'}`;
  const list = document.getElementById('plan-lifts');
  list.innerHTML = lifts.map((it) => {
    const name = EX_MAP[it.id]?.name || String(it.id);
    const guide = guideFor({ id: it.id, name });
    return `<div><span class="grow"><strong>${esc(name)}</strong><span class="muted tabular">${planTarget(it, name)}</span></span>${guide ? guideButton(guide) : ''}</div>`;
  }).join('');
  document.getElementById('plan-edit').hidden = !r.isCustom;
  planDlg.showModal();
  list.scrollTop = 0;
}
document.getElementById('plan-start').addEventListener('click', () => {
  const r = openedPlan;
  planDlg.close();
  beginWorkout(r.name, () => startSession(r));
});
document.getElementById('plan-edit').addEventListener('click', () => {
  planDlg.close();
  openPlanBuilder(state.customRoutines.find((r) => r.docId === openedPlan.docId));
});

document.getElementById('panel-plans').addEventListener('click', async (e) => {
  const oBtn = e.target.closest('[data-open-plan]');
  if (oBtn) {
    const r = [...myWeek(), ...getAllRoutines()].find((x) => x.id === oBtn.dataset.openPlan);
    if (r) openPlan(r);
    return;
  }
  const sBtn = e.target.closest('[data-start-routine]');
  if (sBtn) {
    const r = getAllRoutines().find((x) => x.id === sBtn.dataset.startRoutine);
    if (r) beginWorkout(r.name, () => startSession(r));
    return;
  }
  const eBtn = e.target.closest('[data-edit-routine]');
  if (eBtn) openPlanBuilder(state.customRoutines.find((r) => r.docId === eBtn.dataset.editRoutine));
});

// Plan builder: search to add, set the number of sets, drag to reorder
const routineDlg = document.getElementById('routine-dialog');
const planSearch = document.getElementById('plan-search');
const planList = document.getElementById('plan-items');
let planEdited = null;
let planItems = [];

function renderPlanItems() {
  planList.innerHTML = planItems.map((it, i) => {
    const name = esc(EX_MAP[it.id]?.name || it.id);
    return `<div data-plan-row="${i}">
      <button type="button" data-plan-drag aria-label="Move ${name}. Use the up and down arrow keys" class="drag-handle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg></button>
      <span class="grow"><strong>${name}</strong><span class="muted tabular">${it.reps} reps</span></span>
      <span class="set-stepper">
        <button type="button" data-plan-less="${i}" aria-label="${it.sets > 1 ? `One set less of ${name}` : `Remove ${name}`}" class="btn btn-ghost">${it.sets > 1 ? '−' : '✕'}</button>
        <span class="tabular">${it.sets} ${it.sets === 1 ? 'set' : 'sets'}</span>
        <button type="button" data-plan-more="${i}" aria-label="One more set of ${name}" class="btn btn-ghost"${it.sets >= 20 ? ' disabled' : ''}>+</button>
      </span>
    </div>`;
  }).join('');
  document.getElementById('plan-hint').textContent = planItems.length > 1 ? 'Drag the lines to change the order.' : planItems.length ? '' : 'Your exercises show up here.';
}

function renderPlanMatches() {
  const typed = planSearch.value.trim().replace(/\s+/g, ' ');
  const el = document.getElementById('plan-matches');
  el.hidden = !typed;
  el.innerHTML = typed ? exerciseChoices(typed) : '';
  el.scrollTop = 0;
}

// onSaved: gets a copy of the new plan
let planSaved = null;
function openPlanBuilder(plan = null, onSaved = null) {
  planSaved = onSaved;
  planEdited = plan;
  planItems = (plan?.items || []).map((it) => ({ id: it.id, sets: Math.round(clampNum(it.sets, 1, 20, 3)), reps: Math.round(clampNum(it.reps, 1, 500, 8)) }));
  document.getElementById('routine-dialog-title').textContent = plan ? 'Edit plan' : 'New plan';
  document.getElementById('routine-name-input').value = plan?.name || '';
  document.getElementById('delete-plan-btn').hidden = !plan;
  planSearch.value = '';
  renderPlanMatches();
  renderPlanItems();
  routineDlg.showModal();
}
document.getElementById('open-routine-builder').addEventListener('click', () => openPlanBuilder());

planSearch.addEventListener('input', renderPlanMatches);
planSearch.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  document.querySelector('#plan-matches [data-pick-ex]')?.click();
});
document.getElementById('plan-matches').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick-ex]');
  if (!b) return;
  if (planItems.length >= 40) { showToast('A plan holds up to 40 exercises'); return; }
  planItems.push({ id: b.dataset.pickEx, sets: 3, reps: 8 });
  planSearch.value = '';
  renderPlanMatches();
  renderPlanItems();
  planSearch.focus();
});
planList.addEventListener('click', (e) => {
  const b = e.target.closest('[data-plan-less], [data-plan-more]');
  if (!b) return;
  const more = 'planMore' in b.dataset;
  const i = Number(more ? b.dataset.planMore : b.dataset.planLess);
  if (more) planItems[i].sets = Math.min(20, planItems[i].sets + 1);
  else if (planItems[i].sets > 1) planItems[i].sets--;
  else planItems.splice(i, 1);
  renderPlanItems();
  planList.querySelector(`[data-plan-${more ? 'more' : 'less'}="${i}"]`)?.focus({ preventScroll: true });
});
planList.addEventListener('keydown', (e) => {
  const row = e.target.closest('[data-plan-drag]')?.closest('[data-plan-row]');
  const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!row || !step) return;
  e.preventDefault();
  const from = Number(row.dataset.planRow);
  const to = from + step;
  if (to < 0 || to >= planItems.length) return;
  planItems.splice(to, 0, ...planItems.splice(from, 1));
  renderPlanItems();
  planList.children[to].querySelector('[data-plan-drag]').focus();
});
planList.addEventListener('pointerdown', (e) => {
  const handle = e.target.closest('[data-plan-drag]');
  if (!handle) return;
  const row = handle.closest('[data-plan-row]');
  handle.setPointerCapture(e.pointerId);
  row.classList.add('dragging');
  const move = (ev) => {
    // Move the neighbor, not the held row, so the finger keeps its hold
    const prev = row.previousElementSibling;
    const next = row.nextElementSibling;
    const middle = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    if (prev && ev.clientY < middle(prev)) row.after(prev);
    else if (next && ev.clientY > middle(next)) row.before(next);
  };
  const drop = () => {
    handle.removeEventListener('pointermove', move);
    planItems = [...planList.children].map((el) => planItems[Number(el.dataset.planRow)]);
    renderPlanItems();
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('lostpointercapture', drop, { once: true });
});

// The most equipment any exercise needs decides where the plan fits
function planEquip() {
  const same = planEdited && planItems.every((it) => planEdited.items.some((x) => x.id === it.id));
  if (same) return planEdited.equip;
  const needs = planItems.map((it) => EX_MAP[it.id]?.equip).filter(Boolean);
  return ['gym', 'db', 'bw'].find((e) => needs.includes(e)) || state.equip;
}
document.getElementById('routine-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('routine-name-input').value.trim().slice(0, 80);
  if (!name) { showToast('Give your plan a name'); return; }
  if (!planItems.length) { showToast('Add an exercise first'); planSearch.focus(); return; }
  const btn = e.target.querySelector('[type="submit"]');
  if (btn.disabled) return;
  btn.disabled = true;
  const plan = planEdited;
  const onSaved = planSaved;
  const data = { name, equip: planEquip(), items: planItems.map((it) => ({ ...it })) };
  try {
    const user = await requireAuthUser();
    if (plan) {
      const save = saveDoc(doc(db, 'routines', plan.docId), { ownerId: user.uid, ...data }, { merge: true });
      if (await settlesInTime(save, LOG_WAIT_MS)) showToast(`Saved ${name}`);
      else {
        showToast('Saved on this phone. Will sync later');
        save.catch((err) => reportWriteError(err, OperationType.WRITE, 'routines'));
      }
    } else {
      const id = await addEntry('routines', { ownerId: user.uid, ...data, estMin: 40, tag: 'Custom', createdAt: new Date().toISOString() }, `Saved ${name}`);
      if (routineDlg.open) onSaved?.(copyOfPlan({ id, ...data }));
    }
    routineDlg.close();
  } catch (err) {
    reportWriteError(err, OperationType.CREATE, 'routines');
  } finally {
    btn.disabled = false;
  }
});
document.getElementById('delete-plan-btn').addEventListener('click', () => {
  const plan = planEdited;
  routineDlg.close();
  if (plan) removeEntry('routines', plan, 'Plan deleted');
});

// ============== FOOD ==============
// "Eggs (3 large)" shows as a name with the serving below it
function foodParts(label) {
  const m = /^(.*\S) \(([^()]+)\)( × [\d.]+)?$/.exec(label);
  return m ? { name: m[1] + (m[3] || ''), serving: m[2] } : { name: label, serving: '' };
}
function foodRow(food, action, withFacts = false) {
  const { name, serving } = foodParts(String(food.label || ''));
  const cal = Math.round(clampNum(food.calories, 0, 15000, 0));
  const pro = Math.round(clampNum(food.protein, 0, 1000, 0));
  const text = `<span class="grow"><strong>${esc(name)}</strong><span class="muted tabular">${serving && `${esc(serving)} · `}${cal.toLocaleString()} calories · ${pro}g protein</span></span>`;
  return `<div>
    ${withFacts && foodFacts(foodNamed(food.label)) ? `<button type="button" data-food-facts="${esc(food.label)}" aria-haspopup="dialog" class="row-btn grow">${text}<span class="chevron" aria-hidden="true">›</span></button>` : text}
    ${action}
  </div>`;
}

// The foods logged most often, topped up with common ones until there are enough
function renderUsualFoods() {
  const seen = new Map();
  [...state.nutritionLogs]
    .sort((a, b) => String(b.createdAt || b.day).localeCompare(String(a.createdAt || a.day)))
    .forEach(({ label, calories, protein, carbs, fat }) => {
      const key = String(label || '').toLowerCase();
      if (!key) return;
      if (seen.has(key)) seen.get(key).times++;
      else seen.set(key, { times: 1, food: { label, calories, protein, carbs, fat } });
    });
  const mine = [...seen.values()].sort((a, b) => b.times - a.times).slice(0, 4).map((x) => x.food);
  const skips = loadSkips();
  const known = new Set(mine.map((f) => foodParts(f.label).name.toLowerCase()));
  const starters = [...new Set([...STARTER_FOODS, ...AFTER_FOODS])]
    .filter((f) => suits(f, skips) && !known.has(foodParts(f.label).name.toLowerCase())).slice(0, 4 - mine.length);
  document.getElementById('usual-title').textContent = mine.length ? 'Your usual foods' : 'Quick add';
  document.getElementById('usual-list').innerHTML = [...mine, ...starters].map((f) => foodRow(f,
    `<button type="button" data-preset="${esc(JSON.stringify(f))}" aria-label="Add ${esc(f.label)}" class="btn btn-ghost add-btn">+</button>`, true)).join('');
}

function renderFood() {
  const isToday = state.selectedDay === dayKey();
  document.getElementById('nutrition-day-input').value = state.selectedDay;
  document.getElementById('nutrition-day-label').textContent = isToday ? 'Today' : fmtDay(state.selectedDay);
  document.getElementById('logged-title').textContent = isToday ? 'Logged today' : `Logged ${fmtDay(state.selectedDay)}`;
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

  const left = state.calorieTarget - cal;
  document.getElementById('cal-headline').textContent = `${Math.abs(left).toLocaleString()} calories ${left < 0 ? 'over' : 'left'}`;
  document.getElementById('cal-detail').textContent = `${cal.toLocaleString()} of ${state.calorieTarget.toLocaleString()}`;
  document.getElementById('macro-line').textContent = `${pro} of ${state.proteinTarget}g protein · ${carbs}g carbs · ${fat}g fat`;
  document.getElementById('cal-bar').style.width = `${Math.min(100, Math.round((cal / Math.max(1, state.calorieTarget)) * 100))}%`;
  renderUsualFoods();

  document.getElementById('meal-count-label').textContent = `${meals.length} ${meals.length === 1 ? 'item' : 'items'}`;
  document.getElementById('meal-list').innerHTML = meals.length ? meals.map((m) => foodRow(m,
    `<button type="button" data-del-meal="${esc(m.docId)}" aria-label="Remove ${esc(m.label)}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>`)).join('') : `<div><span class="muted">Nothing logged for ${esc(fmtDay(state.selectedDay))}.</span></div>`;

  renderSupplements();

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
// The date box is see-through, so a tap has to open its calendar
document.getElementById('nutrition-day-input').addEventListener('click', (e) => {
  try { e.target.showPicker(); } catch { /* The browser opens it by itself */ }
});
document.getElementById('nutrition-day-input').addEventListener('change', (e) => {
  state.selectedDay = e.target.value || dayKey();
  renderFood();
});

async function saveMeal(entry, today = false) {
  const label = String(entry?.label ?? '').trim().slice(0, 80);
  if (!label) { showToast('Enter a food name'); return false; }
  const calories = Math.round(clampNum(entry?.calories, 0, 15000, 0));
  const protein = Math.round(clampNum(entry?.protein, 0, 1000, 0));
  const carbs = Math.round(clampNum(entry?.carbs, 0, 2000, 0));
  const fat = Math.round(clampNum(entry?.fat, 0, 1000, 0));
  const day = () => { startNewDay(); return today ? dayKey() : state.selectedDay; };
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
    }, `Added ${label}`, true);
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
  const typed = searchWords(text);
  // "Coffee with milk" and "steak and rice" find the same foods as "coffee milk" and "steak rice"
  const kept = typed.filter((w) => !['with', 'and'].includes(w));
  const words = kept.length ? kept : typed;
  if (words.join('').length < 2) return [];
  const mine = new Map();
  [...state.nutritionLogs]
    .sort((a, b) => String(b.createdAt || b.day).localeCompare(String(a.createdAt || a.day)))
    .forEach((m) => {
      const key = String(m.label || '').toLowerCase();
      if (key && !mine.has(key)) mine.set(key, { name: String(m.label), serving: 'You logged this before', mine: true, calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat });
    });
  // Names that start or end with the typed word come first, so "rice" shows White rice before Crispy rice cereal
  const rank = (f) => {
    const r = searchRank(words, `${f.name} ${f.also || ''}`);
    if (r < 0) return r;
    const main = searchWords(f.name.split(',')[0]);
    const same = (w) => w === words[0] || w === words[0].replace(/s$/, '') || w === `${words[0]}s`;
    return same(main[0] || '') || same(main.at(-1) || '') ? 0 : r + 1;
  };
  const top = (list, max) => list.map((f) => [rank(f), f]).filter(([r]) => r >= 0).sort((a, b) => a[0] - b[0]).slice(0, max).map(([, f]) => f);
  return [...top([...mine.values()], 2), ...top(FOODS, 40)];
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

// A food you logged before keeps its serving in its name, like "Salmon (2 × 4 oz cooked)"
function listedFood(food) {
  if (!food?.mine) return food;
  return foodNamed(food.name);
}
document.getElementById('food-about').insertAdjacentHTML('afterbegin', sproutSvg());
document.getElementById('food-about').addEventListener('click', () => openFoodFacts(listedFood(pickedFood)));
function openFoodFacts(food) {
  const facts = foodFacts(food);
  if (!facts) return;
  const field = (name) => document.getElementById(`food-${name}`);
  field('title').textContent = food.name;
  field('art').innerHTML = sproutSvg();
  field('lead').textContent = facts.lead;
  field('rest').textContent = facts.rest;
  field('steps').innerHTML = facts.steps.map(([title, text]) => `<li>${title ? `<strong>${title}</strong>` : ''}${text}</li>`).join('');
  field('compare').hidden = !facts.compare.length;
  field('compare').querySelector('h2').textContent = food.parts ? 'What’s in it' : 'Same amount, side by side';
  field('amount').textContent = food.parts ? '' : food.serving;
  field('note').hidden = !facts.note;
  field('note').textContent = facts.note;
  field('rows').innerHTML = facts.compare.map((r) => `<tr${r.mine ? ' class="mine"' : ''}><th scope="row">${r.label}${r.mine ? ' (yours)' : ''}</th><td>${r.calories}</td><td>${r.protein}g</td></tr>`).join('');
  field('limits').hidden = !facts.limits.length;
  field('limits').innerHTML = facts.limits.map((text) => `<p>${text}</p>`).join('');
  field('watch-row').hidden = !facts.watch;
  field('watch').textContent = facts.watch;
  field('sources').innerHTML = facts.sources.map(([name, url]) => `<a class="supp-source" href="${url}" target="_blank" rel="noopener noreferrer">Source: ${name}</a>`).join('');
  field('more').open = false;
  const dialog = document.getElementById('food-dialog');
  dialog.showModal();
  dialog.querySelector('.dialog-body').scrollTop = 0;
}

function renderServing() {
  document.getElementById('serving-row').hidden = !pickedFood;
  document.getElementById('food-about').hidden = !foodFacts(listedFood(pickedFood));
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
  const empty = ![...mealForm.querySelectorAll('input')].some((i) => i.value);
  document.getElementById('meal-clear').hidden = empty;
  document.getElementById('meal-details').hidden = empty;
  document.getElementById('usual-foods').hidden = !empty;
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
document.getElementById('usual-list').addEventListener('click', async (e) => {
  const about = e.target.closest('[data-food-facts]');
  if (about) { openFoodFacts(foodNamed(about.dataset.foodFacts)); return; }
  const b = e.target.closest('[data-preset]');
  if (!b || b.disabled) return;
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
    showToast('Could not add that food');
  } finally {
    b.disabled = false;
  }
});
document.getElementById('meal-list').addEventListener('click', (e) => {
  const id = e.target.closest('[data-del-meal]')?.dataset.delMeal;
  const meal = id && state.nutritionLogs.find((m) => m.docId === id);
  if (meal) removeEntry('nutritionLogs', meal, `${foodParts(meal.label).name} removed`);
});

// Supplements. One with calories or protein is taken when it is in the food log, the others are checked off on this phone.
const suppMeal = (s) => state.nutritionLogs.find((m) => {
  const name = foodParts(String(m.label || '')).name;
  return m.day === state.selectedDay && (sameName(name, s.name) || name.toLowerCase().startsWith(`${s.name.toLowerCase()} × `));
});
const suppTaken = (s, taken) => (isFood(s) ? Boolean(suppMeal(s)) : (taken[state.selectedDay] || []).includes(s.id));
function renderSupplements() {
  const { list, taken } = loadSupplements();
  const count = document.getElementById('supp-count');
  const day = state.selectedDay === dayKey() ? 'today' : fmtDay(state.selectedDay);
  count.hidden = !list.length;
  count.textContent = `${list.filter((s) => suppTaken(s, taken)).length} of ${list.length} taken ${day}`;
  document.getElementById('supp-list').innerHTML = list.map((s) => {
    const adds = isFood(s) ? `adds ${s.calories.toLocaleString()} calories, ${s.protein}g protein` : '';
    return `<div class="stretch-row"><button type="button" data-supp="${esc(s.id)}" class="stretch-open"><strong>${esc(s.name)}</strong><span class="muted">${esc([s.amount, adds].filter(Boolean).join(' · ') || 'Tap for facts')}</span></button><button type="button" data-supp-taken="${esc(s.id)}" aria-pressed="${suppTaken(s, taken)}" aria-label="${esc(s.name)} taken" class="check-btn">✓</button></div>`;
  }).join('') || '<p class="muted">Add what you take, then check it off each day.</p>';
}
const suppSaving = new Set();
async function toggleSupplement(id) {
  const data = loadSupplements();
  const supp = data.list.find((s) => s.id === id);
  if (!supp || suppSaving.has(id)) return;
  if (isFood(supp)) {
    const meal = suppMeal(supp);
    suppSaving.add(id);
    if (meal) removeEntry('nutritionLogs', meal, `${supp.name} removed`);
    else await saveMeal({ ...supp, label: supp.name + (supp.amount && ` (${supp.amount})`) });
    suppSaving.delete(id);
  } else {
    const ids = data.taken[state.selectedDay] || [];
    data.taken[state.selectedDay] = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    saveSupplements(data);
  }
  renderSupplements();
}
document.getElementById('supp-list').addEventListener('click', async (e) => {
  const id = e.target.closest('[data-supp-taken]')?.dataset.suppTaken;
  const open = e.target.closest('[data-supp]')?.dataset.supp;
  if (open) openSupplement(open, loadSupplements().list.find((s) => s.id === open));
  if (!id) return;
  await toggleSupplement(id);
  if (!document.querySelector('dialog[open]')) document.querySelector(`[data-supp-taken="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
});

const suppPickDlg = document.getElementById('supp-pick-dialog');
const suppDlg = document.getElementById('supp-dialog');
let suppOpen = null;
const suppSearch = document.getElementById('supp-search');
function renderSuppPicks() {
  const { list } = loadSupplements();
  const left = findSupplements(suppSearch.value).filter(([id, s]) => !list.some((x) => x.id === id || sameName(x.name, s.name)));
  const rows = (items) => items.map(([id, s]) =>
    `<button type="button" data-supp-pick="${id}" class="food-match"><span><strong>${s.name}</strong><span class="muted">${s.about}</span></span><span class="muted" aria-hidden="true">›</span></button>`).join('');
  const common = COMMON.map((id) => left.find((x) => x[0] === id)).filter(Boolean);
  const byName = (items) => items.sort(([, a], [, b]) => a.name.localeCompare(b.name));
  const own = ['own', OWN_SUPPLEMENT];
  document.getElementById('supp-picks').innerHTML = suppSearch.value.trim() ? rows([...byName(left), own])
    : [['Most common', common], ['A to Z', [...byName(left.filter(([id]) => !COMMON.includes(id))), own]]]
      .filter(([, items]) => items.length).map(([title, items]) => `<h2 class="supp-group">${title}</h2><div>${rows(items)}</div>`).join('');
}
suppSearch.addEventListener('input', renderSuppPicks);
document.getElementById('supp-add').addEventListener('click', () => {
  suppSearch.value = '';
  renderSuppPicks();
  suppPickDlg.showModal();
});
document.getElementById('supp-picks').addEventListener('click', (e) => {
  const id = e.target.closest('[data-supp-pick]')?.dataset.suppPick;
  if (!id) return;
  suppPickDlg.close();
  openSupplement(id, null, id === 'own' ? suppSearch.value.trim() : '');
});
function openSupplement(id, mine, typed = '') {
  const facts = factsFor(id, mine?.name || typed);
  const own = id.startsWith('own');
  const field = (name) => document.getElementById(`supp-${name}`);
  suppOpen = { id, mine };
  field('title').textContent = mine?.name || facts.name;
  field('art').innerHTML = sproutSvg();
  field('lead').textContent = facts.lead;
  field('rest').textContent = facts.rest;
  field('steps').innerHTML = facts.steps.map((s) => `<li>${s}</li>`).join('');
  field('watch').textContent = facts.watch;
  field('sources').innerHTML = [facts.source, facts.also].filter(Boolean).map(([name, url]) => `<a class="supp-source" href="${url}" target="_blank" rel="noopener noreferrer">Source: ${name}</a>`).join('');
  field('name-row').hidden = !own;
  field('name').required = own;
  field('name').value = mine?.name || (own ? typed : facts.name);
  field('amount').value = mine?.amount || '';
  field('amount').placeholder = facts.hint;
  field('food').hidden = !facts.food && !own;
  ['cal', 'protein'].forEach((name) => { field(name).required = facts.food === true && !own; });
  field('cal').value = mine && isFood(mine) ? mine.calories : '';
  field('protein').value = mine && isFood(mine) ? mine.protein : '';
  field('remove').hidden = !mine;
  field('save').textContent = mine ? 'Save' : 'Add to my list';
  suppDlg.showModal();
  suppDlg.querySelector('.dialog-body').scrollTop = 0;
}
document.getElementById('supp-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const { id, mine } = suppOpen;
  const value = (name) => document.getElementById(`supp-${name}`).value;
  const data = loadSupplements();
  const next = cleanSupplement({ id: id === 'own' ? `own-${Date.now()}` : id, name: value('name'), amount: value('amount'), calories: value('cal'), protein: value('protein') });
  if (!next.name) { showToast('Enter a name'); return; }
  if (data.list.some((s) => s.id !== mine?.id && sameName(s.name, next.name))) { showToast(`${next.name} is already on your list`); return; }
  if (!mine && data.list.length >= 30) { showToast('Your list is full'); return; }
  data.list = mine ? data.list.map((s) => (s.id === mine.id ? next : s)) : [...data.list, next];
  saveSupplements(data);
  suppDlg.close();
  renderSupplements();
  showToast(mine ? 'Saved' : `${next.name} added`);
});
document.getElementById('supp-remove').addEventListener('click', () => {
  const { mine } = suppOpen;
  const owner = accountId;
  const before = loadSupplements();
  const at = before.list.findIndex((s) => s.id === mine.id);
  saveSupplements({ ...before, list: before.list.filter((s) => s.id !== mine.id) });
  suppDlg.close();
  renderSupplements();
  showToast(`${mine.name} removed`, () => {
    if (accountId !== owner) return;
    const now = loadSupplements();
    if (now.list.some((s) => s.id === mine.id || sameName(s.name, mine.name))) return;
    now.list.splice(at, 0, mine);
    saveSupplements({ list: now.list, taken: { ...before.taken, ...now.taken } });
    renderSupplements();
  });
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
// Seconds as words, such as "30 minutes" or "1 hour 15 minutes"
function fmtMinutes(sec) {
  const total = Math.round((Number(sec) || 0) / 60);
  const part = (n, word) => (n ? `${n} ${word}${n === 1 ? '' : 's'}` : '');
  return [part(Math.floor(total / 60), 'hour'), part(total % 60, 'minute')].filter(Boolean).join(' ');
}
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const LIST_START = { lifts: 3, history: 5, times: 5 };
let showAll = {};
let openLift = null;
const liftName = (id) => EX_MAP[id]?.name || String(id);
const nth = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
function dayWord(iso) {
  const key = dayKey(iso);
  return key === dayKey() ? 'Today' : key === addDays(dayKey(), -1) ? 'Yesterday' : fmtDay(key);
}
// "Up 20 lb" or "Up 3 reps". Nothing is said about a lift that went down.
function gainText({ id, gain, best, first }) {
  const up = gain === 'weight' ? fmtWeight(best.w) - fmtWeight(first.w) : best.r - first.r;
  if (!gain || up <= 0) return '';
  const unit = repUnit(liftName(id));
  return `Up ${up.toLocaleString()} ${gain === 'weight' ? state.unit : up === 1 ? unit.slice(0, -1) : unit}`;
}
const topSet = ({ id, weighted, best }) => (weighted ? `${fmtWeight(best.w)} ${state.unit} × ${best.r}` : `${best.r} ${repUnit(liftName(id))}`);
const NEW_BEST = '<span class="badge">New best</span>';
const CHEVRON = '<span class="chevron" aria-hidden="true">›</span>';

function sparkline({ shown, weighted }) {
  const values = shown.slice(-12).map((t) => (weighted ? t.w : t.r));
  if (values.length < 2) return '';
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const pts = values.map((v, i) => [4 + (i * 64) / (values.length - 1), high > low ? 24 - ((v - low) / (high - low)) * 20 : 14]);
  return `<svg class="spark" viewBox="0 0 72 28" aria-hidden="true"><path d="M${pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1].toFixed(1)}" r="3.5"/></svg>`;
}

// A list that starts short, with a button for the rest
function shortList(key, listId, moreId, items, draw, label) {
  const open = showAll[key];
  document.getElementById(listId).innerHTML = (open ? items : items.slice(0, LIST_START[key])).map(draw).join('');
  const more = document.getElementById(moreId);
  more.hidden = items.length <= LIST_START[key];
  more.textContent = open ? 'Show fewer' : label;
  more.setAttribute('aria-expanded', String(Boolean(open)));
}
[['lifts', 'lift-more'], ['history', 'history-more'], ['times', 'lift-times-more']].forEach(([key, id]) => {
  document.getElementById(id).addEventListener('click', () => { showAll[key] = !showAll[key]; renderProgress(); });
});

function renderProgress() {
  if (document.getElementById('panel-progress').hidden) return;
  const stories = liftStories(state.workouts);
  const story = stories.find((s) => s.id === openLift);
  if (!story) openLift = null;
  document.getElementById('progress-all').hidden = Boolean(story);
  document.getElementById('progress-lift').hidden = !story;
  if (story) { renderLift(story); return; }

  // Before the saved workouts arrive, someone who has some is not told they are new
  const any = state.workouts.length > 0;
  document.getElementById('progress-new').hidden = any || (Boolean(state.user) && !workoutsLoaded);
  document.getElementById('progress-main').hidden = !any;
  const coach = state.equip === 'bw' ? ['pushup', 0] : ['bench', 0.4];
  if (!any) {
    const next = upNext();
    if (!document.getElementById('progress-new').hidden) drawFit(document.getElementById('progress-new-art'), ...coach);
    document.getElementById('progress-start').textContent = state.activeSession ? 'Resume workout' : `Start ${next?.name || 'workout'}`;
    return;
  }

  document.getElementById('progress-count').textContent = `${thisWeek()} of ${state.weeklyGoal}`;
  drawFit(document.getElementById('progress-art'), ...(state.equip === 'bw' ? ['jumping_jack', 1] : ['db_ohp', 1]));
  const today = dayKey();
  const first = addDays(mondayOf(today), -21);
  const recent = state.workouts.map((h) => dayKey(h.date)).filter((day) => day >= first && day <= today);
  const trained = new Set(recent);
  document.getElementById('progress-days').innerHTML = DAY_LETTERS.map((d) => `<span aria-hidden="true">${d}</span>`).join('')
    + Array.from({ length: 28 }, (_, i) => {
      const day = addDays(first, i);
      const kind = [trained.has(day) && 'on', day === today && 'now', day > today && 'later'].filter(Boolean).join(' ');
      return `<i role="listitem" data-day="${day}" class="${kind}" aria-label="${fmtDay(day)}${trained.has(day) ? ', trained' : ''}">${Number(day.slice(8))}</i>`;
    }).join('');
  document.getElementById('progress-month').textContent = `${nth(recent.length, 'workout')} in the last 4 weeks`;

  // Lifts that went up come first, then the ones done last
  const lifts = stories.map((s) => ({ ...s, up: gainText(s) }))
    .sort((a, b) => Boolean(b.up) - Boolean(a.up) || String(b.times.at(-1).date).localeCompare(String(a.times.at(-1).date)) || b.times.length - a.times.length);
  document.getElementById('lift-card').hidden = !lifts.length;
  document.getElementById('lift-heading').textContent = lifts[0]?.up ? 'Getting stronger' : 'Your lifts';
  shortList('lifts', 'lift-list', 'lift-more', lifts, (s) => `
    <button type="button" data-lift="${esc(s.id)}"><span class="grow"><strong>${esc(liftName(s.id))}</strong><span class="muted tabular">${s.weighted ? `Heaviest: ${topSet(s)}` : `Most ${repUnit(liftName(s.id))}: ${s.best.r}`}</span></span><span class="lift-up">${sparkline(s)}${s.up ? `<b class="tabular">${s.up}</b>` : ''}</span>${CHEVRON}</button>`, `See all ${lifts.length} lifts`);

  const bests = newBests(stories);
  shortList('history', 'history-list', 'history-more', state.workouts, (h) => {
    const n = (h.exercises || []).length;
    const summary = h.type === 'strength' ? nth(n, 'exercise') : fmtMinutes(h.durationSec) || 'Cardio';
    return `<button type="button" data-past="${esc(h.docId)}"><span class="grow"><strong>${esc(h.name)}</strong><span class="muted tabular">${dayWord(h.date)} · ${summary}</span></span>${bests.has(h.docId) ? NEW_BEST : ''}${CHEVRON}</button>`;
  }, `See all ${state.workouts.length} workouts`);

  const lifted = state.workouts.flatMap((h) => (h.type === 'strength' ? h.exercises || [] : [])).flatMap((e) => e.sets || []).reduce((sum, s) => sum + (Number(s.w) || 0) * (Number(s.r) || 0), 0);
  const cardio = Math.round(state.workouts.reduce((sum, h) => sum + (h.type === 'cardio' ? Number(h.durationSec) || 0 : 0), 0) / 60);
  const hours = Math.round(cardio / 6) / 10;
  drawFacts('progress-totals', [
    [state.workouts.length.toLocaleString(), state.workouts.length === 1 ? 'workout' : 'workouts'],
    lifted > 0 && [`${Math.round(fmtWeight(lifted)).toLocaleString()} ${state.unit}`, 'lifted'],
    cardio > 0 && [cardio < 60 ? nth(cardio, 'minute') : `${hours.toLocaleString()} ${hours === 1 ? 'hour' : 'hours'}`, 'of cardio']
  ]);
}
function drawFacts(id, facts) {
  document.getElementById(id).innerHTML = facts.filter(Boolean).map(([big, small]) => `<div><strong class="tabular">${big}</strong><span class="muted">${small}</span></div>`).join('');
}

function renderLift(story) {
  const { id, weighted, best, first, times, one } = story;
  document.getElementById('lift-title').textContent = liftName(id);
  document.getElementById('lift-best').textContent = topSet(story);
  const when = dayWord(best.date);
  document.getElementById('lift-when').textContent = `Your ${weighted ? 'heaviest set' : `most ${repUnit(liftName(id))}`}, ${when === 'Today' || when === 'Yesterday' ? when.toLowerCase() : when}`;
  drawLiftChart(story);
  const up = gainText(story);
  drawFacts('lift-facts', [
    up && [up, `since ${fmtShortDate(first.date)}`],
    [nth(times.length, 'time'), 'you did it'],
    weighted && one > 0 && [`About ${fmtWeight(one)} ${state.unit}`, 'for one rep']
  ]);
  const list = [...times].reverse();
  shortList('times', 'lift-times', 'lift-times-more', list, (t) => `
    <div><span class="grow"><strong class="tabular">${fmtSets(t.sets)}</strong><span class="muted">${dayWord(t.date)}</span></span>${t.newBest ? NEW_BEST : ''}</div>`, `See all ${list.length} times`);
  const guide = guideFor({ id, name: liftName(id) });
  const box = document.getElementById('lift-guide');
  box.hidden = !guide;
  box.innerHTML = guide ? guideButton(guide) : '';
}
document.getElementById('lift-list').addEventListener('click', (e) => {
  const id = e.target.closest('[data-lift]')?.dataset.lift;
  if (!id) return;
  openLift = id;
  showAll.times = false;
  renderProgress();
  window.scrollTo(0, 0);
  document.getElementById('lift-title').focus({ preventScroll: true });
});
document.getElementById('lift-back').addEventListener('click', () => {
  const id = openLift;
  openLift = null;
  renderProgress();
  [...document.querySelectorAll('[data-lift]')].find((b) => b.dataset.lift === id)?.focus();
});
document.getElementById('progress-start').addEventListener('click', () => {
  if (state.activeSession) switchTab('workout');
  else startSession(upNext());
});
document.getElementById('progress-cardio').addEventListener('click', () => document.getElementById('open-cardio').click());

// ============== RECOVERY ==============
let recoveryPart = null;
let moreOpen = false;
let otisDrawn = null;
const muscleOf = ({ id }) => EX_MAP[guideFor({ id, name: EX_MAP[id]?.name || String(id) })]?.muscle;
const musclesIn = (w) => [...new Set(w.type === 'cardio' ? CARDIO_MUSCLES[w.name] || [] : (w.exercises || []).map(muscleOf).filter(Boolean))];
// The kind of cardio that worked the legs last, if it was not lifting
let legsFrom = '';
// Days since each body part and each muscle was trained, from saved workouts
function trainedAgo() {
  const today = Date.parse(dayKey());
  const ago = {};
  legsFrom = '';
  for (const h of state.workouts) {
    const days = Math.max(0, Math.round((today - Date.parse(dayKey(h.date))) / 86400000));
    if (!Number.isFinite(days)) continue;
    for (const muscle of musclesIn(h)) {
      const part = partOf(muscle);
      if (part === 'legs' && days < (ago.legs ?? Infinity)) legsFrom = h.type === 'cardio' ? h.name : '';
      if (part) for (const key of [part, muscle]) ago[key] = Math.min(ago[key] ?? Infinity, days);
    }
  }
  return ago;
}
const agoText = (days) => (days === undefined ? 'Not yet' : days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days > 30 ? 'Over a month' : `${days} days ago`);
function recoveryList(ago = trainedAgo()) {
  if (recoveryPart) return stretchesFor(recoveryPart, ago).slice(0, 3);
  const last = Math.min(...Object.values(ago));
  return pickStretches(last <= 4 ? Object.keys(ago).filter((key) => partOf(key) && ago[key] === last) : []);
}
function renderRecovery() {
  const ago = trainedAgo();
  const list = recoveryList(ago);
  const stretched = loadStretched();
  const done = list.filter((id) => stretched.includes(id)).length;
  const all = done === list.length;
  const next = upNext()?.name;

  document.getElementById('recovery-title').textContent = all ? 'All stretched out' : sayingFor(dayKey());
  document.getElementById('recovery-note').textContent = Object.keys(ago).length ? (next ? `Next up: ${next}` : '') : 'Log a workout and your map fills in.';
  // He hops when one more is done while the page is open
  const key = list.join();
  const otis = document.getElementById('otis');
  otis.innerHTML = otisSvg(done, list.length);
  otis.classList.toggle('hop', otisDrawn?.key === key && done > otisDrawn.done);
  otisDrawn = { key, done };

  document.getElementById('body-map').innerHTML = bodyMap(ago, recoveryPart);
  document.getElementById('part-list').innerHTML = PARTS.map(({ id, name }) => `<button type="button" data-part="${id}" aria-pressed="${id === recoveryPart}" class="part-row"><i class="swatch" data-ago="${agoShade(ago[id])}"></i><span><strong>${name}</strong><span class="muted">${agoText(ago[id])}${id === 'legs' && legsFrom && ago.legs < 2 ? ` · ${esc(legsFrom)}` : ''}</span></span></button>`).join('');
  const word = PARTS.find((p) => p.id === recoveryPart)?.word;
  document.getElementById('stretch-heading').textContent = word ? `${word[0].toUpperCase()}${word.slice(1)} stretches` : 'Easy stretches';
  document.getElementById('stretch-all').hidden = !recoveryPart;
  document.getElementById('stretch-warm').hidden = Object.values(ago).includes(0);
  document.getElementById('stretch-count').textContent = `${done} of ${list.length} done · 5 slow breaths each`;
  const rows = (ids) => ids.map((id) => {
    const { name, feel } = STRETCHES[id];
    const on = stretched.includes(id);
    return `<div class="stretch-row"><button type="button" data-stretch="${id}" class="stretch-open"><strong>${name}</strong><span class="muted">${feel[4].toUpperCase()}${feel.slice(5)}</span></button><button type="button" data-stretched="${id}" aria-pressed="${on}" aria-label="${name} done" class="check-btn">✓</button></div>`;
  }).join('');
  document.getElementById('stretch-list').innerHTML = rows(list);
  const rest = (recoveryPart ? stretchesFor(recoveryPart, ago) : everyStretch()).filter((id) => !list.includes(id));
  const more = document.getElementById('stretch-more');
  more.hidden = !rest.length;
  more.textContent = moreOpen ? 'Show fewer' : word ? `${rest.length} more ${word} stretch${rest.length === 1 ? '' : 'es'}` : `See all ${list.length + rest.length} stretches`;
  more.setAttribute('aria-expanded', moreOpen);
  document.getElementById('more-list').hidden = !moreOpen;
  document.getElementById('more-list').innerHTML = moreOpen ? rows(rest) : '';
  document.getElementById('stretch-start').textContent = all ? 'Stretch again' : done ? 'Keep going with Otis' : 'Stretch with Otis';
}
function markStretch(id, on) {
  const others = loadStretched().filter((x) => x !== id);
  saveStretched(on ? [...others, id] : others);
  renderRecovery();
  renderAfter();
}
document.getElementById('panel-recovery').addEventListener('click', (e) => {
  const part = e.target.closest('[data-part]')?.dataset.part || e.target.closest('[data-body]')?.dataset.body;
  const check = e.target.closest('[data-stretched]')?.dataset.stretched;
  const open = e.target.closest('[data-stretch]')?.dataset.stretch;
  if (part) {
    recoveryPart = part === recoveryPart ? null : part;
    moreOpen = false;
    renderRecovery();
    document.querySelector(`[data-part="${part}"]`).focus({ preventScroll: true });
  } else if (check) {
    markStretch(check, !loadStretched().includes(check));
    document.querySelector(`[data-stretched="${check}"]`).focus({ preventScroll: true });
  } else if (open) {
    // One from the longer list opens on its own
    const list = recoveryList();
    openStretches(list.includes(open) ? list : [open], open);
  }
});
document.getElementById('stretch-more').addEventListener('click', () => {
  moreOpen = !moreOpen;
  renderRecovery();
});
document.getElementById('stretch-all').addEventListener('click', () => {
  recoveryPart = null;
  moreOpen = false;
  renderRecovery();
  document.getElementById('stretch-heading').scrollIntoView({ block: 'nearest' });
});

// Otis shows one stretch after another
const stretchDlg = document.getElementById('stretch-dialog');
const stretchArt = document.getElementById('stretch-art');
const stretchPause = document.getElementById('stretch-pause');
let stretchRun = { list: [], i: 0, other: false };
const nextStretch = () => {
  const { list, i, again } = stretchRun;
  const stretched = loadStretched();
  const left = (n) => again || !stretched.includes(list[n]);
  const later = list.findIndex((_, n) => n > i && left(n));
  return later >= 0 || again ? later : list.findIndex((_, n) => n !== i && left(n));
};
function openStretches(list, id) {
  const stretched = loadStretched();
  const first = list.findIndex((x) => !stretched.includes(x));
  stretchRun = { list, i: id ? list.indexOf(id) : Math.max(0, first), again: first < 0, other: false };
  stretchDlg.showModal();
  showStretch();
}
function showStretch() {
  const { list, i, other } = stretchRun;
  const id = list[i];
  const { name, feel, steps, watch, sides } = STRETCHES[id];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('stretch-title').textContent = list.length > 1 ? `Stretch ${i + 1} of ${list.length}` : name;
  document.getElementById('stretch-name').textContent = name;
  document.getElementById('stretch-name').hidden = list.length === 1;
  document.getElementById('stretch-sides').hidden = !sides;
  [...document.getElementById('stretch-sides').children].forEach((el, n) => el.classList.toggle('on', n === Number(other)));
  document.getElementById('stretch-feel').textContent = `Feel it in ${feel}`;
  document.getElementById('stretch-steps').innerHTML = steps.map((s) => `<li>${s}</li>`).join('');
  document.getElementById('stretch-watch').textContent = watch;
  document.getElementById('stretch-done').textContent = sides && !other ? 'Done, other side' : nextStretch() < 0 ? 'Done' : 'Done, next stretch';
  stretchArt.innerHTML = calm
    ? ['Start', 'Stretch'].map((label, pos) => `<figure>${stretchSvg(id, pos, `${name}, ${label.toLowerCase()}`, other)}<figcaption>${label}</figcaption></figure>`).join('')
    : stretchSvg(id, 0, `Otis doing the ${name}`, other);
  stretchPause.hidden = calm;
  stretchDlg.querySelector('.dialog-body').scrollTop = 0;
  stretchPlayer.start(calm ? null : (ms) => stretchFrame(id, ms));
}
document.getElementById('stretch-start').addEventListener('click', () => openStretches(recoveryList()));
document.getElementById('stretch-done').addEventListener('click', () => {
  if (STRETCHES[stretchRun.list[stretchRun.i]].sides && !stretchRun.other) {
    stretchRun.other = true;
    showStretch();
    return;
  }
  const next = nextStretch();
  markStretch(stretchRun.list[stretchRun.i], true);
  if (next < 0) { stretchDlg.close(); return; }
  stretchRun.i = next;
  stretchRun.other = false;
  showStretch();
});

// Moves the figure in `art` until it is paused or its window closes
function figurePlayer(dialog, art, pause) {
  let frame = 0, ms = 0, last = 0, draw = null;
  const play = (on) => {
    cancelAnimationFrame(frame);
    pause.textContent = on ? 'Pause' : 'Play';
    if (!on) return;
    last = 0;
    const step = (now) => {
      // Never jump ahead after the phone was locked
      ms += last ? Math.min(now - last, 100) : 0;
      last = now;
      art.querySelector('g').innerHTML = draw(ms);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  pause.addEventListener('click', () => play(pause.textContent === 'Play'));
  dialog.addEventListener('close', () => { if (!dialog.open) play(false); });
  return { start(how) { draw = how; ms = 0; play(Boolean(how)); } };
}
const stretchPlayer = figurePlayer(stretchDlg, stretchArt, stretchPause);

// "Show me": the small figure acting out an exercise
const guideDlg = document.getElementById('guide-dialog');
const guideArt = document.getElementById('guide-art');
const guidePause = document.getElementById('guide-pause');
const guidePlayer = figurePlayer(guideDlg, guideArt, guidePause);
const guideButton = (id) => `<button type="button" data-guide="${id}" aria-label="Show me ${esc(EX_MAP[id].name)}" class="link-btn guide-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.500" r="3"/><path d="M5 10.500h14M12 10.500v5M12 15l-3.500 6M12 15l3.500 6"/></svg>Show me</button>`;
// The built-in exercise with this id, or with the name someone typed themselves
const guideFor = ({ id, name }) => (hasGuide(id) ? id : EXERCISES.find((ex) => ex.name.toLowerCase() === name.toLowerCase())?.id);
function openGuide(id) {
  const { name } = EX_MAP[id];
  const { steps, watch, still } = guideText(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('guide-title').textContent = name;
  document.getElementById('guide-steps').innerHTML = steps.map((s) => `<li>${esc(s)}</li>`).join('');
  document.getElementById('guide-watch').textContent = watch;
  guideArt.innerHTML = calm && !still
    ? [[0, 'Start'], [guideEnd(id), 'Finish']].map(([pos, label]) => `<figure>${guideSvg(id, pos, `${esc(name)}, ${label.toLowerCase()}`)}<figcaption>${label}</figcaption></figure>`).join('')
    : guideSvg(id, 0, `A figure doing the ${esc(name)}`);
  guidePause.hidden = calm || still;
  guideDlg.showModal();
  guideDlg.querySelector('.dialog-body').scrollTop = 0;
  guidePlayer.start(calm || still ? null : (ms) => drawGuide(id, guidePosition(id, ms)));
}
document.addEventListener('click', (e) => {
  const id = e.target.closest('[data-guide]')?.dataset.guide;
  if (id) openGuide(id);
});

// A past workout opens with every set, ready to do again
const pastDlg = document.getElementById('workout-dialog');
let pastWorkout = null;
const repeatable = (h) => (h.type === 'strength' ? h.exercises || [] : []).filter((x) => x.id !== BONUS_REPS.id && x.sets?.length);
document.getElementById('history-list').addEventListener('click', (e) => {
  const id = e.target.closest('[data-past]')?.dataset.past;
  pastWorkout = id && state.workouts.find((h) => h.docId === id);
  if (!pastWorkout) return;
  document.getElementById('past-title').textContent = pastWorkout.name;
  document.getElementById('past-date').textContent = new Date(pastWorkout.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
    + (pastWorkout.type === 'cardio' && fmtMinutes(pastWorkout.durationSec) ? ` · ${fmtMinutes(pastWorkout.durationSec)}` : '');
  const list = document.getElementById('past-list');
  list.innerHTML = (pastWorkout.exercises || []).map((x) => `
    <div><span><strong>${esc(EX_MAP[x.id]?.name || x.id)}</strong><span class="muted tabular">${fmtSets(x.sets || [], state.unit)}</span></span></div>`).join('');
  list.hidden = !list.childElementCount;
  document.getElementById('past-again').hidden = !repeatable(pastWorkout).length;
  pastDlg.showModal();
  list.scrollTop = 0;
});
document.getElementById('past-again').addEventListener('click', () => {
  pastDlg.close();
  repeatWorkout(pastWorkout);
});
function repeatWorkout(h) {
  beginWorkout(h.name, () => {
    state.activeSession = {
      name: h.name,
      exercises: repeatable(h).map((x) => ({
        id: x.id,
        sets: x.sets.map((s) => ({ w: Number(s.w) || 0, r: Number(s.r) || 0, plan: Number(s.r) || 0, done: false }))
      }))
    };
    saveActiveSession();
    switchTab('workout');
  });
}
document.getElementById('past-remove').addEventListener('click', () => {
  pastDlg.close();
  removeEntry('workouts', pastWorkout, 'Workout removed');
});

// The heaviest set each time, or the most reps for a lift without weight
function drawLiftChart({ id, shown, weighted }) {
  const wrap = document.getElementById('lift-chart');
  const pts = shown.map((t) => ({ date: dayKey(t.date) === dayKey() ? 'Today' : fmtShortDate(t.date), val: weighted ? fmtWeight(t.w) : t.r }));
  wrap.hidden = pts.length < 2;
  if (wrap.hidden) return;
  // Draw at the real width so the newest lift always fits and labels stay readable
  const w = Math.max(240, wrap.clientWidth || 340), h = 160, padL = 24, padR = 24, padT = 22, padB = 26;
  const minV = Math.min(...pts.map((p) => p.val)) * 0.97, maxV = Math.max(...pts.map((p) => p.val)) * 1.02;
  const span = Math.max(weighted ? 10 : 4, maxV - minV);
  const xStep = pts.length > 1 ? (w - padL - padR) / (pts.length - 1) : 0;
  const coords = pts.map((p, i) => ({ x: pts.length > 1 ? padL + i * xStep : w / 2, y: padT + (1 - (p.val - minV) / span) * (h - padT - padB), ...p }));
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  // Label every nth point, counting back from the newest
  const labeled = (i, room) => (coords.length - 1 - i) % Math.max(1, Math.ceil(room / (xStep || room))) === 0;
  wrap.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">
      <line x1="4" y1="${h - padB}" x2="${w - 4}" y2="${h - padB}" stroke="var(--border)" />
      ${coords.length > 1 ? `<path d="${pathD}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${coords.map((c, i) => `${xStep > 13 || i === coords.length - 1 ? `<circle cx="${c.x}" cy="${c.y}" r="4.5" fill="var(--card)" stroke="var(--primary)" stroke-width="2.5" />` : ''}${labeled(i, 34) ? `<text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--foreground)">${c.val}</text>` : ''}${labeled(i, 48) ? `<text x="${c.x}" y="${h - 7}" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">${esc(c.date)}</text>` : ''}`).join('')}
    </svg><p class="muted">${weighted ? `Heaviest set each time, in ${state.unit === 'kg' ? 'kilograms' : 'pounds'}` : `Most ${repUnit(liftName(id))} in one set`}</p>`;
}
window.addEventListener('resize', () => { if (openLift) renderProgress(); });

document.getElementById('export-csv-btn').addEventListener('click', () => {
  if (!state.workouts.length) { showToast('No workouts to export'); return; }
  const rows = ['date,workout,type,exercise,weight_lb,reps,minutes'];
  for (const h of state.workouts) {
    // The day and time on this phone, not universal time
    const when = `${dayKey(h.date)} ${new Date(h.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    if (h.type === 'cardio') {
      rows.push([when, h.name, 'cardio', '', 0, 0, Math.round((Number(h.durationSec) || 0) / 60) || ''].map(csvCell).join(','));
    } else {
      for (const e of h.exercises || []) {
        for (const s of e.sets || []) {
          rows.push([when, h.name, 'strength', EX_MAP[e.id]?.name || e.id, Number(s.w) || 0, Number(s.r) || 0, ''].map(csvCell).join(','));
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
    [SESSION_KEY, CHECKINS_KEY, PU_DONE_KEY, STRETCHED_KEY, SUPPLEMENTS_KEY, SKIP_FOODS_KEY, GOALS_KEY, SETTINGS_KEY, WEEK_KEY, WEEK_PENDING_KEY, UNSENT_KEY].forEach((base) => writePhone(keyFor(base, uid), null));
    useAccount(null);
    document.getElementById('settings-dialog').close();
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

// Blaze stands in the banner. His flame grows with the streak, and he goes all out when a finisher is done.
const BANNER_VIEW = '35 -68 130 206';
const UNLOCK_VIEW = '22 -28 156 216';
let blazeFrame = 0;
let blazeDone = null;
function powerUp(el, days, view, stay) {
  cancelAnimationFrame(blazeFrame);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.innerHTML = blazeSvg(days, calm && stay ? 1 : 0, view);
  if (calm) return;
  const art = el.querySelector('g');
  let begun = 0;
  const step = (now) => {
    begun ||= now;
    const t = (now - begun) / 1000;
    const up = Math.min(1, t / 0.45);
    const down = stay ? 0 : Math.min(1, Math.max(0, t - 1.6) / 0.45);
    const k = up - down;
    art.innerHTML = drawBlaze(days, k * k * (3 - 2 * k));
    if (stay ? up < 1 : down < 1) blazeFrame = requestAnimationFrame(step);
  };
  blazeFrame = requestAnimationFrame(step);
}
function renderBlaze(days, finished) {
  const el = document.getElementById('pu-blaze');
  const visible = !document.getElementById('panel-plusultra').hidden;
  if (visible && blazeDone !== null && finished > blazeDone) powerUp(el, days, BANNER_VIEW);
  else if (el.dataset.days !== String(days)) el.innerHTML = blazeSvg(days, 0, BANNER_VIEW);
  el.dataset.days = days;
  if (visible) blazeDone = finished;
}

function renderPlusUltra() {
  const days = getStreak().count;
  document.getElementById('pu-streak-text').textContent = `${days} Strong days and counting`;
  document.getElementById('pu-flame-note').textContent = days < 30 ? 'Blaze’s flame grows with every Strong day.' : 'Blaze’s flame is as big as it gets!';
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
  renderBlaze(days, doneToday.size + (bonus >= BONUS_GOAL ? 1 : 0));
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
  renderRecovery();
  if (open) renderPlusUltra();
  // The boxes hold numbers in the old unit until they are redrawn
  const boxes = document.getElementById('active-exercises-container');
  if (state.activeSession && boxes.dataset.unit !== state.unit) renderWorkout();
}

// Back from restarting after a crash: open the same page and day
try {
  const last = JSON.parse(sessionStorage.getItem(REOPEN_KEY));
  if (last?.tab && Date.now() - last.at < 15000) {
    sessionStorage.setItem(REOPEN_KEY, JSON.stringify({ at: last.at }));
    if (/^\d{4}-\d\d-\d\d$/.test(last.day)) state.selectedDay = last.day;
    if (document.getElementById(`panel-${last.tab}`)) switchTab(last.tab);
  }
} catch {}
renderAll();
