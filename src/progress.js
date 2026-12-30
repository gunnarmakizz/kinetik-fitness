// The numbers behind the Progress page, worked out from saved workouts
import { BONUS_REPS } from './data.js';

// The Monday that starts the week of a day (YYYY-MM-DD)
export function mondayOf(key) {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString('en-CA');
}

const amount = (v) => (Number(v) > 0 ? Number(v) : 0);
// About how much could be lifted once
export const oneRep = (w, r) => (w > 0 && r > 0 ? (r <= 1 ? w : Math.round(w * (1 + r / 30))) : 0);
const heavier = (a, b) => (b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a);

// Each lift with every time it was done, oldest first. Workouts come newest first.
// A lift that was ever done with weight is about weight. Any other lift is about reps.
export function liftStories(workouts) {
  const found = new Map();
  for (const workout of [...workouts].reverse()) {
    if (workout.type !== 'strength') continue;
    const today = new Map();
    for (const e of workout.exercises || []) {
      if (e.id === BONUS_REPS.id || !e.sets?.length) continue;
      today.set(e.id, [...(today.get(e.id) || []), ...e.sets]);
    }
    for (const [id, sets] of today) {
      const clean = sets.map((s) => ({ w: amount(s.w), r: amount(s.r) }));
      const top = clean.reduce(heavier);
      if (!found.has(id)) found.set(id, []);
      found.get(id).push({ id: workout.docId, date: workout.date, sets, w: top.w, r: top.r, one: Math.max(...clean.map((s) => oneRep(s.w, s.r))) });
    }
  }
  return [...found].map(([id, times]) => {
    const weighted = times.some((t) => t.w > 0);
    const shown = weighted ? times.filter((t) => t.w > 0) : times;
    const best = shown.reduce(heavier);
    const first = shown[0];
    let record = 0;
    for (const t of shown) {
      const value = weighted ? t.one : t.r;
      t.newBest = record > 0 && value > record;
      record = Math.max(record, value);
    }
    return { id, times, shown, weighted, best, first, one: Math.max(...times.map((t) => t.one)), gain: best.w > first.w ? 'weight' : best.r > first.r ? 'reps' : '' };
  });
}

// The workouts where at least one lift was a new best
export const newBests = (stories) => new Set(stories.flatMap((s) => s.times.filter((t) => t.newBest).map((t) => t.id)));
