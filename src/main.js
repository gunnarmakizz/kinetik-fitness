import {
  collection,
  addDoc,
  deleteDoc,
  getDocs,
  doc,
  setDoc,
  onSnapshot,
  query,
  where,
  orderBy
} from 'firebase/firestore';
import { deleteUser } from 'firebase/auth';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  signInWithGoogle,
  signOut,
  onAuthStateChanged,
  normalizeLocalhostRedirect
} from './firebase.js';
import { EXERCISES, EX_MAP, MUSCLES, BUILT_IN_ROUTINES } from './data.js';

normalizeLocalhostRedirect();

// Service Worker registration + update notice
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) {
            showToast('Update ready — reload for latest Kinetik');
          }
        });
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

// Active session persistence (localStorage with safe sanitization)
const SESSION_KEY = 'kinetik.activeSession.v1';

function sanitizeActiveSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : 'Workout';
  if (!Array.isArray(raw.exercises)) return null;
  const exercises = raw.exercises
    .filter((ex) => ex && typeof ex.id === 'string' && ex.id.trim())
    .map((ex) => {
      const sets = Array.isArray(ex.sets)
        ? ex.sets.map((s) => ({
            w: clampNum(s?.w, 0, 5000, 0),
            r: Math.round(clampNum(s?.r, 0, 500, 0)),
            done: Boolean(s?.done)
          }))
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
  try {
    if (!state.activeSession) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(state.activeSession));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function loadActiveSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = sanitizeActiveSession(JSON.parse(raw));
    if (!parsed) localStorage.removeItem(SESSION_KEY);
    return parsed;
  } catch {
    try { localStorage.removeItem(SESSION_KEY); } catch {}
    return null;
  }
}

// Daily check-in & Plus Ultra persistence (localStorage with safe sanitization)
const CHECKINS_KEY = 'kinetik.checkIns.v1';
const PU_DONE_KEY = 'kinetik.puDone.v1';
const VALID_FEELS = ['easy', 'normal', 'push'];
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const PU_FINISHERS = [
  { id: 'one-more-rep', title: 'One More Rep', desc: 'Add 1–2 extra clean reps on your final set of every lift.' },
  { id: 'drop-set', title: 'Drop Set Finisher', desc: 'Drop 25% weight on your last exercise and rep out with strict form.' },
  { id: 'bonus-100', title: '100 Bonus Reps', desc: 'Hit 100 extra bodyweight reps (push-ups, squats, or lunges) anytime today.' }
];

const FEEL_FEEDBACK = {
  easy: 'Showing up counts. Keep it light (-10%), hit clean reps, and leave with energy.',
  normal: 'Solid day. Aim for 1 extra clean rep on your last set today.'
};

function normalizeFeel(val) {
  return VALID_FEELS.includes(val) ? val : 'normal';
}

function loadCheckIns() {
  try {
    const raw = localStorage.getItem(CHECKINS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (DAY_KEY_RE.test(k) && VALID_FEELS.includes(v)) clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

function saveCheckIns(map) {
  try {
    localStorage.setItem(CHECKINS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function getStrongStreak(checkIns = loadCheckIns()) {
  if (!checkIns || typeof checkIns !== 'object' || Array.isArray(checkIns)) return 0;
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  const todayKey = dayKey(d);
  if (!(todayKey in checkIns)) {
    d.setDate(d.getDate() - 1);
  }
  let streak = 0;
  while (checkIns[dayKey(d)] === 'push') {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function loadPuDone() {
  try {
    const raw = localStorage.getItem(PU_DONE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [day, ids] of Object.entries(parsed)) {
      if (DAY_KEY_RE.test(day) && Array.isArray(ids)) {
        clean[day] = ids.filter((id) => typeof id === 'string');
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function savePuDone(map) {
  try {
    localStorage.setItem(PU_DONE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

// State
const state = {
  user: null,
  unit: 'lb',
  weeklyGoal: 4,
  equip: 'gym',
  feel: 'normal', // easy | normal | push
  planCategory: 'All',
  recIndex: 0,
  customRoutines: [],
  workouts: [],
  nutritionLogs: [],
  selectedDay: dayKey(),
  calorieTarget: 2200,
  proteinTarget: 150,
  carbsTarget: 220,
  fatTarget: 70,
  activeSession: loadActiveSession()
};

let unsubs = [];

const fmtWeight = (w) => {
  const n = Number(w);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return state.unit === 'kg' ? Math.round(n * 0.453592 * 2) / 2 : Math.round(n * 2) / 2;
};
const toBaseLb = (val) => {
  const n = clampNum(val, 0, 5000, 0);
  return state.unit === 'kg' ? Math.round((n / 0.453592) * 2) / 2 : n;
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
  if (auth.currentUser) return auth.currentUser;
  showToast('Sign in with Google to save');
  const user = await signInWithGoogle();
  if (!user) throw new Error('Sign-in cancelled');
  return user;
}

// Tell the user when a write fails, then log the details
function reportWriteError(err, operationType, path) {
  const code = String(err?.code || '');
  if (code.startsWith('auth/') || err?.message === 'Sign-in cancelled') {
    showToast('Not saved. Sign in to save');
    return;
  }
  showToast(operationType === OperationType.DELETE ? 'Could not delete. Try again' : 'Could not save. Try again');
  try {
    handleFirestoreError(err, operationType, path);
  } catch {
    // Already logged and shown to the user
  }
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

// Save a quick log entry. Without a connection it stays queued while the app is open.
async function addEntry(col, data, savedMsg) {
  const save = addDoc(collection(db, col), data);
  if (await settlesInTime(save, LOG_WAIT_MS)) {
    showToast(savedMsg);
    return;
  }
  showToast('No connection. Keep Kinetik open to save');
  save.then(() => showToast(savedMsg), (err) => reportWriteError(err, OperationType.CREATE, col));
}

// Theme toggle
document.getElementById('theme-toggle').addEventListener('click', () => {
  const root = document.documentElement;
  const isDark = root.getAttribute('data-theme') === 'dark' ||
    (!root.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.setAttribute('data-theme', isDark ? 'light' : 'dark');
});

// Auth & Firestore sync
function clearListeners() {
  unsubs.forEach((u) => u?.());
  unsubs = [];
}

onAuthStateChanged(auth, (user) => {
  clearListeners();
  state.user = user;
  const authBtn = document.getElementById('auth-btn');

  if (!user) {
    authBtn.textContent = 'Sign in';
    state.workouts = [];
    state.customRoutines = [];
    state.nutritionLogs = [];
    renderAll();
    return;
  }

  authBtn.textContent = 'Sign out';

  const qWorkouts = query(collection(db, 'workouts'), where('ownerId', '==', user.uid), orderBy('date', 'desc'));
  unsubs.push(onSnapshot(qWorkouts, (snap) => {
    state.workouts = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
    renderAll();
  }, (err) => {
    if (String(err?.message || '').includes('index')) {
      const qSimple = query(collection(db, 'workouts'), where('ownerId', '==', user.uid));
      unsubs.push(onSnapshot(qSimple, (s2) => {
        state.workouts = s2.docs.map((d) => ({ docId: d.id, ...d.data() }))
          .sort((a, b) => String(b.date).localeCompare(String(a.date)));
        renderAll();
      }, (e2) => handleFirestoreError(e2, OperationType.LIST, 'workouts')));
    } else {
      handleFirestoreError(err, OperationType.LIST, 'workouts');
    }
  }));

  unsubs.push(onSnapshot(query(collection(db, 'routines'), where('ownerId', '==', user.uid)), (snap) => {
    state.customRoutines = snap.docs.map((d) => ({ id: d.id, docId: d.id, isCustom: true, ...d.data() }));
    renderPlans();
    renderToday();
  }, (err) => handleFirestoreError(err, OperationType.LIST, 'routines')));

  unsubs.push(onSnapshot(query(collection(db, 'nutritionLogs'), where('ownerId', '==', user.uid)), (snap) => {
    state.nutritionLogs = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
    renderFood();
    renderToday();
  }, (err) => handleFirestoreError(err, OperationType.LIST, 'nutritionLogs')));

  unsubs.push(onSnapshot(doc(db, 'userSettings', user.uid), (snap) => {
    if (snap.exists()) {
      const d = snap.data();
      state.unit = d.unit === 'kg' ? 'kg' : 'lb';
      state.weeklyGoal = clampNum(d.weeklyGoal, 1, 7, 4);
      state.equip = ['gym', 'db', 'bw'].includes(d.equip) ? d.equip : 'gym';
      state.calorieTarget = clampNum(d.calorieTarget, 800, 10000, 2200);
      state.proteinTarget = clampNum(d.proteinTarget, 20, 500, 150);
      state.carbsTarget = clampNum(d.carbsTarget, 0, 1500, 220);
      state.fatTarget = clampNum(d.fatTarget, 10, 400, 70);
      renderAll();
    }
  }, (err) => handleFirestoreError(err, OperationType.GET, `userSettings/${user.uid}`)));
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

async function persistSettings() {
  if (!auth.currentUser) return false;
  const uid = auth.currentUser.uid;
  try {
    await setDoc(doc(db, 'userSettings', uid), {
      ownerId: uid,
      unit: state.unit,
      weeklyGoal: Number(state.weeklyGoal),
      equip: state.equip,
      calorieTarget: Math.round(clampNum(state.calorieTarget, 800, 10000, 2200)),
      proteinTarget: Math.round(clampNum(state.proteinTarget, 20, 500, 150)),
      carbsTarget: Math.round(clampNum(state.carbsTarget, 0, 1500, 220)),
      fatTarget: Math.round(clampNum(state.fatTarget, 10, 400, 70)),
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (err) {
    reportWriteError(err, OperationType.WRITE, `userSettings/${uid}`);
    return false;
  }
}

// Tabs
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
function switchTab(tabId) {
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

// Unit toggle
document.getElementById('unit-toggle').addEventListener('click', () => {
  state.unit = state.unit === 'lb' ? 'kg' : 'lb';
  document.getElementById('unit-label').textContent = state.unit;
  document.querySelectorAll('.unit-txt').forEach((el) => { el.textContent = state.unit; });
  persistSettings();
  renderAll();
  showToast(`Units: ${state.unit}`);
});

// Smart rep/weight helpers
function getLastPerformance(exId) {
  for (const h of state.workouts) {
    if (h.type !== 'strength') continue;
    const found = (h.exercises || []).find((e) => e.id === exId);
    if (found && found.sets?.length) return found.sets;
  }
  return null;
}

function getBestE1RM(exId) {
  let best = 0;
  for (const h of state.workouts) {
    if (h.type !== 'strength' || (h.docId && h.docId === state.activeSession?.docId)) continue;
    const found = (h.exercises || []).find((e) => e.id === exId);
    if (!found) continue;
    for (const s of found.sets || []) best = Math.max(best, epley(Number(s.w) || 0, Number(s.r) || 0));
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
  document.getElementById('unit-label').textContent = state.unit;
  document.getElementById('weekly-goal-select').value = String(state.weeklyGoal);

  const options = getFilteredRoutines();
  const rec = options[state.recIndex % options.length];
  if (!rec) return;
  document.getElementById('today-rec-title').textContent = rec.name;
  document.getElementById('today-mode-label').textContent = state.feel === 'push' ? 'Push day · bump weight' : state.feel === 'easy' ? 'Light day · -10% load' : 'Up next';
  document.getElementById('start-rec-btn').textContent = state.activeSession ? 'Resume Workout' : 'Start Workout';

  document.getElementById('today-rec-list').innerHTML = (rec.items || []).map((item) => {
    const ex = EX_MAP[item.id];
    if (!ex) return '';
    const t = getTarget(item.id, item.reps);
    const sets = state.feel === 'easy' ? Math.max(1, (Number(item.sets) || 1) - 1) : (Number(item.sets) || 1);
    const label = t.w > 0 ? `${fmtWeight(t.w)} ${state.unit} × ${t.r}` : `${t.r} reps`;
    return `<div><span>${esc(ex.name)}</span><strong class="tabular muted">${sets} × ${label}</strong></div>`;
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
  document.getElementById('feel-note').textContent = feelNotes[state.feel];
  document.querySelectorAll('[data-feel]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.feel === state.feel));
  });
  updateCheckInUI();

  // Weekly strip
  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 6);
  const doneCount = state.workouts.filter((h) => new Date(h.date) >= weekAgo).length;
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
  state.equip = b.dataset.equip;
  state.recIndex = 0;
  persistSettings();
  renderToday();
}));
document.querySelectorAll('[data-feel]').forEach((b) => b.addEventListener('click', () => {
  state.feel = normalizeFeel(b.dataset.feel);
  renderToday();
}));

function updateCheckInUI(checkIns = loadCheckIns()) {
  const streak = getStrongStreak(checkIns);
  const submitBtn = document.getElementById('feel-submit-btn');
  if (submitBtn) submitBtn.textContent = checkIns[dayKey()] ? 'Update check-in' : 'Check in';

  const streakEl = document.getElementById('strong-streak-text');
  if (streakEl) {
    if (streak === 0) streakEl.textContent = '4 Strong days in a row unlocks a secret';
    else if (streak < 4) streakEl.textContent = `Strong streak: ${streak}/4`;
    else streakEl.textContent = `Strong streak: ${streak} days`;
  }

  const puTab = document.getElementById('tab-plusultra');
  if (puTab) puTab.hidden = streak < 4;
}

document.getElementById('feel-submit-btn')?.addEventListener('click', () => {
  const checkIns = loadCheckIns();
  const wasUnlocked = getStrongStreak(checkIns) >= 4;
  const feel = normalizeFeel(state.feel);
  state.feel = feel;
  checkIns[dayKey()] = feel;
  saveCheckIns(checkIns);

  const streak = getStrongStreak(checkIns);
  const feedbackEl = document.getElementById('feel-feedback');
  if (feedbackEl) {
    feedbackEl.hidden = false;
    if (feel === 'push') {
      feedbackEl.textContent = streak >= 4
        ? 'Go beyond! PLUS ULTRA tab unlocked.'
        : `Locked in! Push for extra weight or reps today — strong streak ${streak}/4 toward a secret.`;
    } else {
      feedbackEl.textContent = FEEL_FEEDBACK[feel];
    }
  }

  updateCheckInUI(checkIns);
  if (!wasUnlocked && streak >= 4) {
    renderPlusUltra();
    showToast('PLUS ULTRA unlocked! Check the secret tab.');
  } else if (streak >= 4) {
    renderPlusUltra();
  }
});
document.getElementById('weekly-goal-select').addEventListener('change', (e) => {
  state.weeklyGoal = clampNum(e.target.value, 1, 7, 4);
  persistSettings();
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
        sets: Array.from({ length: count }, () => ({ w: t.w, r: t.r, done: false }))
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

  if (!state.activeSession.exercises.length) {
    wrap.innerHTML = `<div class="card"><p class="muted">No exercises yet. Tap + Add exercise below.</p></div>`;
    return;
  }

  state.activeSession.exercises.forEach((exEntry, exIdx) => {
    const ex = EX_MAP[exEntry.id] || { id: exEntry.id, name: exEntry.id, barbell: false };
    const nextPending = exEntry.sets.find((s) => !s.done) || exEntry.sets[0];
    const card = document.createElement('div');
    card.className = 'ex-card';

    const rows = exEntry.sets.map((s, sIdx) => `
      <div class="set-grid${s.done ? ' set-done' : ''}">
        <span class="tabular muted" style="font-weight:600;text-align:center">${sIdx + 1}</span>
        <input type="number" inputmode="decimal" step="2.5" min="0" value="${fmtWeight(s.w)}" data-ex="${exIdx}" data-set="${sIdx}" data-field="w" class="set-input" aria-label="Weight set ${sIdx + 1}" />
        <input type="number" inputmode="numeric" step="1" min="0" value="${s.r}" data-ex="${exIdx}" data-set="${sIdx}" data-field="r" class="set-input" aria-label="Reps set ${sIdx + 1}" />
        <button type="button" data-toggle-done="${exIdx}:${sIdx}" aria-pressed="${s.done}" aria-label="Mark set ${sIdx + 1} complete" class="check-btn">✓</button>
      </div>
    `).join('');

    card.innerHTML = `
      <div class="ex-card-head">
        <h3>${esc(ex.name)}</h3>
        <div class="btn-row">
          ${ex.barbell ? `<button type="button" data-plate-w="${clampNum(nextPending?.w, 0, 5000, 135)}" data-plate-name="${esc(ex.name)}" class="btn btn-ghost btn-xs open-plate-btn">Plates</button>` : ''}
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

document.getElementById('active-exercises-container').addEventListener('click', (e) => {
  if (!state.activeSession) return;
  const doneBtn = e.target.closest('[data-toggle-done]');
  if (doneBtn) {
    const [exIdx, setIdx] = doneBtn.dataset.toggleDone.split(':').map(Number);
    const ex = state.activeSession.exercises[exIdx];
    const s = ex?.sets[setIdx];
    if (!s) return;
    s.done = !s.done;
    if (s.done) {
      const prevBest = getBestE1RM(ex.id);
      const nowEst = epley(s.w, s.r);
      if (nowEst > prevBest && prevBest > 0) showToast(`New PR! ${fmtWeight(nowEst)} ${state.unit} est. 1RM`);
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
    if (sets && sets.length > 1) { sets.pop(); saveActiveSession(); renderWorkout(); }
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
  if (plateBtn) openPlateCalculator(Number(plateBtn.dataset.plateW), plateBtn.dataset.plateName);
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

function finishFailed(err) {
  // A rejected save was never stored, so the next try starts with a new ID
  if (state.activeSession && err?.code === 'permission-denied') {
    delete state.activeSession.docId;
    delete state.activeSession.finishedAt;
    saveActiveSession();
  }
  reportWriteError(err, OperationType.CREATE, 'workouts');
}

document.getElementById('finish-session-btn').addEventListener('click', async (ev) => {
  if (!state.activeSession) return;
  const completedEx = state.activeSession.exercises
    .map((e) => ({
      id: e.id,
      sets: e.sets
        .filter((s) => s.done && clampNum(s.r, 0, 500, 0) > 0)
        .map(({ w, r }) => ({ w: clampNum(w, 0, 5000, 0), r: Math.round(clampNum(r, 1, 500, 1)) }))
    }))
    .filter((e) => e.sets.length > 0);
  if (!completedEx.length) { showToast('Check off at least one set'); return; }

  const newPrs = [];
  let totalVol = 0, totalSets = 0;
  for (const e of completedEx) {
    const oldBest = getBestE1RM(e.id);
    let sessionBest = 0;
    for (const s of e.sets) { totalSets++; totalVol += s.w * s.r; sessionBest = Math.max(sessionBest, epley(s.w, s.r)); }
    if (sessionBest > oldBest && oldBest > 0) newPrs.push({ name: EX_MAP[e.id]?.name || e.id, val: `${fmtWeight(sessionBest)} ${state.unit}` });
  }

  const name = state.activeSession.name || 'Workout';
  const btn = ev.currentTarget;
  btn.disabled = true;
  try {
    const user = await requireAuthUser();
    const session = state.activeSession;
    if (!session) return;
    session.docId ||= doc(collection(db, 'workouts')).id;
    session.finishedAt ||= new Date().toISOString();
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
      ? newPrs.map((p) => `<div class="badge" style="width:100%;justify-content:space-between;padding:8px 12px"><span>PR · ${esc(p.name)}</span><strong>${p.val}</strong></div>`).join('')
      : '';
    const dlg = document.getElementById('summary-dialog');
    dlg.showModal();
    dlg.addEventListener('close', () => { dlg.returnValue = ''; switchTab('today'); }, { once: true });
  } catch (err) {
    finishFailed(err);
  } finally {
    btn.disabled = false;
  }
});

// Exercise Picker
const pickerDlg = document.getElementById('exercise-picker-dialog');
let pickerMuscle = 'All';
function renderPickerList() {
  const q = document.getElementById('picker-search').value.trim().toLowerCase();
  const filtered = EXERCISES.filter((ex) => (pickerMuscle === 'All' || ex.muscle === pickerMuscle) && (!q || ex.name.toLowerCase().includes(q) || ex.muscle.toLowerCase().includes(q)));
  document.getElementById('picker-list').innerHTML = filtered.length ? filtered.map((ex) => `
    <button type="button" data-pick-ex="${esc(ex.id)}">
      <div><strong>${esc(ex.name)}</strong><div class="muted">${esc(ex.muscle)}</div></div>
      <span style="color:var(--primary);font-weight:600;font-size:12px">+ Add</span>
    </button>
  `).join('') : `<p class="muted" style="padding:12px 0;text-align:center">No matching exercises.</p>`;
}
document.getElementById('open-exercise-picker').addEventListener('click', () => {
  document.getElementById('picker-filters').innerHTML = ['All', ...MUSCLES].map((m) => `<button type="button" data-pf="${esc(m)}" aria-pressed="${m === pickerMuscle}" class="filter-chip">${esc(m)}</button>`).join('');
  renderPickerList();
  pickerDlg.showModal();
});
document.getElementById('picker-filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pf]');
  if (!b) return;
  pickerMuscle = b.dataset.pf;
  document.querySelectorAll('[data-pf]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.pf === pickerMuscle)));
  renderPickerList();
});
document.getElementById('picker-search').addEventListener('input', renderPickerList);
document.getElementById('picker-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick-ex]');
  if (!b || !state.activeSession) return;
  const t = getTarget(b.dataset.pickEx, 8);
  state.activeSession.exercises.push({ id: b.dataset.pickEx, sets: [{ w: t.w, r: t.r, done: false }, { w: t.w, r: t.r, done: false }, { w: t.w, r: t.r, done: false }] });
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
const PLAN_CATEGORIES = ['All', 'Custom', 'PPL', '5/3/1', 'GZCLP', 'Marathon', 'Home'];
function renderPlans() {
  document.getElementById('plans-filter-row').innerHTML = PLAN_CATEGORIES.map((c) => `
    <button type="button" data-plan-cat="${c}" aria-pressed="${c === state.planCategory}" class="filter-chip">${c}</button>
  `).join('');

  const list = getAllRoutines().filter((r) => {
    if (state.planCategory === 'All') return true;
    if (state.planCategory === 'Custom') return Boolean(r.isCustom);
    return r.category === state.planCategory;
  });

  document.getElementById('plans-grid').innerHTML = list.length ? list.map((r) => `
    <div class="card plan-card">
      <div class="stack-sm">
        <div class="row-between">
          <h3>${esc(r.name)}</h3>
          <span class="badge">${r.isCustom ? 'Custom' : esc(r.tag || 'Plan')}</span>
        </div>
        <ul class="plan-list">
          ${(Array.isArray(r.items) ? r.items : []).slice(0, 5).map((it) => `<li><span>${esc(EX_MAP[it.id]?.name || it.id)}</span><span class="tabular">${Number(it.sets) || 0}×${Number(it.reps) || 0}</span></li>`).join('')}
        </ul>
      </div>
      <div class="row-between" style="border-top:1px solid var(--border);padding-top:10px">
        ${r.isCustom ? `<button type="button" data-del-routine="${esc(r.docId)}" class="btn btn-ghost btn-xs btn-danger-hover">Delete</button>` : '<span></span>'}
        <button type="button" data-start-routine="${esc(r.id)}" class="btn btn-primary btn-sm">Start</button>
      </div>
    </div>
  `).join('') : `<div class="card"><p class="muted">No routines here yet.</p></div>`;
}

document.getElementById('plans-filter-row').addEventListener('click', (e) => {
  const b = e.target.closest('[data-plan-cat]');
  if (!b) return;
  state.planCategory = b.dataset.planCat;
  renderPlans();
});
document.getElementById('plans-grid').addEventListener('click', async (e) => {
  const sBtn = e.target.closest('[data-start-routine]');
  if (sBtn) {
    const r = getAllRoutines().find((x) => x.id === sBtn.dataset.startRoutine);
    if (r) startSession(r);
    return;
  }
  const dBtn = e.target.closest('[data-del-routine]');
  if (dBtn && confirmTap(dBtn)) {
    try {
      await deleteDoc(doc(db, 'routines', dBtn.dataset.delRoutine));
      showToast('Routine deleted');
    } catch (err) {
      reportWriteError(err, OperationType.DELETE, `routines/${dBtn.dataset.delRoutine}`);
    }
  }
});

const routineDlg = document.getElementById('routine-dialog');
document.getElementById('open-routine-builder').addEventListener('click', () => {
  document.getElementById('routine-ex-checklist').innerHTML = EXERCISES.map((ex) => `
    <label class="check-item"><input type="checkbox" value="${ex.id}" /> <span>${esc(ex.name)}</span></label>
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
  document.getElementById('target-cal-input').value = String(state.calorieTarget);
  document.getElementById('target-pro-input').value = String(state.proteinTarget);
  const targetCEl = document.getElementById('target-c-input');
  const targetFEl = document.getElementById('target-f-input');
  if (targetCEl) targetCEl.value = String(state.carbsTarget);
  if (targetFEl) targetFEl.value = String(state.fatTarget);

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
        <div class="muted tabular">${mCal} cal · ${mPro}g P · ${mCarb}g C · ${mFat}g F</div>
      </div>
      <button type="button" data-del-meal="${esc(m.docId)}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
    </div>`;
  }).join('') : `<div><span class="muted">Nothing logged for ${esc(state.selectedDay)}.</span></div>`;

  const todayLocal = dayKey();
  const days = [...new Set(state.nutritionLogs.map((m) => m.day))].filter((d) => d && d !== todayLocal).sort().reverse().slice(0, 7);
  document.getElementById('nutrition-history').innerHTML = days.length ? days.map((d) => {
    const dm = state.nutritionLogs.filter((m) => m.day === d);
    const dCal = Math.round(dm.reduce((s, m) => s + clampNum(m.calories, 0, 15000, 0), 0));
    const dPro = Math.round(dm.reduce((s, m) => s + clampNum(m.protein, 0, 1000, 0), 0));
    return `<button type="button" class="history-row-btn" data-jump-day="${esc(d)}"><strong>${esc(d)}</strong><span class="muted tabular">${dCal.toLocaleString()} cal · ${dPro}g protein</span></button>`;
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
  try {
    const user = await requireAuthUser();
    await addEntry('nutritionLogs', {
      ownerId: user.uid,
      day: state.selectedDay,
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

document.getElementById('meal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('[type="submit"]');
  if (btn.disabled) return;
  btn.disabled = true;
  const ok = await saveMeal({
    label: document.getElementById('meal-label').value,
    calories: document.getElementById('meal-cal').value,
    protein: document.getElementById('meal-p').value,
    carbs: document.getElementById('meal-c')?.value,
    fat: document.getElementById('meal-f')?.value
  });
  btn.disabled = false;
  if (ok) form.reset();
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
    await deleteDoc(doc(db, 'nutritionLogs', b.dataset.delMeal));
    showToast('Removed');
  } catch (err) {
    reportWriteError(err, OperationType.DELETE, `nutritionLogs/${b.dataset.delMeal}`);
  }
});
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
    state.calorieTarget = nextCal;
    state.proteinTarget = nextPro;
    state.carbsTarget = nextCarbs;
    state.fatTarget = nextFat;
    const saved = await persistSettings();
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
  const ids = Array.from(new Set(sHist.flatMap((h) => (h.exercises || []).map((e) => e.id))));
  const prev = sel.value;
  sel.innerHTML = ids.length ? ids.map((id) => `<option value="${esc(id)}">${esc(EX_MAP[id]?.name || id)}</option>`).join('') : `<option value="">No lifts yet</option>`;
  if (ids.includes(prev)) sel.value = prev;
  drawE1RMChart(sel.value);

  document.getElementById('history-list').innerHTML = state.workouts.length ? state.workouts.slice(0, 15).map((h) => {
    const d = fmtShortDate(h.date);
    const summary = h.type === 'strength' ? `${(h.exercises || []).length} exercises` : 'Cardio';
    return `<div><div><strong>${esc(h.name)}</strong><div class="muted">${summary}</div></div><span class="muted tabular">${esc(d)}</span></div>`;
  }).join('') : `<div><span class="muted">No workouts logged yet.</span></div>`;
}

function drawE1RMChart(exId) {
  const wrap = document.getElementById('e1rm-chart-wrap');
  if (!exId) { wrap.innerHTML = `<p class="muted" style="padding:22px 0;text-align:center">Log lifts to see your strength trend.</p>`; return; }
  const pts = [];
  for (const h of [...state.workouts].reverse()) {
    if (h.type !== 'strength') continue;
    const found = (h.exercises || []).find((e) => e.id === exId);
    if (!found?.sets?.length) continue;
    const best = Math.max(...found.sets.map((s) => epley(s.w, s.r)));
    if (best > 0) pts.push({ date: fmtShortDate(h.date), val: fmtWeight(best) });
  }
  if (!pts.length) { wrap.innerHTML = `<p class="muted" style="padding:22px 0;text-align:center">No sets yet for this lift.</p>`; return; }
  const w = 420, h = 170, padL = 38, padR = 18, padT = 22, padB = 26;
  const minV = Math.min(...pts.map((p) => p.val)) * 0.94, maxV = Math.max(...pts.map((p) => p.val)) * 1.04;
  const span = Math.max(10, maxV - minV);
  const xStep = pts.length > 1 ? (w - padL - padR) / (pts.length - 1) : 0;
  const coords = pts.map((p, i) => ({ x: pts.length > 1 ? padL + i * xStep : w / 2, y: padT + (1 - (p.val - minV) / span) * (h - padT - padB), ...p }));
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const stride = coords.length > 6 ? 2 : 1;
  wrap.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">
      <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="var(--border)" stroke-dasharray="3 3" />
      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="var(--border)" />
      <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="12" fill="var(--muted-foreground)">${Math.round(maxV)}</text>
      <text x="${padL - 6}" y="${h - padB + 4}" text-anchor="end" font-size="12" fill="var(--muted-foreground)">${Math.round(minV)}</text>
      ${coords.length > 1 ? `<path d="${pathD}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${coords.map((c, i) => `<circle cx="${c.x}" cy="${c.y}" r="4.5" fill="var(--card)" stroke="var(--primary)" stroke-width="2.5" /><text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--foreground)">${Math.round(c.val)}</text>${i % stride === 0 || i === coords.length - 1 ? `<text x="${c.x}" y="${h - 7}" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">${esc(c.date)}</text>` : ''}`).join('')}
    </svg>`;
}
document.getElementById('chart-exercise-select').addEventListener('change', (e) => drawE1RMChart(e.target.value));

document.getElementById('export-csv-btn').addEventListener('click', () => {
  if (!state.workouts.length) { showToast('No workouts to export'); return; }
  const rows = ['date,workout,type,exercise,weight_lb,reps'];
  for (const h of state.workouts) {
    if (h.type === 'cardio') {
      rows.push([h.date, h.name, 'cardio', '', 0, 0].map(csvCell).join(','));
    } else {
      for (const e of h.exercises || []) {
        for (const s of e.sets || []) {
          rows.push([h.date, h.name, 'strength', EX_MAP[e.id]?.name || e.id, Number(s.w) || 0, Number(s.r) || 0].map(csvCell).join(','));
        }
      }
    }
  }
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'kinetik-workouts.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Exported CSV');
});

document.getElementById('delete-account-btn').addEventListener('click', async (ev) => {
  const user = auth.currentUser;
  if (!user) { showToast('Sign in first'); return; }
  if (!confirmTap(ev.currentTarget)) return;
  try {
    const uid = user.uid;
    for (const col of ['workouts', 'routines', 'nutritionLogs']) {
      const snap = await getDocs(query(collection(db, col), where('ownerId', '==', uid)));
      await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, col, d.id))));
    }
    await deleteDoc(doc(db, 'userSettings', uid)).catch(() => {});
    await deleteUser(user);
    state.workouts = [];
    state.customRoutines = [];
    state.nutritionLogs = [];
    state.activeSession = null;
    saveActiveSession();
    renderAll();
    switchTab('today');
    showToast('Account deleted');
  } catch (err) {
    showToast(err?.code === 'auth/requires-recent-login' ? 'Sign out and back in to delete' : 'Could not delete account');
  }
});

// ============== PLUS ULTRA ==============
function renderPlusUltra() {
  const streak = getStrongStreak();
  const badge = document.getElementById('pu-streak-badge');
  if (badge) badge.textContent = `${streak}-day Strong streak`;

  const finishersWrap = document.getElementById('pu-finishers-list');
  if (finishersWrap) {
    const doneMap = loadPuDone();
    const todayDone = new Set(doneMap[dayKey()] || []);
    finishersWrap.innerHTML = PU_FINISHERS.map((f) => {
      const done = todayDone.has(f.id);
      return `
        <div class="pu-finisher-row${done ? ' done' : ''}">
          <div class="pu-finisher-info">
            <div class="pu-finisher-title">${esc(f.title)}</div>
            <div class="pu-finisher-detail">${esc(f.desc)}</div>
          </div>
          <button type="button" data-pu-finisher="${esc(f.id)}" aria-pressed="${done}" aria-label="Mark ${esc(f.title)} complete" class="pu-check-btn">✓</button>
        </div>
      `;
    }).join('');
  }

  const peaksWrap = document.getElementById('pu-peaks-list');
  if (peaksWrap) {
    const ids = Array.from(new Set(
      state.workouts
        .filter((h) => h.type === 'strength')
        .flatMap((h) => (h.exercises || []).map((e) => e.id))
    ));
    const peaks = ids
      .map((id) => ({ id, name: EX_MAP[id]?.name || id, best: getBestE1RM(id) }))
      .filter((p) => p.best > 0)
      .sort((a, b) => b.best - a.best)
      .slice(0, 4);

    peaksWrap.innerHTML = peaks.length
      ? peaks.map((p) => `<div class="pu-peak-row"><strong>${esc(p.name)}</strong><span class="pu-peak-val">${fmtWeight(p.best)} ${state.unit} est. 1RM</span></div>`).join('')
      : `<div class="pu-empty">Log strength sets to track your peak lifts here.</div>`;
  }
}

document.getElementById('pu-finishers-list')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pu-finisher]');
  if (!btn) return;
  const id = btn.dataset.puFinisher;
  if (!PU_FINISHERS.some((f) => f.id === id)) return;
  const today = dayKey();
  const doneMap = loadPuDone();
  const set = new Set(doneMap[today] || []);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  doneMap[today] = Array.from(set);
  savePuDone(doneMap);
  renderPlusUltra();
});

function renderAll() {
  document.querySelectorAll('.unit-txt').forEach((el) => { el.textContent = state.unit; });
  const checkIns = loadCheckIns();
  const unlocked = getStrongStreak(checkIns) >= 4;
  const puTab = document.getElementById('tab-plusultra');
  const fellBack = Boolean(puTab && !unlocked && puTab.getAttribute('aria-selected') === 'true');
  if (puTab) puTab.hidden = !unlocked;
  if (fellBack) switchTab('today');
  else renderToday();
  renderPlans();
  renderFood();
  renderProgress();
  if (unlocked) renderPlusUltra();
}

renderAll();
