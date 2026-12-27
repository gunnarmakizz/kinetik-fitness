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
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const epley = (w, r) => (r <= 1 ? w : Math.round(w * (1 + r / 30)));
const roundToInc = (val, inc) => (inc > 0 ? Math.round(val / inc) * inc : Math.round(val));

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
  activeSession: null
};

let unsubs = [];

const fmtWeight = (w) => {
  const n = Number(w) || 0;
  return state.unit === 'kg' ? Math.round(n * 0.453592 * 2) / 2 : Math.round(n * 2) / 2;
};
const toBaseLb = (val) => (state.unit === 'kg' ? Math.round((val / 0.453592) * 2) / 2 : val);
const getAllRoutines = () => [...state.customRoutines, ...BUILT_IN_ROUTINES];

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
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
      state.unit = d.unit || 'lb';
      state.weeklyGoal = Number(d.weeklyGoal) || 4;
      state.equip = d.equip || 'gym';
      state.calorieTarget = Number(d.calorieTarget) || 2200;
      state.proteinTarget = Number(d.proteinTarget) || 150;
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
      showToast('Signed in');
    }
  } catch (err) {
    showToast('Sign-in cancelled');
  }
});

async function persistSettings() {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    await setDoc(doc(db, 'userSettings', uid), {
      ownerId: uid,
      unit: state.unit,
      weeklyGoal: Number(state.weeklyGoal),
      equip: state.equip,
      calorieTarget: Number(state.calorieTarget),
      proteinTarget: Number(state.proteinTarget),
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userSettings/${uid}`);
  }
}

// Tabs
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
function switchTab(tabId) {
  tabs.forEach((t) => {
    const active = t.dataset.tab === tabId;
    t.setAttribute('aria-selected', String(active));
    document.getElementById('panel-' + t.dataset.tab).hidden = !active;
  });
  if (tabId === 'today') renderToday();
  if (tabId === 'workout') renderWorkout();
  if (tabId === 'plans') renderPlans();
  if (tabId === 'food') renderFood();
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
    if (h.type !== 'strength') continue;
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
  let w = Number(best.w) || 0;
  let r = Number(best.r) || defaultReps;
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
  document.getElementById('today-rec-title').textContent = rec.name;
  document.getElementById('today-mode-label').textContent = state.feel === 'push' ? 'Push day · bump weight' : state.feel === 'easy' ? 'Light day · -10% load' : 'Up next';
  document.getElementById('start-rec-btn').textContent = state.activeSession ? 'Resume Workout' : 'Start Workout';

  document.getElementById('today-rec-list').innerHTML = rec.items.map((item) => {
    const ex = EX_MAP[item.id];
    if (!ex) return '';
    const t = getTarget(item.id, item.reps);
    const sets = state.feel === 'easy' ? Math.max(1, item.sets - 1) : item.sets;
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
  state.feel = b.dataset.feel;
  renderToday();
}));
document.getElementById('weekly-goal-select').addEventListener('change', (e) => {
  state.weeklyGoal = Number(e.target.value);
  persistSettings();
  renderToday();
});
document.getElementById('swap-plan-btn').addEventListener('click', () => { state.recIndex++; renderToday(); });
document.getElementById('start-rec-btn').addEventListener('click', () => {
  if (state.activeSession) switchTab('workout');
  else startSession(getFilteredRoutines()[state.recIndex % getFilteredRoutines().length]);
});

document.querySelectorAll('[data-cardio]').forEach((b) => b.addEventListener('click', async () => {
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'workouts'), {
      ownerId: user.uid,
      name: b.dataset.cardio,
      date: new Date().toISOString(),
      durationSec: 0,
      type: 'cardio',
      exercises: []
    });
    showToast(`Logged ${b.dataset.cardio}`);
  } catch (err) {
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'workouts');
  }
}));

// ============== WORKOUT (REP-FIRST, ZERO TIMERS) ==============
function startSession(routine) {
  state.activeSession = {
    name: routine.name,
    exercises: routine.items.map((item) => {
      const t = getTarget(item.id, item.reps);
      const count = state.feel === 'easy' ? Math.max(1, item.sets - 1) : item.sets;
      return {
        id: item.id,
        sets: Array.from({ length: count }, () => ({ w: t.w, r: t.r, done: false }))
      };
    })
  };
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
          ${ex.barbell ? `<button type="button" data-plate-w="${nextPending?.w || 135}" data-plate-name="${esc(ex.name)}" class="btn btn-ghost btn-xs open-plate-btn">Plates</button>` : ''}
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
  const val = Number(inp.value) || 0;
  if (inp.dataset.field === 'w') state.activeSession.exercises[exIdx].sets[setIdx].w = toBaseLb(val);
  else state.activeSession.exercises[exIdx].sets[setIdx].r = val;
  updateWorkoutMetrics();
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
      if (nowEst > prevBest && prevBest > 0) showToast(`New PR! ${fmtWeight(nowEst)} ${state.unit} est. 1RM`);
    }
    renderWorkout();
    return;
  }
  const addBtn = e.target.closest('[data-add-set]');
  if (addBtn) {
    const sets = state.activeSession.exercises[Number(addBtn.dataset.addSet)].sets;
    const last = sets[sets.length - 1] || { w: 45, r: 8 };
    sets.push({ w: last.w, r: last.r, done: false });
    renderWorkout();
    return;
  }
  const delBtn = e.target.closest('[data-del-set]');
  if (delBtn) {
    const sets = state.activeSession.exercises[Number(delBtn.dataset.delSet)].sets;
    if (sets.length > 1) { sets.pop(); renderWorkout(); }
    return;
  }
  const rmEx = e.target.closest('[data-rm-ex]');
  if (rmEx) {
    if (!confirmTap(rmEx)) return;
    state.activeSession.exercises.splice(Number(rmEx.dataset.rmEx), 1);
    renderWorkout();
    return;
  }
  const plateBtn = e.target.closest('.open-plate-btn');
  if (plateBtn) openPlateCalculator(Number(plateBtn.dataset.plateW), plateBtn.dataset.plateName);
});

document.getElementById('discard-session-btn').addEventListener('click', (ev) => {
  if (!confirmTap(ev.currentTarget)) return;
  state.activeSession = null;
  switchTab('today');
  showToast('Workout discarded');
});

document.getElementById('finish-session-btn').addEventListener('click', async () => {
  if (!state.activeSession) return;
  const completedEx = state.activeSession.exercises
    .map((e) => ({ id: e.id, sets: e.sets.filter((s) => s.done && s.r > 0).map(({ w, r }) => ({ w: Number(w) || 0, r: Number(r) || 0 })) }))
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

  const name = state.activeSession.name;
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'workouts'), {
      ownerId: user.uid,
      name,
      date: new Date().toISOString(),
      durationSec: 0,
      type: 'strength',
      exercises: completedEx
    });
    state.activeSession = null;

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
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'workouts');
  }
});

// Exercise Picker
const pickerDlg = document.getElementById('exercise-picker-dialog');
let pickerMuscle = 'All';
function renderPickerList() {
  const q = document.getElementById('picker-search').value.trim().toLowerCase();
  const filtered = EXERCISES.filter((ex) => (pickerMuscle === 'All' || ex.muscle === pickerMuscle) && (!q || ex.name.toLowerCase().includes(q) || ex.muscle.toLowerCase().includes(q)));
  document.getElementById('picker-list').innerHTML = filtered.map((ex) => `
    <button type="button" data-pick-ex="${ex.id}">
      <div><strong>${esc(ex.name)}</strong><div class="muted">${ex.muscle}</div></div>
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
  const t = getTarget(b.dataset.pickEx, 8);
  state.activeSession.exercises.push({ id: b.dataset.pickEx, sets: [{ w: t.w, r: t.r, done: false }, { w: t.w, r: t.r, done: false }, { w: t.w, r: t.r, done: false }] });
  pickerDlg.close();
  renderWorkout();
});

// Plate Calculator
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
    ? `<p class="muted">Empty ${bar} ${state.unit} bar.</p>`
    : `<div><strong>${chosen.join(' + ') || '0'} ${state.unit}</strong> <span class="muted">per side</span></div>
       <div class="plate-bar">${chosen.map((p) => { const idx = plates.indexOf(p); return `<div class="plate-chip" style="height:${Math.max(30, 58 - idx * 5)}px;background:${colors[idx % colors.length]}">${p}</div>`; }).join('')}</div>
       ${perSide > 0.05 ? `<p class="muted" style="margin-top:8px">${perSide.toFixed(2)} ${state.unit} short per side</p>` : ''}`;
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
          <span class="badge">${r.isCustom ? 'Custom' : (r.tag || 'Plan')}</span>
        </div>
        <ul class="plan-list">
          ${r.items.slice(0, 5).map((it) => `<li><span>${esc(EX_MAP[it.id]?.name || it.id)}</span><span class="tabular">${it.sets}×${it.reps}</span></li>`).join('')}
        </ul>
      </div>
      <div class="row-between" style="border-top:1px solid var(--border);padding-top:10px">
        ${r.isCustom ? `<button type="button" data-del-routine="${r.docId}" class="btn btn-ghost btn-xs btn-danger-hover">Delete</button>` : '<span></span>'}
        <button type="button" data-start-routine="${r.id}" class="btn btn-primary btn-sm">Start</button>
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
      handleFirestoreError(err, OperationType.DELETE, `routines/${dBtn.dataset.delRoutine}`);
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
  const name = document.getElementById('routine-name-input').value.trim();
  const equip = document.getElementById('routine-equip-input').value;
  const checked = Array.from(document.querySelectorAll('#routine-ex-checklist input:checked')).map((c) => c.value);
  if (!name || !checked.length) { showToast('Pick a name and exercise'); return; }
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'routines'), {
      ownerId: user.uid,
      name,
      equip,
      estMin: 40,
      tag: 'Custom',
      items: checked.map((id) => ({ id, sets: 3, reps: 8 })),
      createdAt: new Date().toISOString()
    });
    routineDlg.close();
    showToast(`Saved ${name}`);
  } catch (err) {
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'routines');
  }
});

// ============== FOOD ==============
function renderFood() {
  document.getElementById('nutrition-day-input').value = state.selectedDay;
  document.getElementById('target-cal-input').value = String(state.calorieTarget);
  document.getElementById('target-pro-input').value = String(state.proteinTarget);

  const meals = state.nutritionLogs.filter((m) => m.day === state.selectedDay);
  const cal = meals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
  const pro = meals.reduce((s, m) => s + (Number(m.protein) || 0), 0);

  document.getElementById('cal-headline').textContent = `${cal.toLocaleString()} / ${state.calorieTarget.toLocaleString()} cal`;
  document.getElementById('pro-headline').textContent = `${pro} / ${state.proteinTarget}g protein`;
  document.getElementById('cal-bar').style.width = `${Math.min(100, Math.round((cal / Math.max(1, state.calorieTarget)) * 100))}%`;
  document.getElementById('pro-bar').style.width = `${Math.min(100, Math.round((pro / Math.max(1, state.proteinTarget)) * 100))}%`;

  document.getElementById('meal-count-label').textContent = `${meals.length} ${meals.length === 1 ? 'item' : 'items'}`;
  document.getElementById('meal-list').innerHTML = meals.length ? meals.map((m) => `
    <div>
      <div>
        <strong>${esc(m.label)}</strong>
        <div class="muted tabular">${m.calories} cal · ${m.protein}g protein</div>
      </div>
      <button type="button" data-del-meal="${m.docId}" class="btn btn-ghost btn-xs btn-danger-hover">Remove</button>
    </div>
  `).join('') : `<div><span class="muted">Nothing logged for ${state.selectedDay}.</span></div>`;

  const todayLocal = dayKey();
  const days = [...new Set(state.nutritionLogs.map((m) => m.day))].filter((d) => d && d !== todayLocal).sort().reverse().slice(0, 7);
  document.getElementById('nutrition-history').innerHTML = days.length ? days.map((d) => {
    const dm = state.nutritionLogs.filter((m) => m.day === d);
    const dCal = Math.round(dm.reduce((s, m) => s + (Number(m.calories) || 0), 0));
    const dPro = Math.round(dm.reduce((s, m) => s + (Number(m.protein) || 0), 0));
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
  try {
    const user = await requireAuthUser();
    await addDoc(collection(db, 'nutritionLogs'), {
      ownerId: user.uid,
      day: state.selectedDay,
      label: entry.label,
      calories: Number(entry.calories) || 0,
      protein: Number(entry.protein) || 0,
      carbs: 0,
      fat: 0,
      createdAt: new Date().toISOString()
    });
    showToast(`Added ${entry.label}`);
  } catch (err) {
    if (err?.code?.includes('permission')) handleFirestoreError(err, OperationType.CREATE, 'nutritionLogs');
  }
}

document.getElementById('meal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  await saveMeal({
    label: document.getElementById('meal-label').value.trim(),
    calories: document.getElementById('meal-cal').value,
    protein: document.getElementById('meal-p').value
  });
  e.target.reset();
});
document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => saveMeal(JSON.parse(b.dataset.preset))));
document.getElementById('meal-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-meal]');
  if (!b || !confirmTap(b)) return;
  try {
    await deleteDoc(doc(db, 'nutritionLogs', b.dataset.delMeal));
    showToast('Removed');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `nutritionLogs/${b.dataset.delMeal}`);
  }
});
document.getElementById('target-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  state.calorieTarget = Math.max(800, Number(document.getElementById('target-cal-input').value) || 2200);
  state.proteinTarget = Math.max(20, Number(document.getElementById('target-pro-input').value) || 150);
  try {
    await requireAuthUser();
    await persistSettings();
    renderFood();
    renderToday();
    showToast('Goals saved');
  } catch (err) {}
});

// ============== PROGRESS ==============
function renderProgress() {
  const sHist = state.workouts.filter((h) => h.type === 'strength');
  const vol = sHist
    .filter((h) => Date.now() - new Date(h.date).getTime() <= 30 * 86400000)
    .reduce((sum, h) => sum + (h.exercises || []).reduce((s2, e) => s2 + (e.sets || []).reduce((s3, st) => s3 + st.w * st.r, 0), 0), 0);
  const cardioCount = state.workouts.filter((h) => h.type === 'cardio').length;

  document.getElementById('stat-total-workouts').textContent = String(state.workouts.length);
  document.getElementById('stat-total-volume').textContent = `${Math.round(fmtWeight(vol)).toLocaleString()} ${state.unit}`;
  document.getElementById('stat-cardio-count').textContent = String(cardioCount);

  const sel = document.getElementById('chart-exercise-select');
  const ids = Array.from(new Set(sHist.flatMap((h) => (h.exercises || []).map((e) => e.id))));
  const prev = sel.value;
  sel.innerHTML = ids.length ? ids.map((id) => `<option value="${id}">${esc(EX_MAP[id]?.name || id)}</option>`).join('') : `<option value="">No lifts yet</option>`;
  if (ids.includes(prev)) sel.value = prev;
  drawE1RMChart(sel.value);

  document.getElementById('history-list').innerHTML = state.workouts.length ? state.workouts.slice(0, 15).map((h) => {
    const d = new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const summary = h.type === 'strength' ? `${(h.exercises || []).length} exercises` : 'Cardio';
    return `<div><div><strong>${esc(h.name)}</strong><div class="muted">${summary}</div></div><span class="muted tabular">${d}</span></div>`;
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
    if (best > 0) pts.push({ date: new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), val: fmtWeight(best) });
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
      ${coords.map((c, i) => `<circle cx="${c.x}" cy="${c.y}" r="4.5" fill="var(--card)" stroke="var(--primary)" stroke-width="2.5" /><text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--foreground)">${Math.round(c.val)}</text>${i % stride === 0 || i === coords.length - 1 ? `<text x="${c.x}" y="${h - 7}" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">${c.date}</text>` : ''}`).join('')}
    </svg>`;
}
document.getElementById('chart-exercise-select').addEventListener('change', (e) => drawE1RMChart(e.target.value));

document.getElementById('export-csv-btn').addEventListener('click', () => {
  const rows = ['date,workout,type,exercise,weight_lb,reps'];
  for (const h of state.workouts) {
    if (h.type === 'cardio') rows.push(`${h.date},"${h.name}",cardio,"",0,0`);
    else for (const e of h.exercises || []) for (const s of e.sets || []) rows.push(`${h.date},"${h.name}",strength,"${EX_MAP[e.id]?.name || e.id}",${s.w},${s.r}`);
  }
  const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'kinetik-workouts.csv'; a.click();
  URL.revokeObjectURL(url);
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
    renderAll();
    switchTab('today');
    showToast('Account deleted');
  } catch (err) {
    showToast(err?.code === 'auth/requires-recent-login' ? 'Sign out and back in to delete' : 'Could not delete account');
  }
});

function renderAll() {
  renderToday();
  renderPlans();
  renderFood();
  renderProgress();
}

renderAll();
