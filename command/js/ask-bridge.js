// Turns Claude's suggestions (from the `ask` function) into Ask Command buttons.
// Nothing happens until John taps. Risky ones (big ad budget rises, a target that accepts losing
// ads) need a second tap after a plain warning.
// Changes to his own things (tasks, ticks, money: see ask-edits.js) show exactly what will change
// above the button, worked out from this device's data, apply in one tap and come back with Undo.
// Deletes always need a second tap.
//
// Used by js/ask.js in live mode. It does not import the app: ask.js passes in its own btn() and
// say() helpers, a handlers object for the settings buttons and an edits object for the rest.

export const SETTING_ACTIONS = ['backup', 'set_sound', 'set_theme', 'set_tone', 'set_deep_days', 'set_deep_time', 'open', 'turn_on_reminders', 'set_ad_budget', 'set_target_roas'];
export const EDIT_NAMES = ['add_task', 'edit_task', 'move_task', 'complete_task', 'delete_task', 'set_tick', 'add_money', 'edit_money', 'delete_money'];
export const ACTION_NAMES = [...SETTING_ACTIONS, ...EDIT_NAMES];
const DELETES = ['delete_task', 'delete_money'];

// handlers[action](value) does a settings change and returns a short confirmation (or an error
// string starting with "!" to show instead).
// edits[action] = { preview(s), apply(s) } (see ask-edits.js). after() runs after every applied
// change or undo (ask.js saves and redraws there).
export function liveButtons(suggestions, { btn, say, handlers = {}, edits = {}, after = () => {} }) {
  const list = Array.isArray(suggestions) ? suggestions : [];
  const out = [];
  for (const s of list) {
    if (!s || !ACTION_NAMES.includes(s.action)) continue;
    const edit = EDIT_NAMES.includes(s.action) ? edits[s.action] : null;
    if (edit) {
      let preview;
      try { preview = edit.preview(s); } catch { preview = '!'; }
      if (typeof preview !== 'string' || preview.startsWith('!')) continue; // stale or impossible: no button
      out.push(editButton(s, edit, preview, { btn, say, after }));
      continue;
    }
    if (typeof handlers[s.action] !== 'function') continue;
    const run = () => {
      let msg;
      try {
        msg = handlers[s.action](s.value);
      } catch {
        msg = '!That did not work. Nothing was changed.';
      }
      if (typeof msg === 'string' && msg.startsWith('!')) say(msg.slice(1));
      else say(msg || 'Done.');
    };
    if (!s.risky) { out.push(btn(s.label, run, 'primary')); continue; }
    out.push(btn(s.label, () => {
      say(`${s.warning} Are you sure?`, [
        btn('Yes, I understand. Do it', run, 'danger'),
        btn('No, leave it', () => say('Fine, nothing changed.')),
      ]);
    }, 'ghost'));
  }
  return out;
}

function editButton(s, edit, preview, { btn, say, after }) {
  const run = () => {
    let r;
    try {
      r = edit.apply(s);
    } catch {
      r = '!That did not work. Nothing was changed.';
    }
    if (typeof r === 'string') { say(r.startsWith('!') ? r.slice(1) : r); return; }
    after(r);
    let undone = false;
    say(r.msg, [btn('Undo', () => {
      if (undone) return;
      undone = true;
      let m;
      try { m = r.undo(); } catch { m = 'Undo did not work. Change it back on the screen itself.'; }
      after(null);
      say(m);
    }, 'ghost')], { undoable: true });
  };
  const isDelete = DELETES.includes(s.action);
  const tap = () => {
    if (isDelete) {
      // Second confirm, with the exact item worked out again now.
      let now;
      try { now = edit.preview(s); } catch { now = '!That is not there any more. Nothing was changed.'; }
      if (now.startsWith('!')) { say(now.slice(1)); return; }
      say(`${now} Are you sure?`, [
        btn('Yes, delete it', run, 'danger'),
        btn('No, keep it', () => say('Fine, nothing deleted.')),
      ]);
      return;
    }
    if (s.risky) {
      say(`${s.warning || 'Check this carefully.'} ${preview} Are you sure?`, [
        btn('Yes, I understand. Do it', run, 'danger'),
        btn('No, leave it', () => say('Fine, nothing changed.')),
      ]);
      return;
    }
    run();
  };
  const b = btn(isDelete ? `Delete ${shortLabel(s.label)}` : s.label, tap, isDelete ? 'danger-ghost' : 'primary');
  b.note = preview;
  b.own = true; // tapping it leaves the other suggestions on the message
  return b;
}

const shortLabel = (l) => String(l || '').replace(/^delete\s+/i, '').trim() || 'it';

// Keeps the chat history in the shape the ask function expects, including whether each reply
// pushed back (so the server knows a warning was already given).
export function historyFrom(log, limit = 12) {
  return log
    .filter((m) => (m.who === 'me' || m.who === 'cmd') && m.text && !m.local)
    .slice(-limit)
    .map((m) => (m.who === 'me' ? { role: 'user', content: m.text } : { role: 'assistant', content: m.text, pushedBack: !!m.pushedBack }));
}
