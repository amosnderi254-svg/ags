/* ============================================================
   AGS CRM · settings (lists, currencies, company, data, audit)
   ============================================================ */
const SET = { tab: 'lists', list: 'leadStatus' };
const PROTECTED = {
  leadStatus: ['New', 'Converted', 'Not Qualified', 'Lost', 'Dormant'], caseStage: ['Intake', 'Approved', 'Refused', 'Withdrawn', 'Cancelled', 'Completed'],
  caseOutcome: ['Pending', 'Approved', 'Refused', 'Withdrawn', 'Cancelled', 'Completed'], taskStatus: ['Not Started', 'Completed', 'Cancelled'],
  paymentStatus: ['Unpaid', 'Part Paid', 'Paid', 'Overdue', 'Refunded', 'Cancelled'], documentStatus: ['Requested', 'Received', 'Under Review', 'Verified', 'Expired'],
  clientStatus: ['Active'], partnerStatus: ['Active'], agentStatus: ['Active'], consentStatus: ['Obtained', 'Requested'], yesNo: ['Yes', 'No'], currency: ['KES'], direction: ['Inbound', 'Outbound'],
};
const listUsage = (key, v) => Object.entries(SCHEMA).reduce((n, [m, s]) => n + s.fields.filter(f => f.list === key).reduce((a, f) => a + Repo.list(m).filter(r => r[f.k] === v || (Array.isArray(r[f.k]) && r[f.k].includes(v))).length, 0), 0);

function settingsHTML() {
  const tabs = [['lists', 'Dropdown lists'], ['currency', 'Currency'], ['company', 'Company'], ['data', 'Data & backup'], ['audit', 'Audit log']];
  const body = { lists: setLists, currency: setCurrency, company: setCompany, data: setData, audit: setAudit }[SET.tab]();
  return `<div class="page-head"><div><h1>Settings</h1><p class="mute">Lists, exchange rates, company details and data tools. Only Admins can open this page.</p></div></div>
    <nav class="tabs page-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${SET.tab === k}" class="${SET.tab === k ? 'on' : ''}" data-act="settings-tab" data-tab="${k}">${l}</button>`).join('')}</nav>${body}`;
}
ACT['settings-tab'] = el => { SET.tab = el.dataset.tab; if (App.route !== 'settings') { location.hash = 'settings'; } else App.render(); };

function setLists() {
  const key = SET.list, vals = Repo.listFor(key), prot = PROTECTED[key] || [];
  const ordered = ['caseStage', 'leadStatus'].includes(key);
  return `<div class="set-lists"><div class="list-pick" role="listbox" aria-label="Lists">${Object.keys(LIST_LABELS).map(k => `<button role="option" aria-selected="${k === key}" class="${k === key ? 'on' : ''}" data-act="pick-list" data-k="${k}">${esc(LIST_LABELS[k])}<span class="count">${Repo.listFor(k).length}</span></button>`).join('')}</div>
  <section class="panel"><header><h3>${esc(LIST_LABELS[key])}</h3>${ordered ? '<span class="mute small">Order here is the order on the boards.</span>' : ''}</header>
    <ul class="chips">${vals.map((v, i) => `<li><span class="pill t-${toneOf(v)}">${esc(v)}</span><span class="uses mute small">${listUsage(key, v)} in use</span><span class="grow"></span>${ordered ? `<button class="icon-btn sm" data-act="move-val" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button><button class="icon-btn sm" data-act="move-val" data-i="${i}" data-d="1" ${i === vals.length - 1 ? 'disabled' : ''} aria-label="Move down">▼</button>` : ''}${prot.includes(v) ? `<span class="lock" title="The system relies on this value">${icon('warn', 14)}Locked</span>` : `<button class="icon-btn sm" data-act="del-val" data-i="${i}" aria-label="Remove ${esc(v)}">${icon('x', 14)}</button>`}</li>`).join('')}</ul>
    <form class="add-row" data-act-submit="add-val"><input id="new-val" placeholder="Add a value" aria-label="New value" required><button class="btn primary">${icon('plus', 16)}Add</button></form></section></div>`;
}
ACT['pick-list'] = el => { SET.list = el.dataset.k; App.render(true); };
ACT['move-val'] = el => { const k = SET.list, a = [...Repo.listFor(k)], i = +el.dataset.i, j = i + +el.dataset.d; [a[i], a[j]] = [a[j], a[i]]; saveList(k, a); };
ACT['del-val'] = el => {
  const k = SET.list, a = [...Repo.listFor(k)], v = a[+el.dataset.i], n = listUsage(k, v);
  const go = () => { a.splice(+el.dataset.i, 1); saveList(k, a); };
  n ? confirmBox('Remove a value in use', `<b>${esc(v)}</b> is used by ${n} record${n > 1 ? 's' : ''}. They keep the value but it will no longer appear as a choice.`, 'Remove', go, true) : go();
};
const SUBMIT = {
  'add-val': form => { const k = SET.list, v = $('#new-val', form).value.trim(); if (!v) return; const a = [...Repo.listFor(k)]; if (a.some(x => x.toLowerCase() === v.toLowerCase())) return toast('That value already exists.', 'err'); a.push(v); if (k === 'currency') Repo.settings.rates[v] = Repo.settings.rates[v] || 1; saveList(k, a); toast('Added'); },
};
function saveList(k, a) { Repo.saveSettings({ lists: { ...Repo.settings.lists, [k]: a } }); App.render(true); }

function setCurrency() {
  const S = Repo.settings, list = Repo.listFor('currency');
  return `<div class="grid2"><section class="panel"><header><h3>Display currency</h3></header><p class="mute small pad">Every total on the dashboard and in the payment summaries is converted into this currency. Individual payments always keep the currency they were made in.</p>
    <div class="pad"><label class="lbl" for="disp-ccy">Show totals in</label><select id="disp-ccy" data-act-change="disp-ccy">${list.filter(c => c !== 'Other').map(c => `<option ${S.displayCurrency === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div></section>
  <section class="panel"><header><h3>Exchange rates</h3><span class="mute small">1 unit in KES · updated ${esc(fmtDate(S.ratesUpdated))}</span></header>
    <div class="notice m">${icon('warn', 18)}<span>These starting rates are indicative only. Finance should enter the rates AGS actually uses, and update them whenever they change.</span></div>
    <table class="tbl compact"><thead><tr><th>Currency</th><th class="num">Rate (KES)</th></tr></thead><tbody>${list.map(c => `<tr><td><b>${esc(c)}</b>${c === 'KES' ? ' <span class="mute small">base</span>' : ''}${c === 'Other' ? ' <span class="mute small">not converted</span>' : ''}</td><td class="num">${c === 'KES' ? '1.00' : `<input class="rate-in" type="number" min="0" step="any" value="${S.rates[c] ?? 1}" data-act-change="rate" data-c="${esc(c)}" aria-label="${esc(c)} rate in KES">`}</td></tr>`).join('')}</tbody></table></section></div>`;
}
CHANGE['disp-ccy'] = el => { Repo.saveSettings({ displayCurrency: el.value }); const t = document.getElementById('top-ccy'); if (t) t.value = el.value; App.render(true); toast('Totals now show in ' + el.value); };
CHANGE.rate = el => { const v = +el.value; if (!(v > 0)) return toast('Enter a rate above zero.', 'err'); Repo.saveSettings({ rates: { ...Repo.settings.rates, [el.dataset.c]: v }, ratesUpdated: today() }); toast(el.dataset.c + ' rate saved'); };

function setCompany() {
  const c = Repo.settings.company;
  return `<section class="panel"><header><h3>Company details</h3></header><form class="form-grid pad" data-act-submit="save-company"><div class="field"><label for="co-name">Company name</label><input id="co-name" value="${esc(c.name)}"></div><div class="field"><label for="co-tag">Tagline</label><input id="co-tag" value="${esc(c.tagline)}"></div><div class="field"><label for="co-mail">Contact email</label><input id="co-mail" type="email" value="${esc(c.email)}"></div><div class="field"><label for="co-phone">Contact phone</label><input id="co-phone" value="${esc(c.phone)}"></div><div class="field full"><button class="btn primary">Save company details</button></div></form></section>`;
}
SUBMIT['save-company'] = () => { Repo.saveSettings({ company: { name: $('#co-name').value, tagline: $('#co-tag').value, email: $('#co-mail').value, phone: $('#co-phone').value } }); App.render(true); toast('Company details saved'); };

function setData() {
  const counts = Object.keys(SCHEMA).map(m => `<tr><td>${esc(SCHEMA[m].label)}</td><td class="num">${Repo.list(m).length}</td></tr>`).join('');
  return `<div class="grid2"><section class="panel"><header><h3>Your data</h3>${Repo.seeded ? '<span class="pill t-warn">Sample data</span>' : '<span class="pill t-good">Your data</span>'}</header><table class="tbl compact"><tbody>${counts}</tbody></table>
    <div class="btn-row pad"><button class="btn" data-act="load-sample">Reload sample data</button><button class="btn danger" data-act="clear-all">Clear all records</button></div><p class="mute small pad">Clearing keeps the staff register so people can still sign in.</p></section>
  <section class="panel"><header><h3>Backup and restore</h3></header><p class="mute small pad">Copy a full backup as JSON, or restore one from a file. Backups include records, settings and the audit log.</p><div class="btn-row pad"><button class="btn" data-act="backup">${icon('copy', 16)}Copy backup</button><label class="btn file-btn">Restore from file<input type="file" accept=".json,application/json" data-act-change="restore" hidden></label></div>
  <div class="notice m">${icon('ok', 18)}<span><b>Database later.</b> Every screen saves through one data layer (<code>Repo</code>). When the database is ready, only its adapter is swapped. Until then, data lives in this browser only and is not shared between users or devices.</span></div></section></div>`;
}
ACT['load-sample'] = () => confirmBox('Reload sample data', 'This replaces every record and setting with the sample set.', 'Replace everything', () => { Repo.loadSample(); toast('Sample data loaded'); App.render(); }, true);
ACT['clear-all'] = () => confirmBox('Clear all records', 'This deletes every lead, client, case, payment, document, task and log entry. Staff are kept. Copy a backup first if you may need them.', 'Delete all records', () => { Repo.clearAll(); toast('All records cleared'); App.render(); }, true);
ACT.backup = () => { const js = Repo.exportAll(); openModal({ title: 'Backup', wide: true, body: `<p class="mute">Copy this text and keep it somewhere safe. Restore it later from a .json file.</p><textarea id="export-text" class="export-box" readonly rows="12">${esc(js)}</textarea>`, footer: `<button class="btn" data-act="close-modal">Close</button><button class="btn primary" data-act="copy-export">${icon('copy', 16)}Copy to clipboard</button>` }); };
CHANGE.restore = el => {
  const file = el.files[0]; if (!file) return; const rd = new FileReader();
  rd.onload = () => confirmBox('Restore backup', `Replace all current data with <b>${esc(file.name)}</b>?`, 'Restore', () => { try { Repo.importAll(rd.result); toast('Backup restored'); App.render(); } catch (e) { toast(e.message || 'That file could not be read.', 'err'); } }, true);
  rd.readAsText(file);
};

function setAudit() {
  const rows = Repo.audit.slice(0, 120);
  return `<section class="panel"><header><h3>Recent changes</h3><span class="mute small">Last ${rows.length} of ${Repo.audit.length} entries</span></header>${rows.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Change</th></tr></thead><tbody>${rows.map(a => `<tr><td>${esc(fmtDateTime(a.ts.slice(0, 16)))}</td><td>${esc(Repo.label('staff', a.user) || 'system')}</td><td>${esc(a.action)}</td><td>${a.mod !== 'settings' && Repo.get(a.mod, a.id) ? openLink(a.mod, a.id) : esc(a.mod === 'settings' ? 'Settings' : a.id)}</td><td class="small">${a.changes.slice(0, 3).map(c => esc((a.mod === 'settings' ? ({ displayCurrency: 'Show totals in', rates: 'Exchange rates', lists: 'Dropdown lists', company: 'Company details' }[c.k] || c.k) : (getFld(a.mod, c.k)?.l || c.k)) + ': ' + (Array.isArray(c.to) ? c.to.join(', ') : c.to))).join('<br>')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mute pad">Nothing has changed since the data was loaded.</p>'}</section>`;
}
document.addEventListener('submit', e => { const a = e.target.dataset?.actSubmit; if (a && SUBMIT[a]) { e.preventDefault(); SUBMIT[a](e.target); } });
