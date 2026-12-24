/* ============================================================
   AGS CRM · data layer
   ------------------------------------------------------------
   Every screen reads and writes through `Repo`. Repo keeps an
   in-memory copy and hands each change to an ADAPTER.

   To connect the database later, write an adapter with the same
   five methods as LocalAdapter below (load, upsert, remove,
   saveSettings, appendAudit) and set `Repo.useAdapter(yours)`
   before `Repo.init()`. No screen needs to change.
   ============================================================ */

const STORE_KEY = 'ags-crm-v1';

const LocalAdapter = {
  name: 'local',
  _mem: null,
  _read() {
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) return JSON.parse(raw); } catch (e) { /* storage unavailable */ }
    return this._mem;
  },
  _write(snap) {
    this._mem = snap;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(snap)); } catch (e) { /* keep in memory only */ }
  },
  /** @returns {Promise<{data,settings,audit,seeded}|null>} */
  async load() { return this._read(); },
  async upsert(mod, rec, snap) { this._write(snap); },
  async remove(mod, id, snap) { this._write(snap); },
  async saveSettings(settings, snap) { this._write(snap); },
  async appendAudit(entry, snap) { this._write(snap); },
  async replaceAll(snap) { this._write(snap); },
};

const Repo = (() => {
  let adapter = LocalAdapter;
  const state = { data: {}, settings: {}, audit: [], seeded: false };
  const listeners = new Set();
  let session = { userId: null };
  Object.keys(SCHEMA).forEach(m => state.data[m] = []);

  const snapshot = () => ({ data: state.data, settings: state.settings, audit: state.audit, seeded: state.seeded });
  const emit = () => listeners.forEach(fn => fn());
  const defaultSettings = () => ({
    lists: JSON.parse(JSON.stringify(DEFAULT_LISTS)),
    rates: { ...DEFAULT_RATES },
    displayCurrency: 'KES',
    company: { name: BRAND.name, tagline: BRAND.tagline, email: '', phone: '' },
    ratesUpdated: today(),
  });

  function nextId(mod) {
    const s = SCHEMA[mod];
    let max = 0;
    state.data[mod].forEach(r => { const n = parseInt(String(r.id).slice(s.prefix.length), 10); if (n > max) max = n; });
    return s.prefix + pad(max + 1, s.pad);
  }
  function diff(a, b) {
    const out = [];
    Object.keys({ ...a, ...b }).forEach(k => { if (JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]) && k !== 'last_updated') out.push({ k, from: a?.[k] ?? '', to: b?.[k] ?? '' }); });
    return out;
  }
  function log(action, mod, id, changes) {
    const entry = { ts: new Date().toISOString(), user: session.userId, action, mod, id, changes: (changes || []).slice(0, 12) };
    state.audit.unshift(entry);
    if (state.audit.length > 600) state.audit.length = 600;
    adapter.appendAudit(entry, snapshot());
  }

  return {
    useAdapter(a) { adapter = a; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async init() {
      const saved = await adapter.load();
      if (saved && saved.data) {
        Object.assign(state, { data: { ...state.data, ...saved.data }, settings: saved.settings || defaultSettings(), audit: saved.audit || [], seeded: !!saved.seeded });
        const d = defaultSettings();
        state.settings.lists = { ...d.lists, ...(state.settings.lists || {}) };
        state.settings.rates = { ...d.rates, ...(state.settings.rates || {}) };
        state.settings.company = { ...d.company, ...(state.settings.company || {}) };
        state.settings.displayCurrency = state.settings.displayCurrency || 'KES';
      } else {
        state.settings = defaultSettings();
        Object.assign(state.data, Seed.build());
        state.seeded = true;
        await adapter.replaceAll(snapshot());
      }
    },
    setSession(userId) { session = { userId }; },
    get userId() { return session.userId; },
    get settings() { return state.settings; },
    get audit() { return state.audit; },
    get seeded() { return state.seeded; },
    list: mod => state.data[mod] || [],
    get: (mod, id) => (state.data[mod] || []).find(r => r.id === id),
    nextId,
    label(mod, id) {
      if (!id) return '';
      const r = this.get(mod, id); if (!r) return id;
      if (mod === 'cases') return id + ' · ' + (this.get('clients', r.client_id)?.full_name || '');
      return r.full_name || r.name || r.title || id;
    },
    create(mod, rec) {
      rec = { ...rec, id: rec.id || nextId(mod) };
      if (mod === 'leads' || mod === 'clients') rec.created_by = rec.created_by || session.userId;
      state.data[mod].push(rec);
      log('create', mod, rec.id, []);
      adapter.upsert(mod, rec, snapshot()); emit();
      return rec;
    },
    update(mod, id, patch) {
      const i = state.data[mod].findIndex(r => r.id === id); if (i < 0) return null;
      const before = state.data[mod][i];
      const after = { ...before, ...patch };
      const changes = diff(before, after);
      if (!changes.length) return before;
      state.data[mod][i] = after;
      log('update', mod, id, changes);
      adapter.upsert(mod, after, snapshot()); emit();
      return after;
    },
    remove(mod, id) {
      state.data[mod] = state.data[mod].filter(r => r.id !== id);
      log('delete', mod, id, []);
      adapter.remove(mod, id, snapshot()); emit();
    },
    saveSettings(patch) {
      const before = state.settings;
      state.settings = { ...state.settings, ...patch };
      const ch = diff(before, state.settings).filter(c => c.k !== 'updated');
      if (ch.length && session.userId) log('update', 'settings', 'Settings', ch.map(c => ({ k: c.k, from: typeof c.from === 'object' ? '' : c.from, to: typeof c.to === 'object' ? 'updated' : c.to })));
      adapter.saveSettings(state.settings, snapshot()); emit();
    },
    exportAll() { return JSON.stringify({ app: 'ags-crm', version: 1, exported: new Date().toISOString(), ...snapshot() }, null, 1); },
    importAll(json) {
      const o = JSON.parse(json);
      if (!o || !o.data) throw new Error('This file is not an AGS CRM backup.');
      Object.keys(SCHEMA).forEach(m => state.data[m] = Array.isArray(o.data[m]) ? o.data[m] : []);
      state.settings = o.settings || defaultSettings(); state.audit = o.audit || []; state.seeded = false;
      adapter.replaceAll(snapshot()); emit();
    },
    loadSample() { state.settings = defaultSettings(); Object.assign(state.data, Seed.build()); state.audit = []; state.seeded = true; adapter.replaceAll(snapshot()); emit(); },
    clearAll() { Object.keys(SCHEMA).forEach(m => { if (m !== 'staff') state.data[m] = []; }); state.audit = []; state.seeded = false; adapter.replaceAll(snapshot()); emit(); },
    listFor(name) { return state.settings.lists[name] || DEFAULT_LISTS[name] || []; },
  };
})();

/* ---------- Business rules and computed values ---------- */
const Calc = {
  rate: c => (Repo.settings.rates[c] ?? 1),
  toKES(a, c) { return (+a || 0) * this.rate(c || 'KES'); },
  convert(a, from, to) { return (+a || 0) * this.rate(from || 'KES') / this.rate(to || 'KES'); },
  payBalance: p => Math.max(0, (+p.due_amount || 0) - (+p.received || 0)),
  payStatus(p) {
    if (p.status === 'Refunded' || p.status === 'Cancelled') return p.status;
    const due = +p.due_amount || 0, got = +p.received || 0;
    if (got > 0 && +p.refund >= got) return 'Refunded';
    if (got > 0 && got >= due) return 'Paid';
    if (got > 0) return (p.due_date && p.due_date < today()) ? 'Overdue' : 'Part Paid';
    if (due > 0 && p.due_date && p.due_date < today()) return 'Overdue';
    return 'Unpaid';
  },
  /* Amount paid on a case, in the case's own currency */
  casePaid(c) {
    const cur = c.value_ccy || 'KES';
    return Repo.list('payments').filter(p => p.case_id === c.id && p.status !== 'Cancelled' && p.type !== 'Refund')
      .reduce((s, p) => s + this.convert(p.received, p.currency, cur) - this.convert(p.refund, p.currency, cur), 0);
  },
  overdueDays(t) { return (!CLOSED_TASK(t.status) && t.due && t.due < today()) ? daysBetween(t.due, today()) : 0; },
  isOpenCase: c => c.outcome === 'Pending' && !['Completed', 'Cancelled', 'Withdrawn', 'Refused'].includes(c.stage),
  /* Convert to the currency the user chose to display */
  disp(a, c) { return this.convert(a, c, Repo.settings.displayCurrency); },
};

const money = (a, c) => {
  c = c || 'KES';
  const n = Math.round((+a || 0) * 100) / 100;
  if (c === 'Other') return n.toLocaleString('en-GB', { maximumFractionDigits: 0 });
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: c, maximumFractionDigits: 0, currencyDisplay: c === 'KES' ? 'code' : 'symbol' }).format(n).replace(/\u00a0/g, ' '); }
  catch (e) { return c + ' ' + n.toLocaleString('en-GB'); }
};
const moneyD = (a, c) => money(Calc.disp(a, c), Repo.settings.displayCurrency);
const compact = n => { const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : a >= 1e3 ? (n / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(Math.round(n)); };

/* Mask M-Pesa / bank references so the full code is never stored */
const maskRef = s => { s = String(s || '').trim(); if (!s || s.includes('•')) return s; if (s.length <= 5) return s; return s.slice(0, 3) + '••••' + s.slice(-2); };

/* ---------- Scope: what the signed-in user may see ---------- */
const Scope = {
  user: () => Repo.get('staff', Repo.userId),
  role: () => Scope.user()?.role || 'Consultant',
  perm(mod) { return PERMS[this.role()]?.[mod] || ''; },
  can: (mod, w) => w ? Scope.perm(mod) === 'rw' : !!Scope.perm(mod),
  /* Money views (totals, receivables, charts) are for everyone except Consultants */
  fin: () => Scope.role() !== 'Consultant',
  /* Manager team = themselves plus staff whose Supervisor is them */
  team() { const u = Scope.user(); return new Set([u.id, ...Repo.list('staff').filter(s => s.supervisor === u.id).map(s => s.id)]); },
  /* Returns a test function for which records of a register the current user may see */
  pred(mod) {
    const u = Scope.user(), role = Scope.role(); if (!u || role === 'Admin') return () => true;
    if (role === 'Finance') {
      if (mod === 'tasks') return r => r.assigned_to === u.id;
      if (mod === 'comms') {
        const pc = new Set(Repo.list('payments').map(p => p.client_id)), pk = new Set(Repo.list('payments').map(p => p.case_id));
        return r => r.staff === u.id || pc.has(r.related_id) || pk.has(r.related_id);
      }
      return () => true;
    }
    if (role === 'Manager') {
      const T = Scope.team(); const ownC = new Set(Repo.list('clients').filter(c => T.has(c.consultant)).map(c => c.id));
      switch (mod) {
        case 'leads': return r => T.has(r.assigned_to);
        case 'clients': return r => T.has(r.consultant);
        case 'cases': return r => T.has(r.consultant);
        case 'tasks': return r => T.has(r.assigned_to);
        case 'comms': return r => T.has(r.staff);
        case 'docs': return r => ownC.has(r.client_id);
        case 'payments': { const ownK = new Set(Repo.list('cases').filter(c => T.has(c.consultant)).map(c => c.id)); return r => T.has(r.recorded_by) || ownK.has(r.case_id) || ownC.has(r.client_id); }
        case 'staff': return r => T.has(r.id);
        default: return () => true;
      }
    }
    /* Consultant: own records, plus leads, clients and cases in their assigned service lines */
    const L = new Set(u.service_lines || []);
    const clientSvc = Object.fromEntries(Repo.list('clients').map(c => [c.id, c]));
    const cOk = c => c && (c.consultant === u.id || L.has(c.service));
    switch (mod) {
      case 'leads': return r => r.assigned_to === u.id || L.has(r.service);
      case 'clients': return r => cOk(r);
      case 'cases': return r => r.consultant === u.id || cOk(clientSvc[r.client_id]);
      case 'tasks': return r => r.assigned_to === u.id;
      case 'comms': return r => r.staff === u.id;
      case 'docs': return r => cOk(clientSvc[r.client_id]);
      case 'payments': return r => r.recorded_by === u.id;
      case 'staff': return () => false;
      default: return () => true;
    }
  },
  rows(mod) { return Repo.list(mod).filter(Scope.pred(mod)); },
  vis(mod, r) { return Scope.pred(mod)(r); },
  /* Field-level hiding. With no record it answers for the whole column. */
  hide(mod, key, rec) {
    const role = Scope.role(), u = Scope.user();
    if (role === 'Consultant') {
      if (mod === 'agents' && ['basis', 'rate', 'terms', 'comm_due', 'comm_paid', 'comm_ccy'].includes(key)) return true;
      if (mod === 'payments' && key === 'verified') return false;
      if (mod === 'cases' && ['value', 'value_ccy', 'paid', 'outstanding'].includes(key)) return !!rec && rec.consultant !== u.id;
    }
    if (role === 'Finance' && mod === 'clients') {
      const f = getFld('clients', key); return !!f && f.t !== 'calc' && !['id', 'full_name', 'service', 'status', 'consultant'].includes(key);
    }
    return false;
  },
  /* Consultants edit only payments they recorded that Finance has not verified yet */
  canEdit(mod, r) {
    if (!Scope.can(mod, true)) return false;
    if (mod === 'payments' && Scope.role() === 'Consultant') return !r || (r.recorded_by === Scope.user().id && r.verified !== 'Yes');
    return true;
  },
  canDelete(mod) { return Scope.can(mod, true) && !(mod === 'payments' && Scope.role() === 'Consultant'); },
};
