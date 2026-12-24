/* ============================================================
   AGS CRM · app shell, routing, sign-in, global search
   ============================================================ */
CHANGE.filter = el => { el.classList.toggle('active', !!el.value); const st = vs(App.route); st.f[el.dataset.k] = el.value; st.page = 1; App.route === 'tasks' ? renderTasksBody() : renderRegistryBody(App.route); };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) { closeMenus(e); return; }
  const fn = ACT[el.dataset.act]; if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  if (!el.closest('.menu-wrap')) closeMenus(e);
  fn(el, e);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-act-change]'); if (el && CHANGE[el.dataset.actChange]) CHANGE[el.dataset.actChange](el, e); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-act]')) ACT[e.target.dataset.act](e.target, e); });
function closeMenus(e) { $$('.menu:not([hidden])').forEach(m => { if (!e || !m.parentElement.contains(e.target)) m.hidden = true; }); }

const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };

const App = {
  route: 'dashboard',
  async start() {
    await Repo.init();
    const saved = LS.get('ags-user');
    if (saved && Repo.get('staff', saved)) { Repo.setSession(saved); this.enter(); } else this.signIn();
    window.addEventListener('hashchange', () => { if (Repo.userId) this.nav(); });
  },
  signIn() {
    closeDrawer(); closeModal(); Repo.setSession(null);
    const staff = Repo.list('staff').filter(s => s.status !== 'Exited');
    const ROLE_SEES = { Admin: 'Everything, plus settings', Manager: 'Their team and its records', Consultant: 'Own records and service lines', Finance: 'Payments and receivables' };
    const order = ['Admin', 'Manager', 'Consultant', 'Finance'];
    const sorted = [...staff].sort((x, y) => order.indexOf(x.role) - order.indexOf(y.role));
    $('#root').innerHTML = `<main class="signin">
      <section class="si-art" aria-hidden="false">
        <svg class="si-orbit" viewBox="0 0 600 600" aria-hidden="true"><g transform="translate(300 300)"><g class="spin"><ellipse rx="270" ry="96" transform="rotate(-24)" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.5"/><ellipse rx="210" ry="74" transform="rotate(-24)" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="1.5"/><ellipse rx="270" ry="96" transform="rotate(-24)" fill="none" stroke="var(--gold)" stroke-width="3" stroke-dasharray="120 1580"/></g><circle r="64" fill="rgba(255,255,255,.07)"/><circle r="9" fill="var(--gold)"/></g></svg>
        <div class="si-copy">
          <p class="si-eyebrow">Alama Global Solutions</p>
          <h2>Connecting people.<br>Creating opportunities.</h2>
          <ul class="si-points">
            <li><b>One record, start to finish.</b><span>Enquiry, client, case, payment and documents stay linked.</span></li>
            <li><b>Every currency, one view.</b><span>Pay in KES, USD or GBP. Report in whichever you choose.</span></li>
            <li><b>Everyone sees what they need.</b><span>Access follows the role, so client data stays with the right people.</span></li>
          </ul>
        </div>
      </section>
      <section class="si-panel">
        <div class="si-card">
          <img src="${ASSETS.full}" alt="${esc(BRAND.name)} logo" class="signin-logo">
          <h1>Welcome back</h1>
          <p class="mute si-sub">Choose who is using the CRM today.</p>
          <div class="si-who" role="list">${sorted.map((x, i) => `<button class="who r-${esc(x.role.toLowerCase())}" role="listitem" data-id="${esc(x.id)}" style="animation-delay:${60 + i * 45}ms"><span class="who-av">${esc(initials(x.name))}</span><span class="who-t"><b>${esc(x.name)}</b><i>${esc(x.role)}</i><em>${esc(ROLE_SEES[x.role] || '')}</em></span><span class="who-go" aria-hidden="true">${icon('arrow', 16)}</span></button>`).join('')}</div>
        </div>
      </section></main>`;
    document.querySelectorAll('.si-who .who').forEach(b => b.onclick = () => { const id = b.dataset.id; Repo.setSession(id); LS.set('ags-user', id); Object.keys(VS).forEach(k => delete VS[k]); history.replaceState(null, '', '#dashboard'); this.enter(); });
  },
  enter() {
    const u = Scope.user();
    const nav = NAV.map(g => { const items = g.items.filter(([m]) => Scope.can(m)); return items.length ? `<div class="nav-g"><p>${g.group}</p>${items.map(([m, l, ic]) => `<a href="#${m}" class="nav-i" data-nav="${m}">${icon(ic, 19)}<span>${l}</span></a>`).join('')}</div>` : ''; }).join('');
    const addable = ['leads', 'clients', 'cases', 'tasks', 'comms', 'payments', 'docs', 'partners', 'agents'].filter(m => Scope.can(m, true));
    $('#root').innerHTML = `<div class="app"><aside class="side" id="side"><a href="#dashboard" class="brand"><span class="brand-mark"><img src="${ASSETS.mark}" alt=""></span><span class="brand-t"><b>ALAMA</b><i>Global Solutions</i></span></a><nav>${nav}</nav><p class="side-foot">${esc(Repo.settings.company.tagline)}</p></aside><div class="scrim nav-scrim" data-act="close-nav"></div>
      <div class="main"><header class="topbar"><button class="icon-btn menu-btn" data-act="open-nav" aria-label="Open menu">${icon('menu', 22)}</button>
        <div class="gsearch menu-wrap"><label class="search">${icon('search', 16)}<input id="gs" type="search" placeholder="Search people, cases, IDs" autocomplete="off" aria-label="Search everything"></label><div class="menu results" id="gs-res" hidden></div></div><span class="grow"></span>
        <label class="ccy" title="Totals are converted into this currency"><span class="mute small">Totals in</span><select id="top-ccy" data-act-change="top-ccy" aria-label="Display currency">${Repo.listFor('currency').filter(c => c !== 'Other').map(c => `<option ${Repo.settings.displayCurrency === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        ${addable.length ? `<div class="menu-wrap"><button class="btn" data-act="toggle-menu" data-t="add-menu">${icon('plus', 16)}<span class="hide-sm">New</span></button><div class="menu right" id="add-menu" hidden>${addable.map(m => `<button data-act="new" data-mod="${m}">${esc(SCHEMA[m].singular)}</button>`).join('')}</div></div>` : ''}
        <div class="menu-wrap"><button class="user-chip" data-act="toggle-menu" data-t="user-menu" aria-label="Account"><span class="avatar lg">${esc(initials(u.name))}</span><span class="user-t hide-sm"><b>${esc(u.name)}</b><i>${esc(u.role)}</i></span></button><div class="menu right" id="user-menu" hidden><p class="menu-h"><b>${esc(u.name)}</b><span class="mute small">${esc(u.title)} · ${esc(u.role)}</span></p><p class="menu-h menu-sub"><span class="mute small">Switch to</span></p>${Repo.list('staff').filter(x => x.status !== 'Exited' && x.id !== u.id).map(x => `<button data-act="switch-user" data-id="${esc(x.id)}">${esc(x.name)} <span class="mute small">· ${esc(x.role)}</span></button>`).join('')}<button data-act="signout">Sign out</button></div></div></header>
      <main id="view" tabindex="-1"></main></div></div>`;
    $('#gs').addEventListener('input', e => this.search(e.target.value));
    this.nav();
  },
  nav() {
    let r = location.hash.slice(1) || 'dashboard';
    if (!(r === 'dashboard' || SCHEMA[r] || r === 'settings') || !Scope.can(r)) r = 'dashboard';
    if (r !== this.route || !$('#view').innerHTML) { closeDrawer(); }
    if (location.hash.slice(1) !== r) { try { history.replaceState(null, '', '#' + r); } catch (e) { } }
    this.route = r; this.closeNav(); this.render(); window.scrollTo(0, 0);
  },
  render(keep) {
    const y = window.scrollY, r = this.route, v = $('#view'); if (!v) return;
    v.innerHTML = r === 'dashboard' ? dashHTML() : r === 'settings' ? settingsHTML() : r === 'tasks' ? tasksHTML() : registryHTML(r);
    if (r === 'tasks') renderTasksBody(); else if (SCHEMA[r]) renderRegistryBody(r);
    $$('.nav-i').forEach(a => a.classList.toggle('on', a.dataset.nav === r));
    const t = Object.assign({ dashboard: 'Dashboard', settings: 'Settings' }, Object.fromEntries(Object.entries(SCHEMA).map(([k, s]) => [k, s.label])))[r];
    document.title = t + ' · ' + Repo.settings.company.name;
    if (UI.drawer) { Repo.get(UI.drawer.mod, UI.drawer.id) ? openDrawer(UI.drawer.mod, UI.drawer.id, true) : closeDrawer(); }
    if (keep) window.scrollTo(0, y);
  },
  closeNav() { $('#side')?.classList.remove('open'); document.body.classList.remove('nav-open'); },
  search(q) {
    const box = $('#gs-res'); q = q.trim().toLowerCase(); if (q.length < 2) { box.hidden = true; return; }
    const words = q.split(/\s+/); const out = [];
    ['leads', 'clients', 'cases', 'partners', 'agents'].filter(m => Scope.can(m)).forEach(m => {
      Scope.rows(m).forEach(r => { const hay = (searchText(m, r) + ' ' + (m === 'cases' ? Repo.label('clients', r.client_id).toLowerCase() : '')); if (words.every(w => hay.includes(w))) out.push([m, r]); });
    });
    const top = out.slice(0, 9);
    box.innerHTML = top.length ? top.map(([m, r]) => { const s = SCHEMA[m]; const t = typeof s.title === 'function' ? s.title(r) : r[s.title]; return `<button data-act="open-result" data-mod="${m}" data-id="${esc(r.id)}"><span class="res-k">${esc(s.singular)}</span><span><b>${esc(m === 'cases' ? Repo.label('clients', r.client_id) : t)}</b><i>${esc(r.id)} · ${esc(s.sub(r))}</i></span></button>`; }).join('') + (out.length > 9 ? `<p class="menu-h small mute">${out.length - 9} more. Refine your search.</p>` : '') : '<p class="menu-h mute">Nothing found.</p>';
    box.hidden = false;
  },
};
ACT['open-nav'] = () => { $('#side').classList.add('open'); document.body.classList.add('nav-open'); };
ACT['close-nav'] = () => App.closeNav();
ACT['toggle-menu'] = el => { const m = $('#' + el.dataset.t); const was = m.hidden; closeMenus(); m.hidden = !was; };
ACT['open-result'] = el => { $('#gs-res').hidden = true; $('#gs').value = ''; openDrawer(el.dataset.mod, el.dataset.id); };
const resetViews = () => { Object.keys(VS).forEach(k => delete VS[k]); };
ACT['switch-user'] = el => { Repo.setSession(el.dataset.id); LS.set('ags-user', el.dataset.id); closeDrawer(); resetViews(); history.replaceState(null, '', '#dashboard'); App.enter(); };
ACT.signout = () => { LS.set('ags-user', null); App.signIn(); };
CHANGE['top-ccy'] = el => { Repo.saveSettings({ displayCurrency: el.value }); App.render(true); toast('Totals now show in ' + el.value); };

App.start();
