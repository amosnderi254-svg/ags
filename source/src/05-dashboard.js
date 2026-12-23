/* ============================================================
   AGS CRM · management dashboard
   ============================================================ */
const PRESETS = {
  leads_live: { label: 'Live leads', test: r => LIVE_LEAD(r.status) },
  leads_converted: { label: 'Converted leads', test: r => r.status === 'Converted' },
  leads_high: { label: 'Live leads with high priority', test: r => LIVE_LEAD(r.status) && r.priority === 'High' },
  clients_active: { label: 'Active clients', test: r => r.status === 'Active' },
  cases_open: { label: 'Open cases', test: r => Calc.isOpenCase(r) },
  cases_approved: { label: 'Approved cases', test: r => r.outcome === 'Approved' },
  tasks_overdue: { label: 'Overdue tasks', test: r => Calc.overdueDays(r) > 0 },
  pay_outstanding: { label: 'Payments with a balance', test: r => !['Cancelled', 'Refunded'].includes(r.status) && Calc.payBalance(r) > 0 },
  tasks_escalated: { label: 'Escalated tasks', test: r => r.escalate === 'Yes' && !CLOSED_TASK(r.status) },
  pay_unverified: { label: 'Payments awaiting Finance verification', test: r => +r.received > 0 && r.verified !== 'Yes' && r.status !== 'Cancelled' },
  pay_received: { label: 'Payments received', test: r => +r.received > 0 },
  docs_alert: { label: 'Documents expired or expiring within 60 days', test: r => r.status === 'Expired' || (r.expiry && r.expiry >= today() && daysBetween(today(), r.expiry) <= 60) },
  leads_due: { label: 'Leads with a follow-up due', test: r => LIVE_LEAD(r.status) && r.next_followup && r.next_followup <= today() },
  comms_due: { label: 'Communications with a follow-up due', test: r => r.followup === 'Yes' && r.followup_date && r.followup_date <= today() },
};
ACT.go = el => {
  const mod = el.dataset.mod; const st = vs(mod); st.q = ''; st.f = {}; st.check = el.dataset.check || null; st.preset = el.dataset.preset ? PRESETS[el.dataset.preset] : null; st.page = 1;
  if (mod === 'tasks' && st.preset) st.mode = 'table';
  if (SCHEMA[mod].board && (st.preset || st.check)) st.mode = 'table';
  location.hash = mod; if (App.route === mod) App.render();
};

const bars = (items, tone) => { const max = Math.max(1, ...items.map(i => i[1])); return items.map(([l, v, t]) => `<div class="bar-row"><span class="bar-l" title="${esc(l)}">${esc(l)}</span><div class="bar-t"><i class="bar t-${t || tone || 'info'}" style="width:${Math.max(v ? 2 : 0, v / max * 100)}%"></i></div><b>${v}</b></div>`).join(''); };

function monthlyCash(payments) {
  const keys = []; const d = new Date(); d.setDate(1);
  for (let i = 5; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); keys.push(x.getFullYear() + '-' + pad(x.getMonth() + 1)); }
  const sums = Object.fromEntries(keys.map(k => [k, 0]));
  payments.forEach(p => { const k = monthKey(p.date_paid || p.date); if (k in sums) sums[k] += Calc.disp(p.received, p.currency) - Calc.disp(p.refund, p.currency); });
  const vals = keys.map(k => sums[k]), max = Math.max(1, ...vals);
  const W = 360, H = 170, bw = 36, gap = (W - 6 * bw) / 7;
  const mon = k => new Date(k + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Cash received by month">${[0.5, 1].map(f => `<line x1="0" x2="${W}" y1="${130 - f * 100}" y2="${130 - f * 100}" class="grid"/>`).join('')}<line x1="0" x2="${W}" y1="130" y2="130" class="axis"/>
    ${vals.map((v, i) => { const h = v / max * 100, x = gap + i * (bw + gap); const last = i === 5; return `<rect x="${x}" y="${130 - h}" width="${bw}" height="${Math.max(h, 1)}" rx="3" class="${last ? 'cb-last' : 'cb'}"/><text x="${x + bw / 2}" y="${124 - h}" text-anchor="middle" class="cl">${v ? compact(v) : ''}</text><text x="${x + bw / 2}" y="150" text-anchor="middle" class="cx">${mon(keys[i])}</text>`; }).join('')}</svg>`;
}

function attentionList(title, tone, rows, render, goMod, goPreset) {
  return `<section class="panel"><header><h3>${esc(title)}</h3><span class="pill t-${tone}">${rows.length}</span><span class="grow"></span>${rows.length > 5 ? `<button class="btn sm ghost" data-act="go" data-mod="${goMod}" data-preset="${goPreset}">View all</button>` : ''}</header>
    ${rows.length ? rows.slice(0, 5).map(render).join('') : `<p class="mute small pad">${icon('ok', 16)} All clear.</p>`}</section>`;
}

function dashHTML() {
  const u = Scope.user(), D = Repo.settings.displayCurrency, T = today(), h = new Date().getHours();
  const can = m => Scope.can(m);
  const fin = can('payments') && Scope.fin(), isCons = u.role === 'Consultant';
  const leads = can('leads') ? Scope.rows('leads') : [], clients = can('clients') ? Scope.rows('clients') : [], cases = can('cases') ? Scope.rows('cases') : [];
  const tasks = can('tasks') ? Scope.rows('tasks') : [], pays = can('payments') ? Scope.rows('payments') : [], docs = can('docs') ? Scope.rows('docs') : [], comms = can('comms') ? Scope.rows('comms') : [];
  const live = leads.filter(l => LIVE_LEAD(l.status)), conv = leads.filter(l => l.status === 'Converted');
  const overdue = tasks.filter(t => Calc.overdueDays(t) > 0);
  const cash = pays.reduce((s, p) => s + Calc.disp(p.received, p.currency) - Calc.disp(p.refund, p.currency), 0);
  const outst = pays.filter(PRESETS.pay_outstanding.test).reduce((s, p) => s + Calc.disp(Calc.payBalance(p), p.currency), 0);
  const kpi = (label, val, sub, mod, preset, tone = '') => `<button class="kpi ${tone}" data-act="go" data-mod="${mod}" data-preset="${preset}"><span class="kpi-l">${esc(label)}</span><b class="kpi-v">${val}</b><span class="kpi-s">${sub}</span></button>`;
  const tiles = [
    can('leads') && kpi('Total leads', leads.length, `${live.length} still live`, 'leads', 'leads_live'),
    can('leads') && kpi('Converted leads', conv.length, `${leads.length ? Math.round(conv.length / leads.length * 100) : 0}% conversion`, 'leads', 'leads_converted', 'good'),
    can('leads') && kpi('High priority leads', live.filter(l => l.priority === 'High').length, 'live leads only', 'leads', 'leads_high', 'hot'),
    can('clients') && kpi('Active clients', clients.filter(c => c.status === 'Active').length, `${clients.length} registered`, 'clients', 'clients_active'),
    can('cases') && kpi('Open cases', cases.filter(Calc.isOpenCase).length, `${cases.length} in total`, 'cases', 'cases_open'),
    can('cases') && kpi('Cases approved', cases.filter(c => c.outcome === 'Approved').length, `${cases.filter(c => c.outcome === 'Refused').length} refused`, 'cases', 'cases_approved', 'good'),
    can('tasks') && kpi('Overdue tasks', overdue.length, overdue.length ? 'need action today' : 'nothing late', 'tasks', 'tasks_overdue', overdue.length ? 'bad' : ''),
    fin && kpi('Cash received', `<span class="kpi-m">${esc(money(cash, D))}</span>`, `net of refunds, in ${D}`, 'payments', 'pay_received', 'good'),
    fin && kpi('Outstanding', `<span class="kpi-m">${esc(money(outst, D))}</span>`, `unpaid balances, in ${D}`, 'payments', 'pay_outstanding', 'warn'),
  ].filter(Boolean);

  /* Charts */
  const statusBars = can('leads') ? Repo.listFor('leadStatus').map(s => [s, leads.filter(l => l.status === s).length, toneOf(s) === 'neutral' ? 'neutral' : toneOf(s)]) : [];
  const srcBars = can('leads') ? Repo.listFor('leadSources').map(s => [s, leads.filter(l => l.source === s).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 8) : [];
  const stageBars = can('cases') ? Repo.listFor('caseStage').map(s => [s, cases.filter(c => c.stage === s).length, toneOf(s)]).filter(x => x[1]) : [];
  const svcBars = can('leads') ? Repo.listFor('serviceLines').map(s => [s, leads.filter(l => l.service === s).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]) : [];

  /* Receivables by currency (native amounts) */
  const byCcy = {}; pays.filter(p => !['Cancelled'].includes(p.status)).forEach(p => { const c = byCcy[p.currency] || (byCcy[p.currency] = { due: 0, got: 0 }); c.due += +p.due_amount || 0; c.got += (+p.received || 0) - (+p.refund || 0); });
  const ccyRows = Object.entries(byCcy).sort((a, b) => Calc.toKES(b[1].due, b[0]) - Calc.toKES(a[1].due, a[0]));

  /* Attention lists */
  const dueLeads = leads.filter(PRESETS.leads_due.test).sort((a, b) => a.next_followup > b.next_followup ? 1 : -1);
  const docAlerts = docs.filter(PRESETS.docs_alert.test).sort((a, b) => (a.expiry || '') > (b.expiry || '') ? 1 : -1);
  const commDue = comms.filter(PRESETS.comms_due.test);
  const ovSorted = [...overdue].sort((a, b) => Calc.overdueDays(b) - Calc.overdueDays(a));

  const esc2 = can('tasks') && (u.role === 'Admin' || u.role === 'Manager') ? tasks.filter(PRESETS.tasks_escalated.test) : [];
  const unver = fin ? pays.filter(PRESETS.pay_unverified.test) : [];
  /* Control checklist */
  const checks = isCons ? [] : Object.entries(CHECKS).filter(([, c]) => can(c.mod)).map(([key, c]) => { const pool = Scope.rows(c.mod).filter(c.pool); const bad = pool.filter(c.bad); return { key, c, n: pool.length, bad: bad.length }; });

  /* Team */
  const team = (u.role === 'Admin' || u.role === 'Manager') ? Scope.rows('staff').filter(s => s.lead_target > 0 && s.status === 'Active') : [];
  const teamRows = team.map(s => { const lm = Repo.list('leads').filter(l => l.assigned_to === s.id && monthKey(l.date_received) === monthKey(T)).length; const cm = Repo.list('leads').filter(l => l.assigned_to === s.id && l.status === 'Converted' && monthKey(l.converted_on) === monthKey(T)).length; return { s, lm, cm }; });
  const bar2 = (v, t) => `<div class="mini-bar"><i style="width:${Math.min(100, t ? v / t * 100 : 0)}%" class="${t && v >= t ? 'full' : ''}"></i></div>`;

  const sub = esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + ' · ' + esc(u.role) + ' view' + (isCons ? ' · your records and service lines' : u.role === 'Manager' ? ' · your team' : '');
  return `<section class="hero"><svg class="hero-orbit" viewBox="0 0 400 200" aria-hidden="true"><g transform="translate(300 100) rotate(-18)"><ellipse rx="190" ry="58" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.5"/><ellipse rx="130" ry="40" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/><circle cx="190" cy="0" r="6" fill="var(--gold)"/></g></svg><div class="hero-t"><p class="hero-eyebrow">Dashboard</p><h1>${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${esc(u.name.split(' ')[0])}</h1><p class="hero-sub">${sub}</p></div></section>
  <section class="kpis" aria-label="Key figures">${tiles.join('')}</section>
  <div class="grid2">
    ${can('leads') ? `<section class="panel"><header><h3>Lead pipeline</h3><span class="mute small">${leads.length} leads by status</span></header><div class="bars">${bars(statusBars)}</div></section>` : ''}
    ${can('cases') ? `<section class="panel"><header><h3>Cases by stage</h3><span class="mute small">${cases.length} cases</span></header><div class="bars">${bars(stageBars) || '<p class="mute small pad">No cases yet.</p>'}</div></section>` : ''}
    ${fin ? `<section class="panel"><header><h3>Cash received, last 6 months</h3><span class="mute small">${esc(D)}</span></header>${monthlyCash(pays)}</section>` : ''}
    ${fin ? `<section class="panel"><header><h3>Receivables by currency</h3><span class="mute small">native amounts</span></header><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Currency</th><th class="num">Invoiced</th><th class="num">Received</th><th class="num">Balance</th></tr></thead><tbody>${ccyRows.map(([c, v]) => `<tr><td><b>${esc(c)}</b></td><td class="num">${esc(money(v.due, c))}</td><td class="num">${esc(money(v.got, c))}</td><td class="num">${esc(money(Math.max(0, v.due - v.got), c))}</td></tr>`).join('') || '<tr><td colspan="4" class="mute">No payments yet.</td></tr>'}</tbody></table></div></section>` : ''}
    ${can('leads') ? `<section class="panel"><header><h3>Where leads come from</h3></header><div class="bars">${bars(srcBars, 'gold') || ''}</div></section>` : ''}
    ${can('leads') ? `<section class="panel"><header><h3>Service demand</h3></header><div class="bars">${bars(svcBars, 'gold') || ''}</div></section>` : ''}
  </div>
  <h2 class="sec">Needs attention</h2>
  <div class="grid3">
    ${can('tasks') ? attentionList('Overdue tasks', 'bad', ovSorted, t => `<a href="#" class="mini" data-act="open" data-mod="tasks" data-id="${t.id}"><span class="mini-t">${esc(t.title)}</span><span class="mini-x late">${Calc.overdueDays(t)}d late</span><span class="avatar" title="${esc(Repo.label('staff', t.assigned_to))}">${esc(initials(Repo.label('staff', t.assigned_to)))}</span></a>`, 'tasks', 'tasks_overdue') : ''}
    ${esc2.length || u.role === 'Manager' ? attentionList('Escalated to the Manager', 'bad', esc2, t => `<a href="#" class="mini" data-act="open" data-mod="tasks" data-id="${t.id}"><span class="mini-t">${esc(t.title)}</span><span class="mini-x">${esc(Repo.label('staff', t.assigned_to))}</span></a>`, 'tasks', 'tasks_escalated') : ''}
    ${fin && (u.role === 'Finance' || unver.length) ? attentionList('Payments to verify', 'warn', unver, p => `<a href="#" class="mini" data-act="open" data-mod="payments" data-id="${p.id}"><span class="mini-t">${esc(Repo.label('clients', p.client_id))}</span><span class="mini-x">${esc(money(p.received, p.currency))}</span><span class="mini-x">${esc(Repo.label('staff', p.recorded_by))}</span></a>`, 'payments', 'pay_unverified') : ''}
    ${can('leads') ? attentionList('Lead follow-ups due', 'warn', dueLeads, l => `<a href="#" class="mini" data-act="open" data-mod="leads" data-id="${l.id}"><span class="mini-t">${esc(l.full_name)}</span><span class="mini-x ${l.next_followup < T ? 'late' : ''}">${esc(l.next_action || '')}</span>${pill(l.priority)}</a>`, 'leads', 'leads_due') : ''}
    ${can('docs') ? attentionList('Document alerts', 'bad', docAlerts, d => `<a href="#" class="mini" data-act="open" data-mod="docs" data-id="${d.id}"><span class="mini-t">${esc(d.type)} · ${esc(Repo.label('clients', d.client_id))}</span><span class="mini-x">${d.expiry ? fmtDate(d.expiry) : ''}</span>${pill(d.status)}</a>`, 'docs', 'docs_alert') : ''}
    ${can('comms') ? attentionList('Contact follow-ups due', 'warn', commDue, c => `<a href="#" class="mini" data-act="open" data-mod="comms" data-id="${c.id}"><span class="mini-t">${esc(c.party)} · ${esc(c.subject)}</span><span class="mini-x late">${fmtDate(c.followup_date)}</span></a>`, 'comms', 'comms_due') : ''}
  </div>
  ${teamRows.length ? `<h2 class="sec">Team this month</h2><section class="panel"><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Consultant</th><th>Leads vs target</th><th>Conversions vs target</th></tr></thead><tbody>${teamRows.map(({ s, lm, cm }) => `<tr><td><b>${esc(s.name)}</b><div class="mute small">${esc(s.title)}</div></td><td><div class="tgt"><span>${lm} / ${s.lead_target}</span>${bar2(lm, s.lead_target)}</div></td><td><div class="tgt"><span>${cm} / ${s.conv_target}</span>${bar2(cm, s.conv_target)}</div></td></tr>`).join('')}</tbody></table></div></section>` : ''}
  ${checks.length ? `<h2 class="sec">Management control checklist</h2>
  <section class="panel checklist">${checks.map(({ key, c, n, bad }) => `<div class="chk-row ${bad ? 'bad' : 'ok'}"><span class="chk-ic">${icon(bad ? 'warn' : 'ok', 20)}</span><div class="chk-t"><b>${esc(c.label)}</b><span class="mute small">${bad ? `${bad} of ${n} need attention` : `All ${n} compliant`}</span></div>${bad ? `<button class="btn sm" data-act="go" data-mod="${c.mod}" data-check="${key}">Review ${bad}</button>` : ''}</div>`).join('')}</section>`: ''}
  <p class="mute small foot-note">Figures are live from the registers you can access. Money is converted to ${esc(D)} using the rates in Settings, last updated ${esc(fmtDate(Repo.settings.ratesUpdated))}.</p>`;
}
