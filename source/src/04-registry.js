/* ============================================================
   AGS CRM · registers (table + board views), tasks, export
   ============================================================ */
const VS = {};
const vs = mod => VS[mod] || (VS[mod] = { q: '', f: {}, sort: SCHEMA[mod].sortDefault || null, page: 1, mode: mod === 'tasks' ? 'queue' : 'table', check: null, preset: null });
const PAGE = 25;

/* Control-checklist rules. Used by the dashboard and as register filters. */
const CHECKS = {
  leads_followup: { mod: 'leads', label: 'Every live lead has an owner and a next follow-up date', pool: r => LIVE_LEAD(r.status), bad: r => !r.assigned_to || !r.next_followup },
  clients_agreement: { mod: 'clients', label: 'Every active client has a signed service agreement', pool: r => r.status === 'Active', bad: r => r.agreement_signed !== 'Yes' },
  cases_next: { mod: 'cases', label: 'Every open case has a stage, consultant and next action', pool: r => Calc.isOpenCase(r), bad: r => !r.stage || !r.consultant || !r.next_action },
  pay_verified: { mod: 'payments', label: 'All client payments are receipted and verified by finance', pool: r => +r.received > 0, bad: r => !r.receipt_no || r.verified !== 'Yes' },
  partner_dd: { mod: 'partners', label: 'Partner due diligence and data terms are complete before data is shared', pool: r => r.status === 'Active', bad: r => r.dd_status !== 'Completed' || r.data_terms !== 'Yes' },
  agent_agr: { mod: 'agents', label: 'Active agents are under a signed agreement', pool: r => r.status === 'Active', bad: r => r.agreement_signed !== 'Yes' },
  consent: { mod: 'clients', label: 'Client consent is recorded for every active client', pool: r => r.status === 'Active', bad: r => r.consent_status !== 'Obtained' },
};

function sortVal(fld, r, mod) {
  if (mod && Scope.hide(mod, fld.k, r)) return 0;
  if (fld.t === 'calc') return fld.calc(r);
  if (fld.t === 'ref') return (Repo.label(fld.to, r[fld.k]) || '').toLowerCase();
  if (['money', 'num', 'score'].includes(fld.t)) return +r[fld.k] || 0;
  return String(r[fld.k] ?? '').toLowerCase();
}
function searchText(mod, r) {
  return SCHEMA[mod].fields.filter(f => f.t !== 'calc' && !Scope.hide(mod, f.k, r)).map(f => f.t === 'ref' ? Repo.label(f.to, r[f.k]) + ' ' + (r[f.k] || '') : Array.isArray(r[f.k]) ? r[f.k].join(' ') : r[f.k]).join(' ').toLowerCase();
}
function filteredRows(mod) {
  const s = vs(mod); let rows = Scope.rows(mod);
  if (s.check) { const c = CHECKS[s.check]; rows = rows.filter(r => c.pool(r) && c.bad(r)); }
  if (s.preset) rows = rows.filter(s.preset.test);
  Object.entries(s.f).forEach(([k, v]) => { if (v) rows = rows.filter(r => String(r[k] ?? '') === v); });
  if (s.q) { const q = s.q.toLowerCase().split(/\s+/).filter(Boolean); rows = rows.filter(r => { const t = searchText(mod, r); return q.every(w => t.includes(w)); }); }
  const sort = s.sort || { k: 'id', dir: mod === 'comms' ? -1 : 1 };
  const fld = getFld(mod, sort.k) || getFld(mod, 'id');
  return [...rows].sort((a, b) => { const x = sortVal(fld, a, mod), y = sortVal(fld, b, mod); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir || (a.id > b.id ? 1 : -1); });
}

function filterSelect(mod, k) {
  const fld = getFld(mod, k); const s = vs(mod);
  let opts = fld.t === 'ref' ? [...new Set(Scope.rows(mod).map(r => r[k]).filter(Boolean))].map(id => [id, Repo.label(fld.to, id)]) : (fld.opts || Repo.listFor(fld.list)).map(o => [o, o]);
  return `<select class="${s.f[k] ? 'active' : ''}" data-act-change="filter" data-k="${k}" aria-label="Filter by ${esc(fld.l)}"><option value="">${esc(fld.l)}: all</option>${opts.map(([v, l]) => `<option value="${esc(v)}" ${s.f[k] === v ? 'selected' : ''}>${esc(fld.l)}: ${esc(l)}</option>`).join('')}</select>`;
}

/* Summary strip above a register */
function summaryStrip(mod, rows) {
  const chip = (label, val, tone = '') => `<div class="sum ${tone}"><span>${esc(label)}</span><b>${val}</b></div>`;
  if (mod === 'payments') {
    const rs = Scope.rows('payments');
    const due = rs.filter(p => p.status !== 'Cancelled').reduce((s, p) => s + Calc.disp(p.due_amount, p.currency), 0);
    const got = rs.reduce((s, p) => s + Calc.disp(p.received, p.currency) - Calc.disp(p.refund, p.currency), 0);
    const bal = rs.filter(p => !['Cancelled', 'Refunded'].includes(p.status)).reduce((s, p) => s + Calc.disp(Calc.payBalance(p), p.currency), 0);
    const od = rs.filter(p => p.status === 'Overdue').length; const D = Repo.settings.displayCurrency;
    return `<div class="sums">${chip('Invoiced', esc(money(due, D)))}${chip('Received (net of refunds)', esc(money(got, D)), 'good')}${chip('Outstanding', esc(money(bal, D)), 'warn')}${chip('Overdue invoices', od, od ? 'bad' : '')}<p class="mute small sums-note">All totals converted to ${esc(D)} at the rates in Settings.</p></div>`;
  }
  if (mod === 'docs') {
    const all = Scope.rows('docs'); const exp = all.filter(d => d.expiry && d.expiry >= today() && daysBetween(today(), d.expiry) <= 60).length;
    return `<div class="sums">${chip('Documents', all.length)}${chip('Awaiting client', all.filter(d => d.status === 'Requested').length, 'warn')}${chip('Under review', all.filter(d => d.status === 'Under Review' || d.status === 'Received').length)}${chip('Expired', all.filter(d => d.status === 'Expired').length, 'bad')}${chip('Expiring in 60 days', exp, exp ? 'warn' : '')}</div>`;
  }
  if (mod === 'agents') {
    const all = Scope.rows('agents'); const D = Repo.settings.displayCurrency;
    const due = all.reduce((s, a) => s + Calc.disp(a.comm_due, a.comm_ccy), 0), paid = all.reduce((s, a) => s + Calc.disp(a.comm_paid, a.comm_ccy), 0);
    if (Scope.role() === 'Consultant') return `<div class="sums">${chip('Active agents', all.filter(a => a.status === 'Active').length)}${chip('Leads referred', all.reduce((n, a) => n + Repo.list('leads').filter(l => l.agent_id === a.id).length, 0))}</div>`;
    return `<div class="sums">${chip('Active agents', all.filter(a => a.status === 'Active').length)}${chip('Commission due', esc(money(due, D)))}${chip('Commission paid', esc(money(paid, D)), 'good')}${chip('Unpaid commission', esc(money(Math.max(0, due - paid), D)), 'warn')}</div>`;
  }
  return '';
}

function registryHTML(mod) {
  const s = SCHEMA[mod], st = vs(mod), can = Scope.can(mod, true);
  const rows = filteredRows(mod);
  return `<div class="page-head"><div><h1>${esc(s.label)}</h1><p class="mute" id="reg-count"></p></div><div class="head-actions">
    ${s.board ? `<div class="seg" role="group" aria-label="View"><button class="${st.mode === 'table' ? 'on' : ''}" data-act="mode" data-mode="table">${icon('table', 16)}Table</button><button class="${st.mode === 'board' ? 'on' : ''}" data-act="mode" data-mode="board">${icon('board', 16)}Board</button></div>` : ''}
    <button class="btn" data-act="export" data-mod="${mod}">${icon('copy', 16)}Export CSV</button>
    ${can ? `<button class="btn primary" data-act="new" data-mod="${mod}">${icon('plus', 16)}New ${esc(s.singular.toLowerCase())}</button>` : ''}</div></div>
    ${summaryStrip(mod, rows)}
    <div class="toolbar"><label class="search">${icon('search', 16)}<input id="reg-q" type="search" placeholder="Search ${esc(s.label.toLowerCase())}" value="${esc(st.q)}" aria-label="Search"></label>${s.filters.filter(k => !Scope.hide(mod, k)).map(k => filterSelect(mod, k)).join('')}<button class="btn ghost" data-act="clear-filters">Clear</button></div>
    <div id="reg-banner"></div><div id="reg-body"></div>`;
}

function bannerHTML(mod) {
  const st = vs(mod); const parts = [];
  if (st.check) parts.push(`Showing exceptions: ${esc(CHECKS[st.check].label)}`);
  if (st.preset) parts.push(esc(st.preset.label));
  return parts.length ? `<div class="banner">${icon('warn', 16)}<span>${parts.join(' · ')}</span><button class="btn sm" data-act="clear-filters">Show all</button></div>` : '';
}

function tableHTML(mod, rows) {
  const s = SCHEMA[mod], st = vs(mod);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)); st.page = Math.min(st.page, pages);
  const slice = rows.slice((st.page - 1) * PAGE, st.page * PAGE);
  const cols = s.cols.filter(k => !Scope.hide(mod, k)).map(k => getFld(mod, k));
  if (!rows.length) return `<div class="empty">${icon('search', 28)}<h3>No records match</h3><p class="mute">Clear the filters or create a new ${esc(s.singular.toLowerCase())}.</p></div>`;
  const sort = st.sort || { k: 'id', dir: 1 };
  return `<div class="table-wrap"><table class="tbl"><thead><tr>${cols.map(c => `<th><button data-act="sort" data-k="${c.k}" aria-label="Sort by ${esc(c.l)}">${esc(c.l)}${sort.k === c.k ? `<i class="sort">${sort.dir > 0 ? '▲' : '▼'}</i>` : ''}</button></th>`).join('')}</tr></thead>
    <tbody>${slice.map(r => `<tr data-act="open" data-mod="${mod}" data-id="${esc(r.id)}" tabindex="0">${cols.map((c, i) => `<td data-label="${esc(c.l)}" class="${['money', 'calc'].includes(c.t) ? 'num' : ''} ${['date', 'datetime', 'money', 'calc', 'score'].includes(c.t) ? 'nw' : ''}">${Scope.hide(mod, c.k, r) ? '<span class="mute" title="Not shown for this role">—</span>' : cell(mod, c, r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="pager"><span class="mute small">${(st.page - 1) * PAGE + 1}–${Math.min(rows.length, st.page * PAGE)} of ${rows.length}</span><span class="grow"></span><button class="btn sm" data-act="page" data-d="-1" ${st.page <= 1 ? 'disabled' : ''}>Previous</button><span class="small">Page ${st.page} of ${pages}</span><button class="btn sm" data-act="page" data-d="1" ${st.page >= pages ? 'disabled' : ''}>Next</button></div>`;
}

function boardHTML(mod, rows) {
  const s = SCHEMA[mod], k = s.board; const fld = getFld(mod, k);
  const cols = Repo.listFor(fld.list); const w = Scope.can(mod, true);
  const card = r => {
    if (mod === 'leads') return `<article class="card" ${w ? 'draggable="true"' : ''} data-id="${esc(r.id)}" data-act="open" data-mod="leads"><div class="card-t">${esc(r.full_name)}</div><div class="mute small">${esc(r.service)}${r.destination ? ' → ' + esc(r.destination) : ''}</div><div class="card-m">${pill(r.priority)}<span class="small ${r.next_followup && r.next_followup < today() && LIVE_LEAD(r.status) ? 'late' : 'mute'}">${r.next_followup ? fmtDate(r.next_followup) : ''}</span></div><div class="card-f"><span class="avatar" title="${esc(Repo.label('staff', r.assigned_to))}">${esc(initials(Repo.label('staff', r.assigned_to)))}</span><span class="mute small">${esc(r.source)}</span></div></article>`;
    return `<article class="card" ${w ? 'draggable="true"' : ''} data-id="${esc(r.id)}" data-act="open" data-mod="cases"><div class="card-t">${esc(Repo.label('clients', r.client_id))}</div><div class="mute small"><span class="mono">${esc(r.id)}</span> · ${esc(r.case_type)}${r.destination ? ' → ' + esc(r.destination) : ''}</div><div class="card-m">${pill(r.outcome)}<span class="small ${r.next_due && r.next_due < today() && Calc.isOpenCase(r) ? 'late' : 'mute'}">${r.next_due ? fmtDate(r.next_due) : ''}</span></div><div class="card-f"><span class="avatar" title="${esc(Repo.label('staff', r.consultant))}">${esc(initials(Repo.label('staff', r.consultant)))}</span><span class="mute small">${esc(r.next_action || '')}</span></div></article>`;
  };
  return `<div class="board" data-mod="${mod}">${cols.map(c => { const items = rows.filter(r => r[k] === c); return `<section class="col" data-val="${esc(c)}"><header><span class="pill t-${toneOf(c)}">${esc(c)}</span><b>${items.length}</b></header><div class="col-body">${items.map(card).join('') || '<p class="mute small col-empty">Drop here</p>'}</div></section>`; }).join('')}</div>`;
}
const initials = n => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();

function renderRegistryBody(mod) {
  const rows = filteredRows(mod), st = vs(mod);
  $('#reg-count').textContent = `${rows.length} ${rows.length === 1 ? 'record' : 'records'}${Scope.role() === 'Consultant' && ['leads', 'clients', 'cases', 'tasks', 'comms', 'docs'].includes(mod) ? ' assigned to you' : ''}`;
  $('#reg-banner').innerHTML = bannerHTML(mod);
  $('#reg-body').innerHTML = (SCHEMA[mod].board && st.mode === 'board') ? boardHTML(mod, rows) : tableHTML(mod, rows);
}

/* ---------- Tasks ---------- */
function tasksHTML() {
  const st = vs('tasks'), can = Scope.can('tasks', true);
  const mod = 'tasks';
  return `<div class="page-head"><div><h1>Tasks &amp; Follow-ups</h1><p class="mute" id="reg-count"></p></div><div class="head-actions">
    <div class="seg" role="group" aria-label="View"><button class="${st.mode !== 'table' ? 'on' : ''}" data-act="mode" data-mode="queue">${icon('check', 16)}Queue</button><button class="${st.mode === 'table' ? 'on' : ''}" data-act="mode" data-mode="table">${icon('table', 16)}Table</button></div>
    <button class="btn" data-act="export" data-mod="tasks">${icon('copy', 16)}Export CSV</button>${can ? `<button class="btn primary" data-act="new" data-mod="tasks">${icon('plus', 16)}New task</button>` : ''}</div></div>
    <div class="toolbar"><label class="search">${icon('search', 16)}<input id="reg-q" type="search" placeholder="Search tasks" value="${esc(st.q)}" aria-label="Search"></label>${SCHEMA.tasks.filters.map(k => filterSelect(mod, k)).join('')}<button class="btn ghost" data-act="clear-filters">Clear</button></div><div id="reg-banner"></div><div id="reg-body"></div>`;
}
function queueHTML(rows) {
  const T = today(), wk = addDays(T, 7);
  const open = rows.filter(r => !CLOSED_TASK(r.status)).sort((a, b) => (a.due || '9') > (b.due || '9') ? 1 : -1);
  const groups = [['Overdue', open.filter(r => r.due && r.due < T), 'bad'], ['Due today', open.filter(r => r.due === T), 'hot'], ['Next 7 days', open.filter(r => r.due > T && r.due <= wk), 'info'], ['Later', open.filter(r => r.due > wk), 'neutral'], ['No due date', open.filter(r => !r.due), 'neutral']];
  const done = rows.filter(r => r.status === 'Completed').sort((a, b) => (b.completed || '') > (a.completed || '') ? 1 : -1).slice(0, 8);
  const can = Scope.can('tasks', true);
  const row = r => `<div class="task ${r.status === 'Completed' ? 'done' : ''}"><button class="tick ${r.status === 'Completed' ? 'on' : ''}" ${can ? '' : 'disabled'} data-act="task-toggle" data-id="${esc(r.id)}" aria-label="${r.status === 'Completed' ? 'Reopen' : 'Mark complete'}">${r.status === 'Completed' ? icon('ok', 20) : '<span></span>'}</button>
    <a href="#" class="task-main" data-act="open" data-mod="tasks" data-id="${esc(r.id)}"><b>${esc(r.title)}</b><span class="mute small">${esc(r.type)}${r.party ? ' · ' + esc(r.party) : ''}${r.related_id ? ' · ' + esc(r.related_id) : ''}</span></a>
    <span class="avatar" title="${esc(Repo.label('staff', r.assigned_to))}">${esc(initials(Repo.label('staff', r.assigned_to)))}</span>${pill(r.priority)}${pill(r.status)}<span class="small due ${r.due && r.due < T && !CLOSED_TASK(r.status) ? 'late' : 'mute'}">${r.due ? fmtDate(r.due) : ''}</span></div>`;
  return groups.map(([t, list, tone]) => list.length ? `<section class="tgroup"><h3><span class="pill t-${tone}">${t}</span> <span class="count">${list.length}</span></h3>${list.map(row).join('')}</section>` : '').join('') +
    (done.length ? `<section class="tgroup"><h3><span class="pill t-good">Recently completed</span></h3>${done.map(row).join('')}</section>` : '') +
    (!open.length && !done.length ? `<div class="empty">${icon('check', 28)}<h3>No tasks</h3><p class="mute">Nothing matches your filters.</p></div>` : '');
}
ACT['task-toggle'] = el => {
  const t = Repo.get('tasks', el.dataset.id); const done = t.status === 'Completed';
  Repo.update('tasks', t.id, done ? { status: 'In Progress', completed: '' } : { status: 'Completed', completed: today() });
  toast(done ? 'Task reopened' : 'Task completed'); App.render(true);
};

/* ---------- Registry actions ---------- */
ACT.mode = el => { vs(App.route).mode = el.dataset.mode; App.render(); };
ACT.new = el => openForm(el.dataset.mod, null, {});
ACT.sort = el => { const st = vs(App.route), k = el.dataset.k; st.sort = (st.sort && st.sort.k === k) ? { k, dir: -st.sort.dir } : { k, dir: 1 }; st.page = 1; renderRegistryBody(App.route); };
ACT.page = el => { const st = vs(App.route); st.page += +el.dataset.d; renderRegistryBody(App.route); $('#reg-body').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
ACT['clear-filters'] = () => { const st = vs(App.route); st.q = ''; st.f = {}; st.check = null; st.preset = null; st.page = 1; App.render(); };
const CHANGE = {};
function renderTasksBody() {
  const st = vs('tasks'), rows = filteredRows('tasks');
  $('#reg-count').textContent = `${rows.filter(r => !CLOSED_TASK(r.status)).length} open · ${rows.filter(r => r.status === 'Completed').length} completed`;
  $('#reg-banner').innerHTML = bannerHTML('tasks');
  $('#reg-body').innerHTML = st.mode === 'table' ? tableHTML('tasks', rows) : queueHTML(rows);
}
document.addEventListener('input', e => {
  if (e.target.id === 'reg-q') { const st = vs(App.route); st.q = e.target.value; st.page = 1; App.route === 'tasks' ? renderTasksBody() : renderRegistryBody(App.route); }
});

/* Drag and drop on boards */
let dragId = null;
document.addEventListener('dragstart', e => { const c = e.target.closest?.('.card'); if (!c) return; dragId = c.dataset.id; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (_) { } c.classList.add('drag'); });
document.addEventListener('dragend', e => { e.target.closest?.('.card')?.classList.remove('drag'); $$('.col.over').forEach(c => c.classList.remove('over')); });
document.addEventListener('dragover', e => { const col = e.target.closest?.('.col'); if (col && dragId) { e.preventDefault(); $$('.col.over').forEach(c => c !== col && c.classList.remove('over')); col.classList.add('over'); } });
document.addEventListener('drop', e => {
  const col = e.target.closest?.('.col'); if (!col || !dragId) return; e.preventDefault();
  const mod = col.closest('.board').dataset.mod, key = SCHEMA[mod].board, val = col.dataset.val, r = Repo.get(mod, dragId); dragId = null;
  if (!r || r[key] === val) return App.render(true);
  if (mod === 'leads') {
    if (r.status === 'Converted') return toast('A converted lead cannot move back. Open the client instead.', 'err');
    if (val === 'Converted') return convertLead(r.id);
    const patch = { [key]: val }; if (LIVE_LEAD(val) && !r.next_followup) { patch.next_followup = addDays(null, 3); patch.next_action = r.next_action || 'Follow up'; }
    Repo.update(mod, r.id, patch); toast(`${r.full_name} moved to ${val}`);
  } else { Repo.update(mod, r.id, applyRules(mod, { ...r, [key]: val }, r)); toast(`${r.id} moved to ${val}`); }
  App.render(true);
});

/* ---------- CSV export (copy, since the preview blocks file downloads) ---------- */
function toCSV(mod, rows) {
  const flds = SCHEMA[mod].fields.filter(f => !Scope.hide(mod, f.k));
  const q = v => { v = v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const val = (f, r) => Scope.hide(mod, f.k, r) ? '' : f.t === 'calc' ? f.calc(r) : f.t === 'ref' ? (Repo.label(f.to, r[f.k]) || '') : r[f.k];
  return [flds.map(f => q(f.l)).join(','), ...rows.map(r => flds.map(f => q(val(f, r))).join(','))].join('\n');
}
function copyText(text, done) {
  const fallback = () => { const ta = $('#export-text'); if (ta) { ta.select(); try { document.execCommand('copy'); done?.(true); } catch (e) { done?.(false); } } };
  try { navigator.clipboard.writeText(text).then(() => done?.(true), fallback); } catch (e) { fallback(); }
}
ACT.export = el => {
  const mod = el.dataset.mod, rows = filteredRows(mod), csv = toCSV(mod, rows);
  openModal({ title: `Export ${SCHEMA[mod].label}`, wide: true, body: `<p class="mute">${rows.length} records with the current filters. Copy this into a spreadsheet or save it as a .csv file.</p><textarea id="export-text" class="export-box" readonly rows="12">${esc(csv)}</textarea>`, footer: `<button class="btn" data-act="close-modal">Close</button><button class="btn primary" data-act="copy-export">${icon('copy', 16)}Copy to clipboard</button>` });
};
ACT['copy-export'] = () => copyText($('#export-text').value, ok => toast(ok ? 'Copied to clipboard' : 'Select the text and copy it manually', ok ? 'ok' : 'err'));
