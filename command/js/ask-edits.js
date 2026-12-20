// Ask Command edits: what each "change my stuff" button does, as plain functions on the app state.
// Claude only ever suggests. Each suggestion here gets:
//   preview(s)  the exact change in plain words, worked out from his data on this device right now
//               (or a string starting with "!" when it cannot be done, so no button is shown)
//   apply(s)    makes the change and returns { msg, undo }, or a string starting with "!" when it
//               cannot be done. undo() puts that one item back as it was and returns a message.
// Deletes get a second confirm in ask-bridge.js before apply runs.
//
// No browser APIs and no app imports, so it runs in Node tests. ask.js passes in the app's own
// state, today's date, the daily ticks, the money categories, newTask and parseTask, then saves.

export const EDIT_ACTIONS = ['add_task', 'edit_task', 'move_task', 'complete_task', 'delete_task', 'set_tick', 'add_money', 'edit_money', 'delete_money'];
export const DELETE_ACTIONS = ['delete_task', 'delete_money'];
export const MAX_AHEAD = 7; // days ahead a task can be added or moved to (Ask Command sees 7 days ahead)
export const TICK_BACK = 7; // days back a tick can be changed (same as the Ticks screen)

const MONEY_WORDS = ['No money', 'Low', 'Makes money', 'Big earner'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const OPEN = (t) => t && (t.status === 'todo' || t.status === 'active');
const clone = (v) => JSON.parse(JSON.stringify(v));
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(new Date(`${s}T12:00:00`).getTime()) && new Date(`${s}T12:00:00`).toISOString().slice(0, 10) === s;

export function addDays(s, n) {
  const d = new Date(`${s}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayWords(s, today) {
  if (!s) return 'no deadline';
  if (s === today) return 'today';
  if (s === addDays(today, 1)) return 'tomorrow';
  if (s === addDays(today, -1)) return 'yesterday';
  const d = new Date(`${s}T12:00:00`);
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export const pounds = (n) => `£${Number(n).toLocaleString('en-GB', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const dur = (m) => (m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`);
const q = (s) => `"${String(s)}"`;
const c = (s) => (s && typeof s === 'object' ? s : {});
const str = (v) => String(v ?? '').trim();

export function makeEdits({ state: st, today, habits = [], cats = { in: [], out: [] }, newTask, parseTask, uid = () => newTask({}).id }) {
  // state may be a function returning the current state: the app swaps in a new object when it syncs.
  const S = () => (typeof st === 'function' ? st() : st);
  const days = () => S().days || (S().days = {});
  const getDay = (d) => days()[d] || (days()[d] = { tasks: [], manual: false, closed: false });

  function findTask(id) {
    for (const [date, day] of Object.entries(days())) {
      const i = (day.tasks || []).findIndex((t) => t.id === id);
      if (i >= 0) return { date, day, i, task: day.tasks[i] };
    }
    return null;
  }
  const findTx = (id) => {
    const tx = (S().money && S().money.tx) || [];
    const i = tx.findIndex((t) => t.id === id);
    return i >= 0 ? { i, tx: tx[i], list: tx } : null;
  };
  const habit = (id) => habits.find((h) => h.id === id);

  // A day he can plan on: today up to MAX_AHEAD days ahead, and not a closed day.
  function plannable(d) {
    if (!isYmd(d) || d < today || d > addDays(today, MAX_AHEAD)) return `!I can only put tasks on today or the next ${MAX_AHEAD} days.`;
    if (days()[d] && days()[d].closed) return `!${dayWords(d, today)[0].toUpperCase()}${dayWords(d, today).slice(1)} is already closed, so tasks cannot go on it.`;
    return null;
  }

  // Undo that puts one task back exactly where it was (and takes off any copy now elsewhere).
  function taskUndo(hit, before, what) {
    const snap = clone(before);
    return () => {
      const now = findTask(snap.id);
      if (now) now.day.tasks.splice(now.i, 1);
      const d = getDay(hit.date);
      d.tasks.splice(Math.min(hit.i, d.tasks.length), 0, snap);
      return `Undone. ${what}`;
    };
  }

  // ---------- task edits ----------
  function taskChanges(s, task) {
    const ch = c(s.changes);
    const out = [];
    const title = str(ch.title);
    if (title) {
      if (title.length > 140 || /[<>]/.test(title)) return '!That task name is not allowed.';
      if (title !== task.title) out.push(['title', title, `name ${q(task.title)} to ${q(title)}`]);
    }
    if (str(ch.mins)) {
      const m = Number(ch.mins);
      if (!Number.isInteger(m) || m < 5 || m > 600) return '!A task has to be between 5 minutes and 10 hours.';
      if (m !== task.mins) out.push(['mins', m, `length ${dur(task.mins)} to ${dur(m)}`]);
    }
    if (str(ch.deadline)) {
      const v = str(ch.deadline).toLowerCase() === 'none' ? null : str(ch.deadline);
      if (v !== null && (!isYmd(v) || v < addDays(today, -1) || v > addDays(today, 366))) return '!That deadline is not a date I can use.';
      if ((task.deadline || null) !== v) out.push(['deadline', v, `deadline ${dayWords(task.deadline, today)} to ${dayWords(v, today)}`]);
    }
    if (str(ch.money)) {
      const m = Number(ch.money);
      if (![0, 1, 2, 3].includes(m)) return '!That money level is not one the app has.';
      if (m !== (task.money ?? 1)) out.push(['money', m, `money ${MONEY_WORDS[task.money ?? 1]} to ${MONEY_WORDS[m]}`]);
    }
    return out;
  }

  const H = {};

  H.add_task = {
    preview(s) {
      const d = str(c(s.changes).day) || today;
      const bad = plannable(d);
      if (bad) return bad;
      const p = parseTask(str(s.value), d);
      if (!p || !p.title) return '!That task is empty.';
      return `Add ${q(p.title)} (${dur(p.mins)}) to ${dayWords(d, today)}.`;
    },
    apply(s) {
      const pv = H.add_task.preview(s);
      if (pv.startsWith('!')) return pv;
      const d = str(c(s.changes).day) || today;
      const p = parseTask(str(s.value), d);
      const day = getDay(d);
      const t = newTask({ title: p.title, mins: p.mins, deadline: p.deadline, money: p.money });
      if (day.manual) t.order = Math.max(0, ...day.tasks.map((x) => x.order ?? 0)) + 1;
      day.tasks.push(t);
      return {
        msg: `Added ${q(p.title)} to ${dayWords(d, today)}.`,
        undo: () => { const hit = findTask(t.id); if (hit) hit.day.tasks.splice(hit.i, 1); return `Undone. ${q(p.title)} is off the list.`; },
      };
    },
  };

  H.edit_task = {
    preview(s) {
      const hit = findTask(s.target);
      if (!hit) return '!That task is not there any more.';
      const ch = taskChanges(s, hit.task);
      if (typeof ch === 'string') return ch;
      if (!ch.length) return `!${q(hit.task.title)} already looks like that.`;
      return `Change ${q(hit.task.title)} (${dayWords(hit.date, today)}): ${ch.map((x) => x[2]).join(', ')}.`;
    },
    apply(s) {
      const pv = H.edit_task.preview(s);
      if (pv.startsWith('!')) return pv;
      const hit = findTask(s.target);
      const before = clone(hit.task);
      taskChanges(s, hit.task).forEach(([k, v]) => { hit.task[k] = v; });
      return { msg: `Saved. ${pv.replace(/^Change /, '')}`, undo: taskUndo(hit, before, `${q(before.title)} is back as it was.`) };
    },
  };

  H.move_task = {
    preview(s) {
      const hit = findTask(s.target);
      if (!hit) return '!That task is not there any more.';
      if (!OPEN(hit.task)) return `!${q(hit.task.title)} is not open, so it cannot be moved.`;
      const to = str(c(s.changes).day);
      const bad = plannable(to);
      if (bad) return bad;
      if (to === hit.date) return `!${q(hit.task.title)} is already on ${dayWords(to, today)}.`;
      return `Move ${q(hit.task.title)} from ${dayWords(hit.date, today)} to ${dayWords(to, today)}.${to > addDays(today, 1) ? ` It shows on Today from ${dayWords(to, today)}.` : ''}`;
    },
    apply(s) {
      const pv = H.move_task.preview(s);
      if (pv.startsWith('!')) return pv;
      const hit = findTask(s.target);
      const before = clone(hit.task);
      const to = str(c(s.changes).day);
      hit.day.tasks.splice(hit.i, 1);
      const t = hit.task;
      t.status = 'todo';
      delete t.order;
      const day = getDay(to);
      if (day.manual) t.order = Math.max(0, ...day.tasks.map((x) => x.order ?? 0)) + 1;
      day.tasks.push(t);
      return { msg: `Moved ${q(t.title)} to ${dayWords(to, today)}.`, undo: taskUndo(hit, before, `${q(t.title)} is back on ${dayWords(hit.date, today)}.`) };
    },
  };

  H.complete_task = {
    preview(s) {
      const hit = findTask(s.target);
      if (!hit) return '!That task is not there any more.';
      if (!OPEN(hit.task)) return `!${q(hit.task.title)} is not open, so it cannot be marked done.`;
      return `Mark ${q(hit.task.title)} (${dayWords(hit.date, today)}) as done.`;
    },
    apply(s) {
      const pv = H.complete_task.preview(s);
      if (pv.startsWith('!')) return pv;
      const hit = findTask(s.target);
      const before = clone(hit.task);
      hit.task.status = 'done';
      hit.task.doneAt = Date.now();
      return { msg: `Done. ${q(hit.task.title)} is ticked off.`, undo: taskUndo(hit, before, `${q(before.title)} is open again.`), date: hit.date, title: hit.task.title };
    },
  };

  H.delete_task = {
    preview(s) {
      const hit = findTask(s.target);
      if (!hit) return '!That task is not there any more.';
      return `Delete ${q(hit.task.title)} from ${dayWords(hit.date, today)}.`;
    },
    apply(s) {
      const pv = H.delete_task.preview(s);
      if (pv.startsWith('!')) return pv;
      const hit = findTask(s.target);
      const before = clone(hit.task);
      hit.day.tasks.splice(hit.i, 1);
      return { msg: `Deleted ${q(before.title)}.`, undo: taskUndo(hit, before, `${q(before.title)} is back on ${dayWords(hit.date, today)}.`) };
    },
  };

  // ---------- daily ticks ----------
  H.set_tick = {
    preview(s) {
      const h = habit(s.target);
      if (!h) return '!That daily tick is not one the app has.';
      const d = str(c(s.changes).date) || today;
      if (!isYmd(d) || d > today || d < addDays(today, -TICK_BACK)) return `!Ticks can only be changed for today and the last ${TICK_BACK} days.`;
      const on = s.value === 'on';
      if (s.value !== 'on' && s.value !== 'off') return '!That tick change does not make sense.';
      const now = !!(S().habits && S().habits[d] && S().habits[d][h.id]);
      if (now === on) return `!${q(h.label)} is already ${on ? 'ticked' : 'not ticked'} for ${dayWords(d, today)}.`;
      return `${on ? 'Tick' : 'Untick'} ${q(h.label)} for ${dayWords(d, today)}.`;
    },
    apply(s) {
      const pv = H.set_tick.preview(s);
      if (pv.startsWith('!')) return pv;
      const h = habit(s.target);
      const d = str(c(s.changes).date) || today;
      const set = (v) => {
        S().habits = S().habits || {};
        S().habits[d] = S().habits[d] || {};
        if (v) S().habits[d][h.id] = true;
        else delete S().habits[d][h.id];
      };
      const on = s.value === 'on';
      set(on);
      return { msg: `${on ? 'Ticked' : 'Unticked'} ${q(h.label)} for ${dayWords(d, today)}.`, undo: () => { set(!on); return `Undone. ${q(h.label)} is ${on ? 'not ticked' : 'ticked'} again.`; }, tick: on ? { date: d, id: h.id } : null };
    },
  };

  // ---------- money ----------
  const txLine = (t) => `${pounds(t.amount)} ${t.type}, ${t.cat}${t.note ? `, ${q(t.note)}` : ''}, ${dayWords(t.date, today)}`;

  // The finished transaction after the changes, or "!problem". For add, base is a blank one.
  function txAfter(s, base) {
    const ch = c(s.changes);
    const t = { ...base };
    if (str(ch.type)) {
      if (!['in', 'out'].includes(str(ch.type))) return '!Money has to be in or out.';
      t.type = str(ch.type);
    }
    if (str(ch.amount)) {
      const a = Number(str(ch.amount).replace(/[£,\s]/g, ''));
      if (!Number.isFinite(a) || a <= 0 || a > 1e7) return '!That amount is not one I can use.';
      t.amount = Math.round(a * 100) / 100;
    }
    if (str(ch.cat)) t.cat = str(ch.cat);
    if ('note' in ch && str(ch.note)) {
      if (str(ch.note).length > 80 || /[<>]/.test(ch.note)) return '!That note is not allowed.';
      t.note = str(ch.note);
    }
    if (str(ch.date)) {
      if (!isYmd(str(ch.date)) || str(ch.date) > today || str(ch.date) < addDays(today, -400)) return '!Pick today or an earlier date, within the last year.';
      t.date = str(ch.date);
    }
    if (!t.type || !(t.amount > 0)) return '!I need money in or out, and an amount.';
    if (!(cats[t.type] || []).includes(t.cat)) {
      // A type change with no new category: fall back to that side's "Other".
      if (!str(ch.cat) && base.type && base.type !== t.type) t.cat = t.type === 'in' ? 'Other income' : 'Other';
      else return `!"${t.cat || ''}" is not a ${t.type === 'in' ? 'money in' : 'money out'} category. Use one of: ${(cats[t.type] || []).join(', ')}.`;
    }
    return t;
  }

  H.add_money = {
    preview(s) {
      const t = txAfter(s, { type: '', amount: 0, cat: '', note: '', date: today, recurring: false });
      if (typeof t === 'string') return t;
      return `Add ${txLine(t)}.`;
    },
    apply(s) {
      const pv = H.add_money.preview(s);
      if (pv.startsWith('!')) return pv;
      const t = { id: uid(), ...txAfter(s, { type: '', amount: 0, cat: '', note: '', date: today, recurring: false }) };
      S().money = S().money || { tx: [] };
      S().money.tx.push(t);
      return {
        msg: `Added ${pounds(t.amount)} ${t.type}.`,
        undo: () => { const hit = findTx(t.id); if (hit) hit.list.splice(hit.i, 1); return `Undone. The ${pounds(t.amount)} is off the Money list.`; },
      };
    },
  };

  H.edit_money = {
    preview(s) {
      const hit = findTx(s.target);
      if (!hit) return '!That money entry is not there any more.';
      const t = txAfter(s, hit.tx);
      if (typeof t === 'string') return t;
      const diffs = [];
      if (t.type !== hit.tx.type) diffs.push(`money ${hit.tx.type} to money ${t.type}`);
      if (t.amount !== hit.tx.amount) diffs.push(`amount ${pounds(hit.tx.amount)} to ${pounds(t.amount)}`);
      if (t.cat !== hit.tx.cat) diffs.push(`category ${hit.tx.cat} to ${t.cat}`);
      if ((t.note || '') !== (hit.tx.note || '')) diffs.push(`note ${q(hit.tx.note || '')} to ${q(t.note)}`);
      if (t.date !== hit.tx.date) diffs.push(`date ${dayWords(hit.tx.date, today)} to ${dayWords(t.date, today)}`);
      if (!diffs.length) return '!That money entry already looks like that.';
      return `Change ${txLine(hit.tx)}: ${diffs.join(', ')}.`;
    },
    apply(s) {
      const pv = H.edit_money.preview(s);
      if (pv.startsWith('!')) return pv;
      const hit = findTx(s.target);
      const before = clone(hit.tx);
      Object.assign(hit.tx, txAfter(s, hit.tx));
      return {
        msg: `Saved. ${pv.replace(/^Change /, '')}`,
        undo: () => {
          const now = findTx(before.id);
          if (now) now.list[now.i] = clone(before);
          else S().money.tx.splice(Math.min(hit.i, S().money.tx.length), 0, clone(before));
          return `Undone. That entry is back to ${pounds(before.amount)} ${before.type}.`;
        },
      };
    },
  };

  H.delete_money = {
    preview(s) {
      const hit = findTx(s.target);
      if (!hit) return '!That money entry is not there any more.';
      return `Delete ${txLine(hit.tx)}.`;
    },
    apply(s) {
      const pv = H.delete_money.preview(s);
      if (pv.startsWith('!')) return pv;
      const hit = findTx(s.target);
      const [gone] = hit.list.splice(hit.i, 1);
      const before = clone(gone);
      return {
        msg: `Deleted ${pounds(before.amount)} ${before.type}.`,
        undo: () => { if (!findTx(before.id)) S().money.tx.splice(Math.min(hit.i, S().money.tx.length), 0, before); return `Undone. ${pounds(before.amount)} ${before.type} is back.`; },
      };
    },
  };

  return H;
}
