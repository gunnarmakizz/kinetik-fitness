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
import { EXERCISES, EX_MAP, MUSCLES, PATTERNS, BUILT_IN_ROUTINES } from './data.js';

// Guard 127.0.0.1 -> localhost for Google Sign-In
normalizeLocalhostRedirect();

// Register PWA Service Worker with automatic update notification
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) {
            showToast('Update ready — reload to get the latest Kinetik');
          }
        });
      });
    }).catch(() => {});
  });
}

// One-tap PWA Install App prompt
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

if (installBtn && !isStandalone && isIOS) {
  installBtn.hidden = false;
}

installBtn?.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === 'accepted') installBtn.hidden = true;
  } else if (isIOS) {
    showToast('Tap Share → "Add to Home Screen" to install Kinetik');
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

// Local-timezone YYYY-MM-DD key so late-night logs land on the right day
const dayKey = (d = new Date()) => new Date(d).toLocaleDateString('en-CA');
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function confirmTap(btn) {
  if (btn.dataset.armed) {
    delete btn.dataset.armed;
    btn.textContent = btn.dataset.label;
    return true;
  }
  btn.dataset.armed = '1';
  btn.dataset.label = btn.textContent.trim();
  btn.textContent = 'Tap again';
  setTimeout(() => {
    if (btn.dataset.armed) {
      delete btn.dataset.armed;
      btn.textContent = btn.dataset.label;
    }
  }, 3000);
  return false;
}

// App State (personal data is strictly synced from Firestore when authenticated)
const state = {
  user: null,
  unit: 'lb',
  weeklyGoal: 4,
  equip: 'gym',
  planCategory: 'All',
  readiness: { sleep: 3, energy: 2, soreness: 2 },
  soundOn: true,
  recIndex: 0,
  customRoutines: [],
  workouts: [],
  nutritionLogs: [],
  selectedDay: dayKey(),
  settings: {
    bodyWeightLb: 175,
    macroGoal: 'maintain',
    calorieTarget: 2400,
    proteinTarget: 165,
    carbsTarget: 260,
    fatTarget: 75,
    weightHistory: []
  },
  activeSession: null
};

let unsubs = [];
let sessionTick = null;
let restTick = null;
let restRemaining = 90;
let restRunning = false;

// Helpers
const fmtWeight = (w) => {
  const n = Number(w) || 0;
  return state.unit === 'kg' ? Math.round(n * 0.453592 * 2) / 2 : Math.round(n * 2) / 2;
};
const toBaseLb = (val) => state.unit === 'kg' ? Math.round(val / 0.453592 * 2) / 2 : val;
const epley = (w, r) => (r <= 1 ? w : Math.round(w * (1 + r / 30)));
const fmtTime = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const roundToInc = (val, inc) => inc > 0 ? Math.round(val / inc) * inc : Math.round(val);
const getAllRoutines = () => [...state.customRoutines, ...BUILT_IN_ROUTINES];

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// Ensure signed in before any Firestore write
async function requireAuthUser() {
  if (auth.currentUser) return auth.currentUser;
  showToast('Please sign in with Google to save your data');
  const user = await signInWithGoogle();
  if (!user) throw new Error('Sign-in cancelled');
  return user;
}

// ============== Theme Toggle ==============
document.getElementById('theme-toggle').addEventListener('click', () => {
  const root = document.documentElement;
  const isDark = root.getAttribute('data-theme') === 'dark' ||
    (!root.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.setAttribute('data-theme', isDark ? 'light' : 'dark');
});

// ============== Auth Lifecycle & Scoped Firestore Listeners ==============
function clearListeners() {
  unsubs.forEach((u) => u?.());
  unsubs = [];
}

onAuthStateChanged(auth, (user) => {
  clearListeners();
  state.user = user;
  const authBtn = document.getElementById('auth-btn');
  const syncText = document.getElementById('sync-status-text');

  if (!user) {
    authBtn.textContent = 'Sign in with Google';
    syncText.textContent = 'Sign in with Google to sync your training, routines, and macros across devices.';
    state.workouts = [];
    state.customRoutines = [];
    state.nutritionLogs = [];
    renderAll();
    return;
  }

  authBtn.textContent = `Sign out (${user.displayName?.split(' ')[0] || 'Account'})`;
  syncText.textContent = `Cloud sync active for ${user.email || 'your account'}.`;

  // Workouts listener
  const qWorkouts = query(
    collection(db, 'workouts'),
    where('ownerId', '==', user.uid),
    orderBy('date', 'desc')
  );
  unsubs.push(onSnapshot(qWorkouts, (snap) => {
    state.workouts = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
    renderAll();
  }, (err) => {
    // Fallback without orderBy if composite index is still building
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

  // Custom routines listener
  const qRoutines = query(collection(db, 'routines'), where('ownerId', '==', user.uid));
  unsubs.push(onSnapshot(qRoutines, (snap) => {
    state.customRoutines = snap.docs.map((d) => ({ id: d.id, docId: d.id, isCustom: true, ...d.data() }));
    renderPlans();
    renderToday();
  }, (err) => handleFirestoreError(err, OperationType.LIST, 'routines')));

  // Nutrition logs listener
  const qNut = query(collection(db, 'nutritionLogs'), where('ownerId', '==', user.uid));
  unsubs.push(onSnapshot(qNut, (snap) => {
    state.nutritionLogs = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
    renderNutrition();
    renderToday();
  }, (err) => handleFirestoreError(err, OperationType.LIST, 'nutritionLogs')));

  // User settings listener
  unsubs.push(onSnapshot(doc(db, 'userSettings', user.uid), (snap) => {
    if (snap.exists()) {
      const d = snap.data();
      state.unit = d.unit || 'lb';
      state.weeklyGoal = Number(d.weeklyGoal) || 4;
      state.equip = d.equip || 'gym';
      state.settings = {
        bodyWeightLb: d.bodyWeightLb ?? 175,
        macroGoal: d.macroGoal || 'maintain',
        calorieTarget: d.calorieTarget ?? 2400,
        proteinTarget: d.proteinTarget ?? 165,
        carbsTarget: d.carbsTarget ?? 260,
        fatTarget: d.fatTarget ?? 75,
        weightHistory: Array.isArray(d.weightHistory) ? d.weightHistory : []
      };
      renderAll();
    }
  }, (err) => handleFirestoreError(err, OperationType.GET, `userSettings/${user.uid}`)));
});

document.getElementById('auth-btn').addEventListener('click', async () => {
  try {
    if (auth.currentUser) {
      await signOut(auth);
      showToast('Signed out');
    } else {
      await signInWithGoogle();
      showToast('Signed in and synced!');
    }
  } catch (err) {
    showToast('Sign-in was cancelled or blocked');
  }
});

async function persistSettings(patch = {}) {
  if (patch.unit) state.unit = patch.unit;
  if (patch.weeklyGoal) state.weeklyGoal = patch.weeklyGoal;
  if (patch.equip) state.equip = patch.equip;
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    await setDoc(doc(db, 'userSettings', uid), {
      ownerId: uid,
      unit: state.unit,
      weeklyGoal: Number(state.weeklyGoal),
      equip: state.equip,
      bodyWeightLb: Number(state.settings.bodyWeightLb),
      macroGoal: state.settings.macroGoal,
      calorieTarget: Number(state.settings.calorieTarget),
      proteinTarget: Number(state.settings.proteinTarget),
      carbsTarget: Number(state.settings.carbsTarget),
      fatTarget: Number(state.settings.fatTarget),
      weightHistory: state.settings.weightHistory.slice(-30),
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userSettings/${uid}`);
  }
}

// ============== Readiness & Smart Targets ==============
function getReadinessInfo() {
  const { sleep, energy, soreness } = state.readiness;
  const sum = sleep + energy + soreness;
  const score = Math.round(((sum - 3) / 6) * 58 + 40);
  if (score >= 76) return { score, mode: 'Push Day', color: 'var(--success-text)', factor: 1.0, addInc: true, delta: state.unit === 'kg' ? '+1–2.5 kg target' : '+2.5–5 lb target', note: 'Recovery looks strong — nudge top sets up slightly or add 1 rep.' };
  if (score >= 56) return { score, mode: 'Steady Day', color: 'var(--primary)', factor: 1.0, addInc: false, delta: 'Match baseline', note: 'Maintain your baseline weights with crisp technique (1–2 RIR).' };
  return { score, mode: 'Recovery Day', color: 'var(--warning-text)', factor: 0.9, addInc: false, delta: '-10% load · -1 set', note: 'Dialing intensity down today keeps momentum alive without overtraining.' };
}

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
    if (h.type !== 'strength') continue;
    const found = (h.exercises || []).find((e) => e.id === exId);
    if (!found) continue;
    for (const s of found.sets || []) {
      best = Math.max(best, epley(Number(s.w) || 0, Number(s.r) || 0));
    }
  }
  return best;
}

function getSmartTarget(exId, defaultReps = 8) {
  const ex = EX_MAP[exId] || { inc: 5, barbell: false, equip: 'gym' };
  const last = getLastPerformance(exId);
  const rInfo = getReadinessInfo();
  if (!last) {
    const starterLb = ex.barbell
      ? (ex.id === 'squat' || ex.id === 'deadlift' ? 135 : ex.id === 'rdl' ? 135 : ex.id === 'bench' ? 115 : ex.id === 'row' ? 95 : 75)
      : (ex.equip === 'bw' ? 0 : 25);
    return { w: starterLb, r: defaultReps, label: starterLb > 0 ? `${fmtWeight(starterLb)} ${state.unit} × ${defaultReps}` : `${defaultReps} reps` };
  }
  const bestSet = last.reduce((a, b) => (epley(b.w, b.r) > epley(a.w, a.r) ? b : a), last[0]);
  let nextW = Number(bestSet.w) || 0;
  let nextR = Number(bestSet.r) || defaultReps;
  if (rInfo.addInc && ex.inc > 0 && nextW > 0) nextW += ex.inc;
  else if (rInfo.addInc && nextW === 0) nextR += 1;
  else if (rInfo.factor < 1 && nextW > 0) nextW = roundToInc(nextW * rInfo.factor, Math.max(2.5, ex.inc || 5));
  return { w: nextW, r: nextR, label: nextW > 0 ? `${fmtWeight(nextW)} ${state.unit} × ${nextR}` : `${nextR} reps` };
}

// ============== Tabs ==============
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
function switchTab(tabId) {
  tabs.forEach((t) => {
    const active = t.dataset.tab === tabId;
    t.setAttribute('aria-selected', String(active));
    document.getElementById('panel-' + t.dataset.tab).hidden = !active;
  });
  if (tabId === 'today') renderToday();
  if (tabId === 'train') renderTrain();
  if (tabId === 'plans') renderPlans();
  if (tabId === 'nutrition') renderNutrition();
  if (tabId === 'progress') renderProgress();
}

tabs.forEach((tab, idx) => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  tab.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
    if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
    if (next >= 0) {
      e.preventDefault();
      tabs[next].focus();
      switchTab(tabs[next].dataset.tab);
    }
  });
});

document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
});

// Unit Toggle
document.getElementById('unit-toggle').addEventListener('click', () => {
  state.unit = state.unit === 'lb' ? 'kg' : 'lb';
  persistSettings({ unit: state.unit });
  document.getElementById('unit-label').textContent = state.unit;
  document.querySelectorAll('.unit-txt').forEach((el) => { el.textContent = state.unit; });
  renderAll();
  showToast(`Units set to ${state.unit}`);
});

// ============== Today ==============
function getFilteredRoutines() {
  const all = getAllRoutines();
  const match = all.filter((r) => r.equip === state.equip);
  return match.length ? match : all;
}

function renderToday() {
  document.getElementById('unit-label').textContent = state.unit;
  document.getElementById('weekly-goal-select').value = String(state.weeklyGoal);

  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 6);
  const doneCount = state.workouts.filter((h) => new Date(h.date) >= weekAgo).length;
  const pct = Math.min(1, doneCount / Math.max(1, state.weeklyGoal));
  const arc = document.getElementById('week-ring-arc');
  arc.style.strokeDashoffset = String(201.06 * (1 - pct));
  arc.style.stroke = pct >= 1 ? 'var(--success)' : 'var(--primary)';
  document.getElementById('week-ring-text').textContent = `${doneCount}/${state.weeklyGoal}`;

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
    el.title = trained ? `Trained ${key}` : `Rest day ${key}`;
    strip.appendChild(el);
  }

  const rInfo = getReadinessInfo();
  document.getElementById('readiness-score').textContent = String(rInfo.score);
  const modeLabel = document.getElementById('readiness-mode-label');
  modeLabel.textContent = rInfo.mode;
  modeLabel.style.color = rInfo.color;
  document.getElementById('readiness-delta').textContent = rInfo.delta;
  ['sleep', 'energy', 'soreness'].forEach((g) => {
    document.querySelectorAll(`[data-readiness-group="${g}"] button`).forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.val) === state.readiness[g]));
    });
  });

  document.querySelectorAll('[data-equip]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.equip === state.equip));
  });

  const options = getFilteredRoutines();
  const rec = options[state.recIndex % options.length];
  document.getElementById('today-rec-title').textContent = rec.name;
  document.getElementById('today-rec-duration').textContent = `~${rec.estMin || 45} min`;
  document.getElementById('today-rec-badge').textContent = `${rec.tag || 'Plan'} · ${rInfo.mode}`;
  document.getElementById('today-rec-note').textContent = rInfo.note;

  document.getElementById('today-rec-exercises').innerHTML = rec.items.map((item) => {
    const ex = EX_MAP[item.id];
    if (!ex) return '';
    const t = getSmartTarget(item.id, item.reps);
    const sets = rInfo.factor < 1 ? Math.max(1, item.sets - 1) : item.sets;
    return `<div class="ex-preview-card">
      <div class="row-between"><strong>${ex.name}</strong><span class="muted">${ex.muscle}</span></div>
      <div class="muted tabular">${sets} sets · target <strong style="color:var(--foreground)">${t.label}</strong></div>
    </div>`;
  }).join('');

  // Nutrition snapshot
  const todayKey = dayKey();
  const meals = state.nutritionLogs.filter((m) => m.day === todayKey);
  const totCal = meals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
  const totP = meals.reduce((s, m) => s + (Number(m.protein) || 0), 0);
  const calPct = Math.min(100, Math.round((totCal / Math.max(1, state.settings.calorieTarget)) * 100));
  const pPct = Math.min(100, Math.round((totP / Math.max(1, state.settings.proteinTarget)) * 100));
  document.getElementById('today-macro-summary').innerHTML = `
    <div class="stack-sm">
      <div class="row-between"><span class="muted">Calories</span><strong class="tabular">${totCal} / ${state.settings.calorieTarget}</strong></div>
      <div class="bar-track"><div class="bar-fill" style="width:${calPct}%;background:var(--primary)"></div></div>
      <div class="row-between"><span class="muted">Protein</span><strong class="tabular">${totP}g / ${state.settings.proteinTarget}g</strong></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pPct}%;background:var(--success)"></div></div>
    </div>
  `;

  // Recent list
  const recentEl = document.getElementById('today-recent-list');
  if (!state.workouts.length) {
    recentEl.innerHTML = `<div><span class="muted">${state.user ? 'Complete your first workout to track momentum.' : 'Sign in with Google to view your saved history.'}</span></div>`;
  } else {
    recentEl.innerHTML = state.workouts.slice(0, 4).map((h) => {
      const days = Math.max(0, Math.floor((Date.now() - new Date(h.date).getTime()) / 86400000));
      const when = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days}d ago`;
      const vol = h.type === 'strength'
        ? (h.exercises || []).reduce((s, e) => s + (e.sets || []).reduce((s2, st) => s2 + st.w * st.r, 0), 0)
        : 0;
      return `<div>
        <div><strong>${esc(h.name)}</strong><div class="muted">${when} · ${Math.round((h.durationSec || 0) / 60)} min</div></div>
        <span class="badge tabular">${h.type === 'strength' ? `${Math.round(fmtWeight(vol)).toLocaleString()} ${state.unit}` : 'Cardio'}</span>
      </div>`;
    }).join('');
  }

  document.getElementById('live-dot').hidden = !state.activeSession;
  const headerCta = document.getElementById('header-start-btn');
  if (headerCta) headerCta.textContent = state.activeSession ? 'Resume Workout' : 'Start Workout';
}

document.getElementById('weekly-goal-select').addEventListener('change', (e) => {
  state.weeklyGoal = Number(e.target.value);
  persistSettings({ weeklyGoal: state.weeklyGoal });
  renderToday();
});

document.querySelectorAll('[data-readiness-group]').forEach((group) => {
  const key = group.dataset.readinessGroup;
  group.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-val]');
    if (!btn) return;
    state.readiness[key] = Number(btn.dataset.val);
    renderToday();
  });
});

document.querySelectorAll('[data-equip]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.equip = btn.dataset.equip;
    state.recIndex = 0;
    persistSettings({ equip: state.equip });
    renderToday();
  });
});

document.getElementById('swap-plan-btn').addEventListener('click', () => { state.recIndex++; renderToday(); });
document.getElementById('start-rec-btn').addEventListener('click', () => {
  const options = getFilteredRoutines();
  startSessionFromRoutine(options[state.recIndex % options.length]);
});
document.getElementById('header-start-btn').addEventListener('click', () => {
  if (state.activeSession) switchTab('train');
  else {
    const options = getFilteredRoutines();
    startSessionFromRoutine(options[state.recIndex % options.length]);
  }
});

// 1-tap cardio save (Firestore)
document.querySelectorAll('.quick-cardio-btn, [data-cardio]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const name = btn.dataset.cardio;
    const mins = Number(btn.dataset.mins);
    try {
      const user = await requireAuthUser();
      await addDoc(collection(db, 'workouts'), {
        ownerId: user.uid,
        name,
        date: new Date().toISOString(),
        durationSec: mins * 60,
        type: 'cardio',
        exercises: []
      });
      showToast(`Saved ${name} (${mins} min)`);
    } catch (err) {
      if (err?.message?.includes('Firestore') || err?.code?.includes('permission')) {
        handleFirestoreError(err, OperationType.CREATE, 'workouts');
      }
    }
  });
});

// ============== Live Workout Logger & Rest Timer ==============
function playChime() {
  if (!state.soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch (e) {}
}

function updateRestUI() {
  document.getElementById('rest-countdown').textContent = fmtTime(restRemaining);
  document.getElementById('rest-toggle').textContent = restRunning ? 'Pause' : 'Start';
  document.getElementById('rest-state-label').textContent = restRunning ? 'Resting...' : (restRemaining === 0 ? 'Go!' : 'Ready');
}

function startRestTimer(seconds) {
  if (typeof seconds === 'number') restRemaining = seconds;
  if (restRemaining <= 0) restRemaining = 90;
  clearInterval(restTick);
  restRunning = true;
  let endsAt = Date.now() + restRemaining * 1000;
  let shown = restRemaining;
  updateRestUI();
  restTick = setInterval(() => {
    endsAt += (restRemaining - shown) * 1000; // account for +/-15s taps
    restRemaining = shown = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    if (restRemaining <= 0) {
      restRemaining = 0;
      restRunning = false;
      clearInterval(restTick);
      playChime();
      showToast('Rest complete — next set!');
    }
    updateRestUI();
  }, 500);
}

function pauseRestTimer() {
  clearInterval(restTick);
  restRunning = false;
  updateRestUI();
}

document.querySelectorAll('.rest-preset').forEach((b) => b.addEventListener('click', () => startRestTimer(Number(b.dataset.restPreset))));
document.getElementById('rest-minus').addEventListener('click', () => { restRemaining = Math.max(0, restRemaining - 15); updateRestUI(); });
document.getElementById('rest-plus').addEventListener('click', () => { restRemaining += 15; updateRestUI(); });
document.getElementById('rest-toggle').addEventListener('click', () => { if (restRunning) pauseRestTimer(); else startRestTimer(); });
document.getElementById('sound-toggle-btn').addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  document.getElementById('sound-status').textContent = state.soundOn ? 'On' : 'Off';
});

function startSessionFromRoutine(routine) {
  const rInfo = getReadinessInfo();
  state.activeSession = {
    name: routine.name,
    startedAt: Date.now(),
    exercises: routine.items.map((item) => {
      const t = getSmartTarget(item.id, item.reps);
      const count = rInfo.factor < 1 ? Math.max(1, item.sets - 1) : item.sets;
      return { id: item.id, sets: Array.from({ length: count }, () => ({ w: t.w, r: t.r, rir: 2, done: false })) };
    })
  };
  switchTab('train');
  showToast(`Started ${routine.name}`);
}

function startSessionClock() {
  clearInterval(sessionTick);
  const tick = () => {
    if (!state.activeSession) return;
    document.getElementById('session-timer').textContent = fmtTime(Math.floor((Date.now() - state.activeSession.startedAt) / 1000));
  };
  tick();
  sessionTick = setInterval(tick, 1000);
}

function updateSessionMetrics() {
  if (!state.activeSession) return;
  let vol = 0, doneSets = 0, totalSets = 0;
  for (const e of state.activeSession.exercises) {
    for (const s of e.sets) {
      totalSets++;
      if (s.done) { doneSets++; vol += (Number(s.w) || 0) * (Number(s.r) || 0); }
    }
  }
  document.getElementById('session-volume').textContent = `${Math.round(fmtWeight(vol)).toLocaleString()} ${state.unit}`;
  document.getElementById('session-sets-count').textContent = `${doneSets} / ${totalSets}`;
}

function setTrainEmpty(empty) {
  const panel = document.getElementById('panel-train');
  let note = document.getElementById('train-empty');
  if (!note) {
    note = document.createElement('div');
    note.id = 'train-empty';
    note.className = 'card train-empty-card stack';
    note.innerHTML = `
      <div>
        <h3>No workout running</h3>
        <p class="muted" style="margin-top:4px">Start your recommended session for today or choose a structured plan.</p>
      </div>
      <div class="btn-row wrap" style="justify-content:center">
        <button id="empty-start-btn" type="button" class="btn btn-primary btn-sm">Start Workout</button>
        <button id="empty-plans-btn" type="button" class="btn btn-ghost btn-sm">Browse Plans</button>
      </div>
    `;
    panel.appendChild(note);
    note.querySelector('#empty-start-btn').addEventListener('click', () => {
      const options = getFilteredRoutines();
      startSessionFromRoutine(options[state.recIndex % options.length]);
    });
    note.querySelector('#empty-plans-btn').addEventListener('click', () => switchTab('plans'));
  }
  [...panel.children].forEach((c) => {
    c.hidden = c === note ? !empty : empty;
  });
}

function renderTrain() {
  if (!state.activeSession) {
    setTrainEmpty(true);
    return;
  }
  setTrainEmpty(false);
  document.getElementById('active-session-title').textContent = state.activeSession.name;
  document.getElementById('live-dot').hidden = false;
  const headerCta = document.getElementById('header-start-btn');
  if (headerCta) headerCta.textContent = 'Resume Workout';
  startSessionClock();
  updateSessionMetrics();
  updateRestUI();

  const container = document.getElementById('active-exercises-container');
  container.innerHTML = '';
  state.activeSession.exercises.forEach((exEntry, exIdx) => {
    const ex = EX_MAP[exEntry.id] || { id: exEntry.id, name: exEntry.id, muscle: 'Custom', barbell: false, rest: 90 };
    const lastSets = getLastPerformance(ex.id);
    const target = getSmartTarget(ex.id, 8);
    const nextPending = exEntry.sets.find((s) => !s.done) || exEntry.sets[0];
    const card = document.createElement('div');
    card.className = 'ex-card';

    const rows = exEntry.sets.map((s, sIdx) => {
      const prev = lastSets && lastSets[sIdx] ? `${fmtWeight(lastSets[sIdx].w)}×${lastSets[sIdx].r}` : '—';
      return `<tr class="${s.done ? 'set-done' : ''}">
        <td class="cell-num tabular">${sIdx + 1}</td>
        <td class="cell-prev muted tabular">${prev}</td>
        <td class="cell-input"><input type="number" inputmode="decimal" step="2.5" min="0" value="${fmtWeight(s.w)}" data-ex="${exIdx}" data-set="${sIdx}" data-field="w" class="set-input" aria-label="Weight set ${sIdx + 1}" /></td>
        <td class="cell-input"><input type="number" inputmode="numeric" step="1" min="0" value="${s.r}" data-ex="${exIdx}" data-set="${sIdx}" data-field="r" class="set-input sm" aria-label="Reps set ${sIdx + 1}" /></td>
        <td class="cell-input"><input type="number" inputmode="numeric" step="1" min="0" max="5" value="${s.rir ?? 2}" data-ex="${exIdx}" data-set="${sIdx}" data-field="rir" class="set-input sm" aria-label="RIR set ${sIdx + 1}" /></td>
        <td class="cell-done">
          <button type="button" data-toggle-done="${exIdx}:${sIdx}" data-rest="${ex.rest || 90}" aria-pressed="${s.done}" aria-label="Mark set ${sIdx + 1} complete" class="check-btn">✓</button>
        </td>
      </tr>`;
    }).join('');

    card.innerHTML = `
      <div class="ex-card-head">
        <div>
          <div class="badge-row"><h3>${esc(ex.name)}</h3><span class="badge">${ex.muscle}</span></div>
          <p class="muted tabular">Target: <strong style="color:var(--foreground)">${target.label}</strong></p>
        </div>
        <div class="btn-row">
          ${ex.barbell ? `<button type="button" data-plate-w="${nextPending?.w || 135}" data-plate-name="${esc(ex.name)}" class="btn btn-ghost btn-xs open-plate-btn">Plates</button>` : ''}
          <button type="button" data-rm-ex="${exIdx}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
        </div>
      </div>
      <div class="overflow-x">
        <table class="data-table train-table">
          <thead><tr><th>Set</th><th>Prev</th><th>${state.unit}</th><th>Reps</th><th>RIR</th><th style="text-align:right">Done</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="ex-card-foot">
        <button type="button" data-add-set="${exIdx}" class="link-btn">+ Add set</button>
        ${exEntry.sets.length > 1 ? `<button type="button" data-del-set="${exIdx}" class="btn btn-ghost btn-xs">Remove last</button>` : ''}
      </div>
    `;
    container.appendChild(card);
  });
}

document.getElementById('active-exercises-container').addEventListener('input', (e) => {
  const inp = e.target.closest('.set-input');
  if (!inp || !state.activeSession) return;
  const exIdx = Number(inp.dataset.ex), setIdx = Number(inp.dataset.set), field = inp.dataset.field;
  const val = Number(inp.value) || 0;
  if (field === 'w') state.activeSession.exercises[exIdx].sets[setIdx].w = toBaseLb(val);
  if (field === 'r') state.activeSession.exercises[exIdx].sets[setIdx].r = val;
  if (field === 'rir') state.activeSession.exercises[exIdx].sets[setIdx].rir = val;
  updateSessionMetrics();
});

document.getElementById('active-exercises-container').addEventListener('click', (e) => {
  const doneBtn = e.target.closest('[data-toggle-done]');
  if (doneBtn) {
    const [exIdx, setIdx] = doneBtn.dataset.toggleDone.split(':').map(Number);
    const s = state.activeSession.exercises[exIdx].sets[setIdx];
    s.done = !s.done;
    if (s.done) {
      const exId = state.activeSession.exercises[exIdx].id;
      const prevBest = getBestE1RM(exId);
      const nowEst = epley(s.w, s.r);
      if (nowEst > prevBest && prevBest > 0) showToast(`New PR! ${EX_MAP[exId]?.name} est. 1RM ${fmtWeight(nowEst)} ${state.unit}`);
      startRestTimer(Number(doneBtn.dataset.rest) || 90);
    }
    renderTrain();
    return;
  }
  const addBtn = e.target.closest('[data-add-set]');
  if (addBtn) {
    const sets = state.activeSession.exercises[Number(addBtn.dataset.addSet)].sets;
    const last = sets[sets.length - 1] || { w: 45, r: 8, rir: 2 };
    sets.push({ w: last.w, r: last.r, rir: last.rir, done: false });
    renderTrain();
    return;
  }
  const delBtn = e.target.closest('[data-del-set]');
  if (delBtn) {
    const sets = state.activeSession.exercises[Number(delBtn.dataset.delSet)].sets;
    if (sets.length > 1) { sets.pop(); renderTrain(); }
    return;
  }
  const rmEx = e.target.closest('[data-rm-ex]');
  if (rmEx) {
    if (!confirmTap(rmEx)) return;
    state.activeSession.exercises.splice(Number(rmEx.dataset.rmEx), 1);
    renderTrain();
    return;
  }
  const plateBtn = e.target.closest('.open-plate-btn');
  if (plateBtn) openPlateCalculator(Number(plateBtn.dataset.plateW), plateBtn.dataset.plateName);
});

// Quick-Note parser
document.getElementById('quick-note-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('quick-note-input');
  const raw = input.value.trim();
  if (!raw || !state.activeSession) return;
  const pairs = [...raw.matchAll(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+)/gi)];
  if (!pairs.length) { showToast('Try format: Bench Press 185x5, 190x5'); return; }
  const namePart = raw.slice(0, pairs[0].index).trim().toLowerCase();
  const matched = EXERCISES.find((ex) => namePart && (ex.name.toLowerCase().includes(namePart) || ex.id.includes(namePart.replace(/\s+/g, '_'))));
  if (!matched) { showToast('Try "Bench", "Squat", "Deadlift", or "Row"'); return; }
  const parsedSets = pairs.map((m) => ({ w: toBaseLb(Number(m[1])), r: Number(m[2]), rir: 2, done: true }));
  const existing = state.activeSession.exercises.find((x) => x.id === matched.id);
  if (existing) existing.sets.push(...parsedSets);
  else state.activeSession.exercises.push({ id: matched.id, sets: parsedSets });
  input.value = '';
  renderTrain();
  showToast(`Added ${parsedSets.length} set(s) to ${matched.name}`);
});

document.getElementById('discard-session-btn').addEventListener('click', (ev) => {
  if (!confirmTap(ev.currentTarget)) return;
  clearInterval(sessionTick); pauseRestTimer(); state.activeSession = null; switchTab('today'); showToast('Session discarded');
});

document.getElementById('finish-session-btn').addEventListener('click', async () => {
  if (!state.activeSession) return;
  const dur = Math.max(60, Math.floor((Date.now() - state.activeSession.startedAt) / 1000));
  const completedEx = state.activeSession.exercises
    .map((e) => ({ id: e.id, sets: e.sets.filter((s) => s.done && s.r > 0).map(({ w, r, rir }) => ({ w: Number(w) || 0, r: Number(r) || 0, rir: Number(rir) || 0 })) }))
    .filter((e) => e.sets.length > 0);
  if (!completedEx.length) { showToast('Check off at least one set first'); return; }

  const newPrs = [];
  let totalVol = 0, totalSets = 0;
  for (const e of completedEx) {
    const oldBest = getBestE1RM(e.id);
    let sessionBest = 0;
    for (const s of e.sets) { totalSets++; totalVol += s.w * s.r; sessionBest = Math.max(sessionBest, epley(s.w, s.r)); }
    if (sessionBest > oldBest && oldBest > 0) newPrs.push({ name: EX_MAP[e.id]?.name || e.id, val: `${fmtWeight(sessionBest)} ${state.unit}` });
  }

  const name = state.activeSession.name;
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'workouts'), {
      ownerId: user.uid,
      name,
      date: new Date().toISOString(),
      durationSec: dur,
      type: 'strength',
      exercises: completedEx
    });
    state.activeSession = null;
    clearInterval(sessionTick);
    pauseRestTimer();

    document.getElementById('summary-session-name').textContent = name;
    document.getElementById('summary-stats').innerHTML = `
      <div class="card kpi"><span class="muted">Duration</span><strong class="tabular">${Math.round(dur / 60)}m</strong></div>
      <div class="card kpi"><span class="muted">Volume</span><strong class="tabular">${Math.round(fmtWeight(totalVol)).toLocaleString()}</strong></div>
      <div class="card kpi"><span class="muted">Sets</span><strong class="tabular">${totalSets}</strong></div>
    `;
    document.getElementById('summary-prs').innerHTML = newPrs.length
      ? newPrs.map((p) => `<div class="badge" style="width:100%;justify-content:space-between;padding:8px 12px"><span>PR · ${p.name}</span><strong>${p.val} est. 1RM</strong></div>`).join('')
      : `<p class="muted">Consistent work saved to your cloud history.</p>`;
    const dlg = document.getElementById('summary-dialog');
    dlg.showModal();
    dlg.addEventListener('close', () => { dlg.returnValue = ''; switchTab('today'); }, { once: true });
  } catch (err) {
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'workouts');
  }
});

// ============== Exercise Picker & Plate Calculator ==============
const pickerDlg = document.getElementById('exercise-picker-dialog');
let pickerMuscle = 'All';
function renderPickerList() {
  const q = document.getElementById('picker-search').value.trim().toLowerCase();
  const filtered = EXERCISES.filter((ex) => (pickerMuscle === 'All' || ex.muscle === pickerMuscle) && (!q || ex.name.toLowerCase().includes(q) || ex.muscle.toLowerCase().includes(q)));
  document.getElementById('picker-list').innerHTML = filtered.map((ex) => `
    <button type="button" data-pick-ex="${ex.id}">
      <div><strong>${ex.name}</strong><div class="muted">${ex.muscle} · ${ex.pattern}</div></div>
      <span style="color:var(--primary);font-weight:600;font-size:12px">+ Add</span>
    </button>
  `).join('');
}
document.getElementById('open-exercise-picker').addEventListener('click', () => {
  document.getElementById('picker-filters').innerHTML = ['All', ...MUSCLES].map((m) => `<button type="button" data-pf="${m}" aria-pressed="${m === pickerMuscle}" class="filter-chip">${m}</button>`).join('');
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
  const t = getSmartTarget(b.dataset.pickEx, 8);
  state.activeSession.exercises.push({ id: b.dataset.pickEx, sets: [{ w: t.w, r: t.r, rir: 2, done: false }, { w: t.w, r: t.r, rir: 2, done: false }, { w: t.w, r: t.r, rir: 2, done: false }] });
  pickerDlg.close();
  renderTrain();
});

const plateDlg = document.getElementById('plate-calc-dialog');
function renderPlateMath() {
  const target = Number(document.getElementById('plate-target-input').value) || 0;
  const bar = Number(document.getElementById('plate-bar-input').value) || 0;
  const plates = state.unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
  let perSide = Math.max(0, (target - bar) / 2);
  const chosen = [];
  for (const p of plates) { while (perSide >= p - 0.001) { chosen.push(p); perSide -= p; } }
  const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];
  document.getElementById('plate-visual').innerHTML = target <= bar
    ? `<p class="muted">Empty ${bar} ${state.unit} barbell.</p>`
    : `<div class="muted">Per side: <strong style="color:var(--foreground)">${chosen.join(' + ') || '0'} ${state.unit}</strong></div>
       <div class="plate-bar">${chosen.map((p) => { const idx = plates.indexOf(p); return `<div class="plate-chip" style="height:${Math.max(30, 58 - idx * 5)}px;background:${colors[idx % colors.length]}">${p}</div>`; }).join('')}</div>
       ${perSide > 0.05 ? `<p class="muted" style="margin-top:8px">Short by ${perSide.toFixed(2)} ${state.unit} per side (rounded to smallest plate).</p>` : ''}`;
}
function openPlateCalculator(weightLb, name) {
  document.getElementById('plate-subtitle').textContent = name;
  document.querySelectorAll('.unit-txt').forEach((el) => { el.textContent = state.unit; });
  document.getElementById('plate-target-input').value = String(fmtWeight(weightLb));
  document.getElementById('plate-bar-input').value = state.unit === 'kg' ? '20' : '45';
  renderPlateMath();
  plateDlg.showModal();
}
document.getElementById('plate-target-input').addEventListener('input', renderPlateMath);
document.getElementById('plate-bar-input').addEventListener('input', renderPlateMath);

// ============== Plans & Custom Routine Builder ==============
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
          <div>
            <h3>${r.name}</h3>
            <p class="muted">${r.equip === 'gym' ? 'Full Gym' : r.equip === 'db' ? 'Dumbbells' : 'Bodyweight'} · ~${r.estMin || 40} min · ${r.items.length} exercises</p>
          </div>
          <span class="badge">${r.isCustom ? 'Custom' : (r.tag || 'Plan')}</span>
        </div>
        <ul class="plan-list">
          ${r.items.slice(0, 5).map((it) => `<li><span>${EX_MAP[it.id]?.name || it.id}</span><span class="tabular">${it.sets}×${it.reps}</span></li>`).join('')}
        </ul>
      </div>
      <div class="divider-top row-between">
        ${r.isCustom ? `<button type="button" data-del-routine="${r.docId}" class="btn btn-ghost btn-xs btn-danger-hover">Delete</button>` : '<span></span>'}
        <button type="button" data-start-routine="${r.id}" class="btn btn-primary btn-xs">Start routine</button>
      </div>
    </div>
  `).join('') : `<div class="card"><p class="muted">No routines in this filter yet. Create a custom routine above!</p></div>`;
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
    if (r) startSessionFromRoutine(r);
    return;
  }
  const dBtn = e.target.closest('[data-del-routine]');
  if (dBtn) {
    try {
      await deleteDoc(doc(db, 'routines', dBtn.dataset.delRoutine));
      showToast('Routine deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `routines/${dBtn.dataset.delRoutine}`);
    }
  }
});

const routineDlg = document.getElementById('routine-dialog');
document.getElementById('open-routine-builder').addEventListener('click', () => {
  document.getElementById('routine-ex-checklist').innerHTML = EXERCISES.map((ex) => `
    <label class="check-item"><input type="checkbox" value="${ex.id}" /> <span>${ex.name}</span></label>
  `).join('');
  document.getElementById('routine-name-input').value = '';
  routineDlg.showModal();
});
document.getElementById('cancel-routine-btn').addEventListener('click', () => routineDlg.close());
document.getElementById('routine-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('routine-name-input').value.trim();
  const equip = document.getElementById('routine-equip-input').value;
  const checked = Array.from(document.querySelectorAll('#routine-ex-checklist input:checked')).map((c) => c.value);
  if (!name || !checked.length) { showToast('Name and select at least 1 exercise'); return; }
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'routines'), {
      ownerId: user.uid,
      name,
      equip,
      estMin: Math.max(20, checked.length * 8),
      tag: 'Custom',
      items: checked.map((id) => ({ id, sets: 3, reps: 8 })),
      createdAt: new Date().toISOString()
    });
    routineDlg.close();
    showToast(`Saved "${name}"`);
  } catch (err) {
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'routines');
  }
});

// ============== Nutrition (MacroFactor-style Adaptive) ==============
function renderNutrition() {
  document.getElementById('nutrition-day-input').value = state.selectedDay;
  document.getElementById('target-weight-input').value = String(state.settings.bodyWeightLb);
  document.getElementById('target-goal-select').value = state.settings.macroGoal;

  const meals = state.nutritionLogs.filter((m) => m.day === state.selectedDay);
  const tot = meals.reduce((a, m) => ({
    cal: a.cal + (Number(m.calories) || 0),
    p: a.p + (Number(m.protein) || 0),
    c: a.c + (Number(m.carbs) || 0),
    f: a.f + (Number(m.fat) || 0)
  }), { cal: 0, p: 0, c: 0, f: 0 });

  const calT = state.settings.calorieTarget;
  const rem = calT - tot.cal;
  document.getElementById('cal-headline').textContent = `${tot.cal.toLocaleString()} / ${calT.toLocaleString()} kcal`;
  document.getElementById('cal-remaining').textContent = rem >= 0 ? `${rem.toLocaleString()} left` : `${Math.abs(rem).toLocaleString()} over`;

  const bars = [
    { name: 'Calories', cur: tot.cal, tgt: calT, unit: 'kcal', color: 'var(--primary)' },
    { name: 'Protein', cur: tot.p, tgt: state.settings.proteinTarget, unit: 'g', color: 'var(--success)' },
    { name: 'Carbs', cur: tot.c, tgt: state.settings.carbsTarget, unit: 'g', color: 'var(--chart-2)' },
    { name: 'Fat', cur: tot.f, tgt: state.settings.fatTarget, unit: 'g', color: 'var(--warning)' }
  ];
  document.getElementById('macro-bars').innerHTML = bars.map((b) => `
    <div class="stack-sm" style="gap:4px">
      <div class="row-between" style="font-size:12px"><span>${b.name}</span><strong class="tabular">${b.cur} / ${b.tgt} ${b.unit}</strong></div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, Math.round((b.cur / Math.max(1, b.tgt)) * 100))}%;background:${b.color}"></div></div>
    </div>
  `).join('');

  document.getElementById('meal-count-label').textContent = `${meals.length} ${meals.length === 1 ? 'entry' : 'entries'}`;
  const listEl = document.getElementById('meal-list');
  listEl.innerHTML = meals.length ? meals.map((m) => `
    <div>
      <div>
        <strong>${esc(m.label)}</strong>
        <div class="muted tabular">${m.calories} kcal · ${m.protein}g P · ${m.carbs}g C · ${m.fat}g F</div>
      </div>
      <button type="button" data-del-meal="${m.docId}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
    </div>
  `).join('') : `<div><span class="muted">No meals logged for ${state.selectedDay}.</span></div>`;

  // Past 7 days summary
  const histEl = document.getElementById('nutrition-history');
  if (histEl) {
    const todayLocal = dayKey();
    const days = [...new Set(state.nutritionLogs.map((m) => m.day))]
      .filter((d) => d && d !== todayLocal)
      .sort()
      .reverse()
      .slice(0, 7);
    histEl.innerHTML = days.length ? days.map((d) => {
      const dm = state.nutritionLogs.filter((m) => m.day === d);
      const dCal = Math.round(dm.reduce((s, m) => s + (Number(m.calories) || 0), 0));
      const dPro = Math.round(dm.reduce((s, m) => s + (Number(m.protein) || 0), 0));
      return `<button type="button" class="history-row-btn" data-jump-day="${esc(d)}"><strong>${esc(d)}</strong><span class="muted tabular">${dCal.toLocaleString()} kcal · ${dPro}g protein</span></button>`;
    }).join('') : `<div><span class="muted">No past days logged yet.</span></div>`;
  }
}

document.getElementById('nutrition-history')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-jump-day]');
  if (!b) return;
  state.selectedDay = b.dataset.jumpDay;
  renderNutrition();
  showToast(`Viewing ${state.selectedDay}`);
});

document.getElementById('nutrition-day-input').addEventListener('change', (e) => {
  state.selectedDay = e.target.value || dayKey();
  renderNutrition();
});

async function saveMeal(entry) {
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'nutritionLogs'), {
      ownerId: user.uid,
      day: state.selectedDay,
      label: entry.label,
      calories: Number(entry.calories) || 0,
      protein: Number(entry.protein) || 0,
      carbs: Number(entry.carbs) || 0,
      fat: Number(entry.fat) || 0,
      createdAt: new Date().toISOString()
    });
    showToast(`Logged ${entry.label}`);
  } catch (err) {
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'nutritionLogs');
  }
}

document.getElementById('meal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  await saveMeal({
    label: document.getElementById('meal-label').value.trim(),
    calories: document.getElementById('meal-cal').value,
    protein: document.getElementById('meal-p').value,
    carbs: document.getElementById('meal-c').value,
    fat: document.getElementById('meal-f').value
  });
  e.target.reset();
});

document.querySelectorAll('.preset-meal-btn').forEach((btn) => {
  btn.addEventListener('click', () => saveMeal(JSON.parse(btn.dataset.preset)));
});

document.getElementById('meal-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-meal]');
  if (!b || !confirmTap(b)) return;
  try {
    await deleteDoc(doc(db, 'nutritionLogs', b.dataset.delMeal));
    showToast('Meal removed');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `nutritionLogs/${b.dataset.delMeal}`);
  }
});

document.getElementById('macro-target-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const bw = Number(document.getElementById('target-weight-input').value) || 175;
  const goal = document.getElementById('target-goal-select').value;
  const maint = Math.round(bw * 14.2);
  const calorieTarget = goal === 'lose' ? maint - 350 : goal === 'build' ? maint + 250 : maint;
  const proteinTarget = Math.round(bw * 0.92);
  const fatTarget = Math.round((calorieTarget * 0.27) / 9);
  const carbsTarget = Math.max(80, Math.round((calorieTarget - proteinTarget * 4 - fatTarget * 9) / 4));

  state.settings.bodyWeightLb = bw;
  state.settings.macroGoal = goal;
  state.settings.calorieTarget = calorieTarget;
  state.settings.proteinTarget = proteinTarget;
  state.settings.carbsTarget = carbsTarget;
  state.settings.fatTarget = fatTarget;
  state.settings.weightHistory = [...(state.settings.weightHistory || []), { day: dayKey(), w: bw }].slice(-30);

  try {
    await requireAuthUser();
    await persistSettings();
    renderNutrition();
    renderToday();
    showToast(`Targets updated: ${calorieTarget} kcal · ${proteinTarget}g P`);
  } catch (err) {}
});

// ============== Progress & Analytics ==============
function renderProgress() {
  const sHist = state.workouts.filter((h) => h.type === 'strength');
  const vol = sHist
    .filter((h) => Date.now() - new Date(h.date).getTime() <= 30 * 86400000)
    .reduce((sum, h) => sum + (h.exercises || []).reduce((s2, e) => s2 + (e.sets || []).reduce((s3, st) => s3 + st.w * st.r, 0), 0), 0);
  const cMins = state.workouts.filter((h) => h.type === 'cardio').reduce((sum, h) => sum + Math.round((h.durationSec || 0) / 60), 0);
  const lifts = new Set(sHist.flatMap((h) => (h.exercises || []).map((e) => e.id)));

  document.getElementById('stat-total-workouts').textContent = String(state.workouts.length);
  document.getElementById('stat-total-volume').textContent = `${Math.round(fmtWeight(vol)).toLocaleString()} ${state.unit}`;
  document.getElementById('stat-total-prs').textContent = String(lifts.size);
  document.getElementById('stat-cardio-mins').textContent = `${cMins} min`;

  const sel = document.getElementById('chart-exercise-select');
  const ids = Array.from(lifts);
  const prev = sel.value;
  sel.innerHTML = ids.length ? ids.map((id) => `<option value="${id}">${EX_MAP[id]?.name || id}</option>`).join('') : `<option value="">No lifts logged yet</option>`;
  if (ids.includes(prev)) sel.value = prev;
  drawE1RMChart(sel.value);

  const now = Date.now();
  document.getElementById('muscle-recovery-list').innerHTML = MUSCLES.map((muscle) => {
    let lastTs = 0;
    for (const h of sHist) {
      if ((h.exercises || []).some((e) => EX_MAP[e.id]?.muscle === muscle)) {
        const ts = new Date(h.date).getTime();
        if (ts > lastTs) lastTs = ts;
      }
    }
    const hrs = lastTs ? Math.round((now - lastTs) / 3600000) : 168;
    const pct = Math.min(100, Math.round((hrs / 72) * 100));
    const label = pct >= 85 ? 'Fresh' : pct >= 55 ? 'Recovering' : 'Fatigued';
    const color = pct >= 85 ? 'var(--success)' : pct >= 55 ? 'var(--primary)' : 'var(--warning)';
    return `<div class="stack-sm" style="gap:3px">
      <div class="row-between" style="font-size:12px"><span>${muscle}</span><span class="muted tabular">${label} · ${pct}%</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${color}"></div></div>
    </div>`;
  }).join('');

  const counts = Object.fromEntries(PATTERNS.map((p) => [p, 0]));
  for (const h of sHist) {
    for (const e of h.exercises || []) {
      const p = EX_MAP[e.id]?.pattern;
      if (p) counts[p] += (e.sets || []).length;
    }
  }
  const maxC = Math.max(1, ...Object.values(counts));
  document.getElementById('movement-balance-grid').innerHTML = PATTERNS.map((p, i) => `
    <div class="ex-preview-card">
      <div class="row-between"><span>${p}</span><strong class="tabular">${counts[p]}</strong></div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.round((counts[p] / maxC) * 100)}%;background:var(--chart-${(i % 6) + 1})"></div></div>
    </div>
  `).join('');

  document.getElementById('history-list').innerHTML = state.workouts.length
    ? state.workouts.map((h) => {
      const d = new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const sum = h.type === 'strength' ? (h.exercises || []).map((e) => `${EX_MAP[e.id]?.name || e.id} (${(e.sets || []).length})`).join(', ') : 'Cardio / mobility';
      return `<div><div><strong>${esc(h.name)}</strong><div class="muted">${esc(sum)}</div></div><span class="muted tabular">${d} · ${Math.round((h.durationSec || 0) / 60)} min</span></div>`;
    }).join('')
    : `<div><span class="muted">No workouts logged yet. Start a session in Train!</span></div>`;
}

function drawE1RMChart(exId) {
  const wrap = document.getElementById('e1rm-chart-wrap');
  if (!exId) { wrap.innerHTML = `<p class="muted" style="padding:28px 0;text-align:center">Log strength sessions to see your estimated 1RM progression.</p>`; return; }
  const pts = [];
  for (const h of [...state.workouts].reverse()) {
    if (h.type !== 'strength') continue;
    const found = (h.exercises || []).find((e) => e.id === exId);
    if (!found?.sets?.length) continue;
    const best = Math.max(...found.sets.map((s) => epley(s.w, s.r)));
    if (best > 0) pts.push({ date: new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), val: fmtWeight(best) });
  }
  if (!pts.length) { wrap.innerHTML = `<p class="muted" style="padding:28px 0;text-align:center">No sets recorded for this lift yet.</p>`; return; }
  const w = 480, h = 185, padL = 42, padR = 20, padT = 22, padB = 28;
  const minV = Math.min(...pts.map((p) => p.val)) * 0.94, maxV = Math.max(...pts.map((p) => p.val)) * 1.04;
  const span = Math.max(10, maxV - minV);
  const xStep = pts.length > 1 ? (w - padL - padR) / (pts.length - 1) : 0;
  const coords = pts.map((p, i) => ({ x: pts.length > 1 ? padL + i * xStep : w / 2, y: padT + (1 - (p.val - minV) / span) * (h - padT - padB), ...p }));
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const labelStride = coords.length > 6 ? 2 : 1;
  wrap.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">
      <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" stroke="var(--border)" stroke-dasharray="3 3" />
      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="var(--border)" />
      <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="12" fill="var(--muted-foreground)">${Math.round(maxV)}</text>
      <text x="${padL - 6}" y="${h - padB + 4}" text-anchor="end" font-size="12" fill="var(--muted-foreground)">${Math.round(minV)}</text>
      ${coords.length > 1 ? `<path d="${pathD}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${coords.map((c, i) => `<circle cx="${c.x}" cy="${c.y}" r="4.5" fill="var(--card)" stroke="var(--primary)" stroke-width="2.5" /><text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--foreground)">${Math.round(c.val)}</text>${i % labelStride === 0 || i === coords.length - 1 ? `<text x="${c.x}" y="${h - 8}" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">${c.date}</text>` : ''}`).join('')}
    </svg>`;
}
document.getElementById('chart-exercise-select').addEventListener('change', (e) => drawE1RMChart(e.target.value));

// Exports
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
document.getElementById('export-csv-btn').addEventListener('click', () => {
  const rows = ['date,workout,type,exercise,weight_lb,reps,rir'];
  for (const h of state.workouts) {
    if (h.type === 'cardio') rows.push(`${h.date},"${h.name}",cardio,"",0,${Math.round(h.durationSec / 60)},0`);
    else for (const e of h.exercises || []) for (const s of e.sets || []) rows.push(`${h.date},"${h.name}",strength,"${EX_MAP[e.id]?.name || e.id}",${s.w},${s.r},${s.rir ?? ''}`);
  }
  downloadFile('kinetik-workouts.csv', rows.join('\n'), 'text/csv');
  showToast('Exported CSV');
});
document.getElementById('export-json-btn').addEventListener('click', () => {
  downloadFile('kinetik-backup.json', JSON.stringify({ workouts: state.workouts, customRoutines: state.customRoutines, nutritionLogs: state.nutritionLogs, settings: state.settings }, null, 2), 'application/json');
  showToast('Exported JSON backup');
});

document.getElementById('delete-account-btn')?.addEventListener('click', async (ev) => {
  const user = auth.currentUser;
  if (!user) { showToast('Sign in first to manage your account'); return; }
  if (!confirmTap(ev.currentTarget)) return;
  try {
    showToast('Deleting account data...');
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
    clearInterval(sessionTick);
    pauseRestTimer();
    renderAll();
    switchTab('today');
    showToast('Account & data deleted');
  } catch (err) {
    if (err?.code === 'auth/requires-recent-login') {
      showToast('Please sign out and sign back in, then retry deletion');
    } else {
      console.error('Delete account error:', err);
      showToast('Could not delete account right now');
    }
  }
});

function renderAll() {
  renderToday();
  renderPlans();
  renderNutrition();
  renderProgress();
}

renderAll();
