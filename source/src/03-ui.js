/* ============================================================
   AGS CRM · shared UI: cells, forms, modal, drawer, toast
   ============================================================ */
const ACT = {};            /* data-act handlers */
const UI = { modal: null, drawer: null, stack: [], tab: 'details' };

const PILL_LISTS = new Set(['leadStatus', 'priority', 'clientStatus', 'caseStage', 'caseOutcome', 'taskStatus', 'paymentStatus', 'documentStatus', 'partnerStatus', 'agentStatus', 'staffStatus', 'dueDiligence', 'agreementStatus', 'consentStatus']);
const pill = v => v ? `<span class="pill t-${toneOf(v)}">${esc(v)}</span>` : '';
const openLink = (mod, id, txt) => id ? `<a href="#" class="lk" data-act="open" data-mod="${mod}" data-id="${esc(id)}">${esc(txt ?? id)}</a>` : '';
const linkTarget = id => { const p = String(id || '').match(/^AGS-([LCA])-/); return p ? { L: 'leads', C: 'clients', A: 'cases' }[p[1]] : null; };
const getFld = (mod, k) => SCHEMA[mod].fields.find(x => x.k === k);

/* Is the record still open? Used to decide whether an old date is "late". */
function isOpenRec(mod, r) {
  if (mod === 'leads') return LIVE_LEAD(r.status);
  if (mod === 'tasks') return !CLOSED_TASK(r.status);
  if (mod === 'cases') return Calc.isOpenCase(r);
  if (mod === 'comms') return r.followup === 'Yes';
  if (mod === 'agents') return r.status === 'Active';
  return true;
}
const LATE_KEYS = new Set(['next_followup', 'due', 'next_due', 'followup_date', 'next_review']);

function cell(mod, fld, r, plain) {
  let v = fld.t === 'calc' ? fld.calc(r) : r[fld.k];
  const dash = '<span class="mute">—</span>';
  switch (fld.t) {
    case 'id': return `<span class="mono">${esc(v)}</span>`;
    case 'date': case 'datetime': {
      if (!v) return dash; const s = fld.t === 'date' ? fmtDate(v) : fmtDateTime(v);
      return (LATE_KEYS.has(fld.k) && v.slice(0, 10) < today() && isOpenRec(mod, r)) ? `<span class="late">${esc(s)}</span>` : esc(s);
    }
    case 'select': if (!v) return dash; return (fld.list && PILL_LISTS.has(fld.list)) ? pill(v) : esc(v);
    case 'ref': {
      if (!v) return dash;
      const lab = Repo.label(fld.to, v);
      return (fld.to === 'staff' || plain) ? esc(lab) : openLink(fld.to, v, fld.to === 'cases' ? v : lab);
    }
    case 'link': { if (!v) return dash; const m = linkTarget(v); return m ? openLink(m, v, v) : esc(v); }
    case 'money': return (v === '' || v == null || +v === 0) ? dash : esc(money(v, r[fld.ccy]));
    case 'calc':
      if (fld.k === 'overdue') return v > 0 ? `<span class="late">${v}d late</span>` : dash;
      if (fld.money) return esc(money(v, r[fld.money]));
      if (fld.fmt === 'kes') return v ? esc(money(v, 'KES')) : dash;
      return v === 0 || v === '' ? dash : esc(v);
    case 'score': return v ? `<span class="dots" title="${v} of 5">${'●'.repeat(v)}<i>${'●'.repeat(5 - v)}</i></span>` : dash;
    case 'multi': return Array.isArray(v) && v.length ? esc(v.join(', ')) : dash;
    case 'num': return v === '' || v == null ? dash : esc(v);
    case 'area': return v ? esc(String(v).length > 90 ? String(v).slice(0, 90) + '…' : v) : dash;
    default: return v ? esc(v) : dash;
  }
}

/* ---------- Toast ---------- */
function toast(msg, type = 'ok') {
  const el = document.createElement('div'); el.className = 'toast ' + type; el.setAttribute('role', 'status');
  el.innerHTML = icon(type === 'err' ? 'warn' : 'ok', 18) + `<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el); setTimeout(() => el.classList.add('out'), 3200); setTimeout(() => el.remove(), 3700);
}

/* ---------- Modal ---------- */
function openModal({ title, body, footer = '', wide = false, cls = '' }) {
  closeModal();
  const m = document.createElement('div'); m.className = 'overlay'; m.id = 'modal';
  m.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="icon-btn" data-act="close-modal" aria-label="Close">${icon('x')}</button></header><div class="modal-body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</div>`;
  document.body.appendChild(m); UI.modal = m;
  const first = $('input:not([type=hidden]):not([disabled]),select,textarea', m); if (first && !('ontouchstart' in window)) first.focus();
  return m;
}
function closeModal() { if (UI.modal) { UI.modal.remove(); UI.modal = null; } }
function confirmBox(title, msg, okLabel, fn, danger) {
  openModal({ title, body: `<p class="confirm-msg">${msg}</p>`, footer: `<button class="btn" data-act="close-modal">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="confirm-ok">${esc(okLabel)}</button>`, cls: 'small' });
  $('#confirm-ok').onclick = () => { closeModal(); fn(); };
}
ACT['close-modal'] = () => closeModal();

/* ---------- Forms ---------- */
function defaultFor(fld) {
  if (fld.def === 'today') return today();
  if (fld.def === 'now') return nowLocal();
  if (fld.def === 'user') return Repo.userId;
  return fld.def ?? (fld.t === 'multi' ? [] : '');
}
function refOptions(fld, rec) {
  let rows = Repo.list(fld.to);
  if (fld.to === 'staff') rows = rows.filter(s => s.status !== 'Exited' || s.id === rec[fld.k]);
  if (['clients', 'cases', 'leads'].includes(fld.to)) rows = rows.filter(r => Scope.vis(fld.to, r) || r.id === rec[fld.k]);
  if (fld.k === 'case_id' && Scope.role() === 'Consultant') rows = rows.filter(r => r.consultant === Scope.user().id || r.id === rec[fld.k]);
  if (fld.filterBy && rec[fld.filterBy]) rows = rows.filter(r => r[fld.filterBy] === rec[fld.filterBy]);
  return rows.map(r => [r.id, fld.to === 'cases' ? `${r.id} · ${r.case_type}` : fld.to === 'clients' ? `${r.full_name} (${r.id})` : (r.full_name || r.name)]);
}
function selOptions(opts, sel) { return '<option value=""></option>' + opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`; }).join(''); }
function linkOptions() {
  return [['leads', 'full_name'], ['clients', 'full_name'], ['cases', null]].flatMap(([m, nk]) => Repo.list(m).map(r => `<option value="${esc(r.id)}">${esc(nk ? r[nk] : Repo.label('cases', r.id))}</option>`)).join('');
}

function fieldHTML(mod, fld, rec) {
  const v = rec[fld.k], id = 'f_' + fld.k, req = fld.req ? ' required' : '';
  const label = `<label for="${id}">${esc(fld.l)}${fld.req ? ' <b class="req" title="Required">*</b>' : ''}${fld.reqIf ? ' <b class="req req-if" data-reqif="1" title="Required">*</b>' : ''}</label>`;
  let input = '';
  switch (fld.t) {
    case 'text': case 'email': case 'tel': input = `<input id="${id}" name="${fld.k}" type="${fld.t}" value="${esc(v)}" autocomplete="off"${req}>`; break;
    case 'date': input = `<input id="${id}" name="${fld.k}" type="date" value="${esc(v)}"${req}>`; break;
    case 'datetime': input = `<input id="${id}" name="${fld.k}" type="datetime-local" value="${esc(v)}"${req}>`; break;
    case 'num': input = `<input id="${id}" name="${fld.k}" type="number" min="0" step="1" value="${esc(v)}">`; break;
    case 'score': input = `<select id="${id}" name="${fld.k}">${selOptions([1, 2, 3, 4, 5].map(n => [n, n + (n === 1 ? ' · cold' : n === 5 ? ' · hot' : '')]), v)}</select>`; break;
    case 'area': input = `<textarea id="${id}" name="${fld.k}" rows="3">${esc(v)}</textarea>`; break;
    case 'select': {
      let opts = fld.opts || Repo.listFor(fld.list);
      if (mod === 'leads' && fld.k === 'status' && rec.status !== 'Converted') opts = opts.filter(o => o !== 'Converted');
      if (mod === 'leads' && fld.k === 'status' && rec.status === 'Converted' && rec.converted_client_id) opts = opts.filter(o => o === 'Converted');
      if (!opts.includes(v) && v) opts = [...opts, v];
      input = `<select id="${id}" name="${fld.k}"${req}>${selOptions(opts, v)}</select>`; break;
    }
    case 'ref': input = `<select id="${id}" name="${fld.k}"${req}${fld.ro ? ' disabled' : ''} ${fld.filterBy ? `data-filter-by="${fld.filterBy}" data-to="${fld.to}"` : ''}>${selOptions(refOptions(fld, rec), v)}</select>`; break;
    case 'link': input = `<input id="${id}" name="${fld.k}" list="dl_link" value="${esc(v)}" placeholder="e.g. AGS-C-0001" autocomplete="off">`; break;
    case 'multi': input = `<div class="checks" id="${id}">${Repo.listFor(fld.list).map(o => `<label class="chk"><input type="checkbox" name="${fld.k}" value="${esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`; break;
    case 'money': {
      const hasOwnCcy = SCHEMA[mod].fields.some(x => x.k === fld.ccy);
      input = hasOwnCcy ? `<input id="${id}" name="${fld.k}" type="number" min="0" step="any" value="${esc(v)}" inputmode="decimal">`
        : `<div class="money-in"><select name="${fld.ccy}" aria-label="Currency">${selOptions(Repo.listFor('currency'), rec[fld.ccy] || 'KES').replace('<option value=""></option>', '')}</select><input id="${id}" name="${fld.k}" type="number" min="0" step="any" value="${esc(v)}" inputmode="decimal"></div>`;
      break;
    }
    case 'calc': case 'id': return '';
  }
  if (fld.ro && fld.t !== 'ref') input = input.replace('<input', '<input disabled');
  return `<div class="field ${fld.full ? 'full' : ''}" data-k="${fld.k}">${label}${input}${fld.hint ? `<small>${esc(fld.hint)}</small>` : ''}<em class="err"></em></div>`;
}

function formHTML(mod, rec) {
  const s = SCHEMA[mod];
  return `${s.warn ? `<div class="notice">${icon('warn', 18)}<span>${esc(s.warn)}</span></div>` : ''}<form id="rec-form" class="form-grid" autocomplete="off" novalidate>${s.fields.filter(x => !x.hideForm && !Scope.hide(mod, x.k, rec) && !(mod === 'payments' && Scope.role() === 'Consultant' && ['verified', 'recorded_by'].includes(x.k))).map(x => fieldHTML(mod, x, rec)).join('')}</form><datalist id="dl_link">${linkOptions()}</datalist>`;
}
function readForm(mod, root) {
  const out = {};
  SCHEMA[mod].fields.forEach(fld => {
    if (fld.t === 'calc' || fld.t === 'id') return;
    if (fld.t === 'multi') { out[fld.k] = $$(`input[name="${fld.k}"]:checked`, root).map(i => i.value); return; }
    const el = $(`[name="${fld.k}"]`, root); if (!el) return;
    let v = el.value; if (['num', 'money', 'score'].includes(fld.t) && v !== '') v = +v;
    out[fld.k] = v;
    if (fld.t === 'money' && fld.ccy && !SCHEMA[mod].fields.some(x => x.k === fld.ccy)) { const c = $(`[name="${fld.ccy}"]`, root); if (c) out[fld.ccy] = c.value; }
  });
  return out;
}
/* Show or hide conditional fields and required markers as the form changes */
function refreshForm(mod, root) {
  const vals = readForm(mod, root);
  SCHEMA[mod].fields.forEach(fld => {
    const wrap = $(`.field[data-k="${fld.k}"]`, root); if (!wrap) return;
    if (fld.showIf) wrap.hidden = !fld.showIf(vals);
    if (fld.reqIf) { const star = $('[data-reqif]', wrap); if (star) star.style.display = fld.reqIf(vals) ? '' : 'none'; }
  });
}
document.addEventListener('change', e => {
  const form = e.target.closest('#rec-form'); if (!form) return;
  const mod = form.dataset.mod; if (!mod) return;
  refreshForm(mod, form);
  /* Case list follows the chosen client */
  if (e.target.name === 'client_id') {
    const cs = $('select[name="case_id"]', form);
    if (cs) { const fld = getFld(mod, 'case_id'); cs.innerHTML = selOptions(refOptions(fld, { client_id: e.target.value }), ''); }
  }
});

function validate(mod, vals, root) {
  let ok = true; $$('.field.bad', root).forEach(x => x.classList.remove('bad'));
  SCHEMA[mod].fields.forEach(fld => {
    const wrap = $(`.field[data-k="${fld.k}"]`, root); if (!wrap || wrap.hidden || fld.t === 'calc') return;
    const v = vals[fld.k]; const empty = v === '' || v == null || (Array.isArray(v) && !v.length);
    let msg = '';
    if (fld.req && empty) msg = 'Required.';
    else if (fld.reqIf && fld.reqIf(vals) && empty) msg = 'Required while this record is live.';
    else if (fld.t === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) msg = 'Enter a valid email address.';
    else if (fld.t === 'tel' && v && !/^\+?[\d\s().-]{7,20}$/.test(v)) msg = 'Enter a valid phone number.';
    else if (fld.t === 'date' && fld.k === 'dob' && v && v > today()) msg = 'Date of birth cannot be in the future.';
    else if (['money', 'kes'].includes(fld.t) && v !== '' && v != null && +v < 0) msg = 'Cannot be negative.';
    else if (mod === 'payments' && fld.k === 'refund' && +v > (+vals.received || 0)) msg = 'A refund cannot be more than the amount received.';
    if (msg) { ok = false; wrap.classList.add('bad'); $('.err', wrap).textContent = msg; }
  });
  if (!ok) { const first = $('.field.bad input,.field.bad select,.field.bad textarea', root); first?.focus(); }
  return ok;
}

/* Apply business rules before a record is stored */
function applyRules(mod, vals, old) {
  const v = { ...vals };
  if (mod === 'cases') {
    if (!old || old.stage !== v.stage) v.stage_updated = today();
    v.last_updated = today();
    const terminal = { Approved: 'Approved', Refused: 'Refused', Withdrawn: 'Withdrawn', Cancelled: 'Cancelled', Completed: 'Completed' };
    if (terminal[v.stage] && (!v.outcome || v.outcome === 'Pending')) v.outcome = terminal[v.stage];
    if (v.stage === 'Submitted' && !v.actual_submission) v.actual_submission = today();
  }
  if (mod === 'payments') {
    v.ref = maskRef(v.ref);
    if (+v.received > 0 && !v.date_paid) v.date_paid = v.date || today();
    v.status = Calc.payStatus(v);
    if (v.type === 'Refund' && !v.refund) v.refund = v.received;
    /* A Consultant records the payment; Finance verifies it */
    if (Scope.role() === 'Consultant') { v.verified = 'No'; v.recorded_by = old?.recorded_by || Repo.userId; }
    /* A refund is escalated to the Manager as a task */
    if (+v.refund > 0 && !(old && +old.refund > 0)) {
      const rec = Repo.get('staff', v.recorded_by || Repo.userId), mgr = Repo.get('staff', rec?.supervisor);
      const owner = mgr?.role === 'Manager' || mgr?.role === 'Admin' ? mgr : Repo.list('staff').find(x => x.role === 'Manager' && x.status === 'Active') || Repo.list('staff').find(x => x.role === 'Admin');
      Repo.create('tasks', { related_id: v.case_id || v.client_id || '', title: 'Review refund of ' + money(v.refund, v.currency) + ' for ' + Repo.label('clients', v.client_id), type: 'Internal Review', assigned_to: owner?.id || '', created: today(), due: addDays(today(), 3), priority: 'High', status: 'Not Started', escalate: 'Yes', outcome: '', notes: 'Raised automatically when a refund was recorded.' });
    }
  }
  if (mod === 'tasks') { if (v.status === 'Completed') { if (!v.completed) v.completed = today(); } else if (old?.status === 'Completed') v.completed = ''; }
  if (mod === 'clients' && v.agreement_signed === 'Yes' && !v.agreement_date) v.agreement_date = today();
  if (mod === 'clients' && v.consent_status === 'Obtained' && !v.consent_date) v.consent_date = today();
  if (mod === 'docs') {
    if (v.status === 'Verified') { v.verified_on = v.verified_on || today(); v.verified_by = v.verified_by || Repo.userId; }
    if (['Received', 'Under Review', 'Verified'].includes(v.status) && !v.received) v.received = today();
    if (v.expiry && v.expiry < today() && v.status !== 'Not Applicable') v.status = 'Expired';
  }
  return v;
}

/* Open the create / edit form */
function openForm(mod, id, prefill = {}, after) {
  if (!Scope.can(mod, true)) return toast('Your role cannot edit this register.', 'err');
  const s = SCHEMA[mod], old = id ? Repo.get(mod, id) : null;
  if (old && !Scope.canEdit(mod, old)) return toast('Finance has verified this payment, or you did not record it. Ask Finance to change it.', 'err');
  const rec = old ? { ...old } : { ...prefill };
  if (!old) s.fields.forEach(fld => { if (rec[fld.k] === undefined) rec[fld.k] = defaultFor(fld); });
  if (!old && mod === 'payments') rec.invoice_no = rec.invoice_no || 'INV-' + (2701 + Repo.list('payments').length);
  const m = openModal({ title: (old ? 'Edit ' : 'New ') + s.singular.toLowerCase(), wide: true, body: formHTML(mod, rec), footer: `<button class="btn" data-act="close-modal">Cancel</button><button class="btn primary" id="save-rec">${old ? 'Save changes' : 'Create ' + s.singular.toLowerCase()}</button>` });
  const form = $('#rec-form', m); form.dataset.mod = mod; refreshForm(mod, form);
  form.addEventListener('submit', e => e.preventDefault());
  $('#save-rec', m).onclick = () => {
    const vals = { ...(old || {}), ...readForm(mod, form) };
    if (!validate(mod, vals, form)) return toast('Fix the highlighted fields.', 'err');
    if (mod === 'staff' && old && old.role === 'Admin' && (vals.role !== 'Admin' || vals.status === 'Exited') && !Repo.list('staff').some(x => x.id !== old.id && x.role === 'Admin' && x.status !== 'Exited')) return toast('Keep at least one active Admin.', 'err');
    const final = applyRules(mod, vals, old);
    const saved = old ? Repo.update(mod, id, final) : Repo.create(mod, final);
    closeModal(); toast(s.singular + (old ? ' updated' : ' created') + ' · ' + saved.id);
    if (after) after(saved); else if (UI.drawer && old) openDrawer(mod, id, true);
    App.render();
  };
}

/* ---------- Lead conversion ---------- */
function convertLead(leadId) {
  const l = Repo.get('leads', leadId); if (!l) return;
  if (!Scope.can('clients', true)) return toast('Your role cannot create clients.', 'err');
  if (l.converted_client_id) return toast('This lead is already a client.', 'err');
  const prefill = { lead_id: l.id, full_name: l.full_name, phone: l.phone, email: l.email, country: l.country, destination: l.destination, service: l.service, consultant: l.assigned_to, consent_status: l.consent === 'Yes' ? 'Obtained' : 'Requested', consent_date: l.consent === 'Yes' ? today() : '', agreement_signed: 'No', status: 'Active', preferred_name: l.full_name.split(' ')[0] };
  openForm('clients', null, prefill, client => {
    Repo.update('leads', l.id, { status: 'Converted', converted_client_id: client.id, converted_on: today(), next_followup: '', next_action: '', last_contact: today() });
    toast(`${l.full_name} is now client ${client.id}`);
    openDrawer('clients', client.id);
    App.render();
  });
}

/* ---------- Relationships ---------- */
function related(mod, r) {
  const L = m => Repo.list(m);
  const out = [];
  if (mod === 'leads') out.push(['tasks', L('tasks').filter(t => t.related_id === r.id)], ['comms', L('comms').filter(c => c.related_id === r.id)]);
  if (mod === 'clients') {
    const caseIds = L('cases').filter(c => c.client_id === r.id).map(c => c.id);
    out.push(['cases', L('cases').filter(c => c.client_id === r.id)], ['payments', L('payments').filter(p => p.client_id === r.id)], ['docs', L('docs').filter(d => d.client_id === r.id)],
      ['tasks', L('tasks').filter(t => t.related_id === r.id || caseIds.includes(t.related_id))], ['comms', L('comms').filter(c => c.related_id === r.id || caseIds.includes(c.related_id))]);
  }
  if (mod === 'cases') out.push(['payments', L('payments').filter(p => p.case_id === r.id)], ['docs', L('docs').filter(d => d.case_id === r.id)], ['tasks', L('tasks').filter(t => t.related_id === r.id)], ['comms', L('comms').filter(c => c.related_id === r.id)]);
  if (mod === 'partners') out.push(['cases', L('cases').filter(c => c.partner_id === r.id)]);
  if (mod === 'agents') out.push(['leads', L('leads').filter(l => l.agent_id === r.id)]);
  if (mod === 'staff') out.push(['leads', L('leads').filter(l => l.assigned_to === r.id && LIVE_LEAD(l.status))], ['cases', L('cases').filter(c => c.consultant === r.id && Calc.isOpenCase(c))], ['tasks', L('tasks').filter(t => t.assigned_to === r.id && !CLOSED_TASK(t.status))]);
  return out.filter(([m]) => Scope.can(m)).map(([m, rows]) => [m, rows.filter(x => Scope.vis(m, x))]);
}
function miniRow(mod, r) {
  const s = SCHEMA[mod]; const title = typeof s.title === 'function' ? s.title(r) : r[s.title];
  const st = s.statusKey ? pill(r[s.statusKey]) : '';
  let extra = '';
  if (mod === 'payments') extra = `<span class="mini-x">${esc(money(r.received, r.currency))} of ${esc(money(r.due_amount, r.currency))}</span>`;
  if (mod === 'tasks') extra = `<span class="mini-x">${r.due ? 'Due ' + fmtDate(r.due) : ''}</span>`;
  if (mod === 'comms') extra = `<span class="mini-x">${fmtDateTime(r.at)}</span>`;
  if (mod === 'cases') extra = `<span class="mini-x">${esc(r.case_type)}</span>`;
  return `<a href="#" class="mini" data-act="open" data-mod="${mod}" data-id="${esc(r.id)}"><span class="mono">${esc(r.id)}</span><span class="mini-t">${esc(title)}</span>${extra}${st}</a>`;
}

/* ---------- Drawer ---------- */
function openDrawer(mod, id, keepStack) {
  const r = Repo.get(mod, id); if (!r) return;
  if (!Scope.can(mod)) return toast('Your role cannot open this record.', 'err');
  if (!keepStack) { const top = UI.stack[UI.stack.length - 1]; if (!top || top.mod !== mod || top.id !== id) { if (UI.drawer) UI.stack.push(UI.drawer); UI.tab = 'details'; } }
  UI.drawer = { mod, id };
  let el = $('#drawer'); if (!el) { el = document.createElement('div'); el.id = 'drawer'; el.className = 'overlay drawer-wrap'; document.body.appendChild(el); }
  el.innerHTML = drawerHTML(mod, r);
  document.body.classList.add('no-scroll');
}
function closeDrawer() { const el = $('#drawer'); if (el) el.remove(); UI.drawer = null; UI.stack = []; document.body.classList.remove('no-scroll'); }
function drawerBack() { const prev = UI.stack.pop(); if (prev) { UI.drawer = prev; openDrawer(prev.mod, prev.id, true); } else closeDrawer(); }

function quickActions(mod, r) {
  const a = []; const w = m => Scope.can(m, true);
  const btn = (act, label, ic, extra = '') => `<button class="btn sm" data-act="${act}" data-id="${esc(r.id)}" ${extra}>${icon(ic, 15)}${label}</button>`;
  if (mod === 'leads') { if (!r.converted_client_id && r.status !== 'Lost' && r.status !== 'Not Qualified' && w('clients')) a.push(btn('convert', 'Convert to client', 'swap')); if (w('tasks')) a.push(btn('qa-task', 'Add task', 'check')); if (w('comms')) a.push(btn('qa-comm', 'Log contact', 'chat')); }
  if (mod === 'clients') { if (w('cases')) a.push(btn('qa-case', 'New case', 'route')); if (w('payments')) a.push(btn('qa-pay', 'Record payment', 'coin')); if (w('docs')) a.push(btn('qa-doc', 'Request document', 'file')); if (w('comms')) a.push(btn('qa-comm', 'Log contact', 'chat')); if (w('tasks')) a.push(btn('qa-task', 'Add task', 'check')); }
  if (mod === 'cases') { if (w('payments')) a.push(btn('qa-pay', 'Record payment', 'coin')); if (w('docs')) a.push(btn('qa-doc', 'Add document', 'file')); if (w('tasks')) a.push(btn('qa-task', 'Add task', 'check')); if (w('comms')) a.push(btn('qa-comm', 'Log contact', 'chat')); }
  return a.join('');
}

function drawerHTML(mod, r) {
  const s = SCHEMA[mod]; const title = typeof s.title === 'function' ? s.title(r) : r[s.title];
  const rel = related(mod, r); const hist = Repo.audit.filter(a => a.mod === mod && a.id === r.id);
  const tabs = [['details', 'Details'], ...(rel.length ? [['related', 'Related']] : []), ['history', 'History']];
  if (!tabs.find(t => t[0] === UI.tab)) UI.tab = 'details';
  let body = '';
  if (UI.tab === 'details') {
    body = (s.warn ? `<div class="notice">${icon('warn', 18)}<span>${esc(s.warn)}</span></div>` : '') + `<dl class="dl">` + s.fields.filter(x => x.t !== 'id' && !Scope.hide(mod, x.k, r)).map(x => `<div class="${x.t === 'area' || x.full ? 'full' : ''}"><dt>${esc(x.l)}</dt><dd>${cell(mod, x, r)}</dd></div>`).join('') + `</dl>`;
  } else if (UI.tab === 'related') {
    body = rel.map(([m, rows]) => `<section class="rel"><h4>${esc(SCHEMA[m].label)} <span class="count">${rows.length}</span></h4>${rows.length ? rows.slice(0, 40).map(x => miniRow(m, x)).join('') : '<p class="mute small">Nothing recorded yet.</p>'}</section>`).join('');
  } else {
    body = hist.length ? `<ol class="hist">${hist.slice(0, 40).map(h => `<li><b>${esc(h.action === 'create' ? 'Created' : h.action === 'delete' ? 'Deleted' : 'Updated')}</b> by ${esc(Repo.label('staff', h.user) || 'system')} <span class="mute">· ${esc(fmtDateTime(h.ts.slice(0, 16)))}</span>${h.changes.length ? `<ul>${h.changes.map(c => `<li>${esc(getFld(mod, c.k)?.l || c.k)}: <s>${esc(Array.isArray(c.from) ? c.from.join(', ') : c.from) || 'empty'}</s> → ${esc(Array.isArray(c.to) ? c.to.join(', ') : c.to) || 'empty'}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ol>` : `<p class="mute">No changes recorded since this record was loaded.</p>`;
  }
  const qa = quickActions(mod, r);
  return `<div class="scrim" data-act="close-drawer"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(s.singular)} details">
    <header class="d-head"><div class="d-top">${UI.stack.length ? `<button class="icon-btn" data-act="drawer-back" aria-label="Back">${icon('arrow', 18).replace('<svg', '<svg style="transform:scaleX(-1)"')}</button>` : ''}<span class="mono">${esc(r.id)}</span>${s.statusKey ? pill(r[s.statusKey]) : ''}<span class="grow"></span>
      ${Scope.canEdit(mod, r) ? `<button class="btn sm" data-act="edit" data-mod="${mod}" data-id="${esc(r.id)}">${icon('edit', 15)}Edit</button>` : ''}${Scope.canDelete(mod) ? `<button class="btn sm ghost-danger" data-act="delete" data-mod="${mod}" data-id="${esc(r.id)}" aria-label="Delete">${icon('trash', 15)}</button>` : ''}
      <button class="icon-btn" data-act="close-drawer" aria-label="Close">${icon('x')}</button></div>
      <h2>${esc(title)}</h2><p class="mute">${esc(s.sub(r))}</p>${qa ? `<div class="qa">${qa}</div>` : ''}
      <nav class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${UI.tab === k}" class="${UI.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${l}${k === 'related' ? ` <span class="count">${rel.reduce((n, x) => n + x[1].length, 0)}</span>` : ''}</button>`).join('')}</nav></header>
    <div class="d-body">${body}</div></aside>`;
}

/* ---------- Delete with referential checks ---------- */
function tryDelete(mod, id) {
  const r = Repo.get(mod, id); if (!r) return;
  if (!Scope.canDelete(mod)) return toast('Your role cannot delete these records.', 'err');
  const blockers = {
    clients: () => [['cases', Repo.list('cases').filter(c => c.client_id === id)], ['payments', Repo.list('payments').filter(p => p.client_id === id)], ['documents', Repo.list('docs').filter(d => d.client_id === id)]].filter(x => x[1].length).map(x => x[1].length + ' ' + (x[1].length === 1 ? x[0].replace(/ies$/, 'y').replace(/s$/, '') : x[0])),
    cases: () => [['payments', Repo.list('payments').filter(p => p.case_id === id)], ['documents', Repo.list('docs').filter(d => d.case_id === id)]].filter(x => x[1].length).map(x => x[1].length + ' ' + (x[1].length === 1 ? x[0].replace(/ies$/, 'y').replace(/s$/, '') : x[0])),
    staff: () => { const n = ['leads', 'clients', 'cases', 'tasks'].reduce((s, m) => s + Repo.list(m).filter(x => [x.assigned_to, x.consultant].includes(id)).length, 0); return n ? [n + (n === 1 ? ' assigned record' : ' assigned records')] : []; },
    leads: () => { const n = Repo.list('clients').filter(c => c.lead_id === id).length; return n ? [n + (n === 1 ? ' client' : ' clients') + ' converted from it'] : []; },
    partners: () => { const n = Repo.list('cases').filter(c => c.partner_id === id).length; return n ? [n + (n === 1 ? ' case' : ' cases')] : []; },
    agents: () => { const n = Repo.list('leads').filter(l => l.agent_id === id).length; return n ? [n + (n === 1 ? ' referred lead' : ' referred leads')] : []; },
  }[mod];
  const b = blockers ? blockers() : [];
  if (mod === 'staff' && r.role === 'Admin' && !Repo.list('staff').some(x => x.id !== id && x.role === 'Admin' && x.status !== 'Exited')) b.push('no other Admin to take over');
  if (b.length) return openModal({ title: 'Cannot delete yet', cls: 'small', body: `<p class="confirm-msg"><b>${esc(String(r.full_name || r.name || r.id))}</b> still has ${esc(b.join(', '))}. ${mod === 'staff' ? 'Reassign their records and set their status to Exited.' : (mod === 'clients' || mod === 'partners' || mod === 'agents' ? 'Move or remove those first, or set the status to Inactive instead.' : 'Move or remove those first.')}</p>`, footer: '<button class="btn primary" data-act="close-modal">Understood</button>' });
  confirmBox('Delete ' + SCHEMA[mod].singular.toLowerCase(), `Delete <b>${esc(String(r.full_name || r.name || r.title || r.id))}</b>? This is recorded in the audit history and cannot be undone.`, 'Delete', () => { Repo.remove(mod, id); closeDrawer(); toast(SCHEMA[mod].singular + ' deleted'); App.render(); }, true);
}

/* ---------- Drawer / modal actions ---------- */
ACT.open = el => openDrawer(el.dataset.mod, el.dataset.id);
ACT['close-drawer'] = () => closeDrawer();
ACT['drawer-back'] = () => drawerBack();
ACT.tab = el => { UI.tab = el.dataset.tab; const d = UI.drawer; openDrawer(d.mod, d.id, true); };
ACT.edit = el => openForm(el.dataset.mod, el.dataset.id);
ACT.delete = el => tryDelete(el.dataset.mod, el.dataset.id);
ACT.convert = el => { closeDrawer(); convertLead(el.dataset.id); };
function qa(mod, pre) { const d = UI.drawer; closeDrawer(); openForm(mod, null, pre, () => { toast('Saved'); openDrawer(d.mod, d.id); App.render(); }); }
ACT['qa-case'] = el => qa('cases', { client_id: el.dataset.id, consultant: Repo.get('clients', el.dataset.id)?.consultant });
ACT['qa-pay'] = el => { const d = UI.drawer; const c = d.mod === 'cases' ? Repo.get('cases', d.id) : null; qa('payments', c ? { client_id: c.client_id, case_id: c.id, currency: c.value_ccy } : { client_id: el.dataset.id }); };
ACT['qa-doc'] = el => { const d = UI.drawer; const c = d.mod === 'cases' ? Repo.get('cases', d.id) : null; qa('docs', c ? { client_id: c.client_id, case_id: c.id, status: 'Requested', requested: today() } : { client_id: el.dataset.id, status: 'Requested', requested: today() }); };
ACT['qa-task'] = el => { const d = UI.drawer; const rec = Repo.get(d.mod, d.id); qa('tasks', { related_id: d.id, party: rec.full_name || '', due: addDays(null, 2), assigned_to: rec.assigned_to || rec.consultant || Repo.userId }); };
ACT['qa-comm'] = el => { const d = UI.drawer; const rec = Repo.get(d.mod, d.id); const cl = d.mod === 'cases' ? Repo.get('clients', rec.client_id) : rec; qa('comms', { related_id: d.id, party: cl?.full_name || '', staff: Repo.userId }); };

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (UI.modal) closeModal(); else if (UI.drawer) closeDrawer(); else App.closeNav?.(); }
});
