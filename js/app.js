// ECC Hub — Phase 1
// No build step: plain JavaScript modules. Supabase is the database + login.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { CONFIG } from './config.js';

const sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/* =========================================================
   Constants
   ========================================================= */
const STAGES = [
  ['lead', 'Lead', 'sales'], ['meeting', 'Meeting', 'sales'], ['estimate', 'Estimate', 'sales'], ['contract', 'Contract', 'sales'],
  ['design', 'Design', 'project'], ['ordering', 'Ordering', 'project'], ['production', 'Production', 'project'],
  ['painting', 'Painting', 'project'], ['assembly_staging', 'Assembly / staging', 'project'], ['packaging', 'Packaging', 'project'],
  ['delivery', 'Delivery', 'project'], ['install', 'Install', 'project'], ['punch_out', 'Punch-out', 'project'],
  ['complete', 'Complete', 'done'], ['lost', 'Lost / declined', 'done'],
];
const STAGE_LABEL = Object.fromEntries(STAGES.map(([k, l]) => [k, l]));
const ACTIVE_STAGES = STAGES.filter((s) => s[2] !== 'done').map((s) => s[0]);
const ROLES = [['owner', 'Owner'], ['admin', 'Admin'], ['project_manager', 'Project manager'], ['staff', 'Staff']];
const PRO_KINDS = [['contractor', 'Contractor'], ['designer', 'Designer'], ['other', 'Other']];
const EVENT_KINDS = ['Appointment', 'Consultation', 'Measure', 'Design meeting', 'Delivery', 'Install', 'Punch-out', 'Service', 'Other'];

const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  clients: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><circle cx="18" cy="9" r="3"/><path d="M17 15c3 0 5 2 5 5"/>',
  folders: '<path d="M3 6a1 1 0 0 1 1-1h6l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  alerts: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  admin: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

/* =========================================================
   Helpers
   ========================================================= */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const fullName = (c) => [c?.first_name, c?.last_name].filter(Boolean).join(' ') || c?.email || 'Unnamed client';
const secondName = (c) => [c?.second_first_name, c?.second_last_name].filter(Boolean).join(' ');
const clientLabel = (c) => { const s = secondName(c); return s ? `${fullName(c)} & ${s}` : fullName(c); };
const proLabel = (p) => p?.company || p?.contact_name || 'Unnamed';
const addr = (o, p = '') => [o?.[p + 'street'], o?.[p + 'unit'], [o?.[p + 'city'], o?.[p + 'state']].filter(Boolean).join(', '), o?.[p + 'zip']].filter(Boolean).join(' ');
const digits = (s) => String(s || '').replace(/\D/g, '');
const fmtDate = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const fmtDateTime = (d) => d ? new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
const fmtTime = (d) => new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const ago = (d) => {
  if (!d) return '';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(d);
};
const toLocalInput = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const formData = (form) => {
  const o = {};
  for (const [k, v] of new FormData(form).entries()) o[k] = typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;
  return o;
};
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
function modal(title, html, onMount) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" role="dialog" aria-label="${esc(title)}"><div class="spread"><h2>${esc(title)}</h2><button class="btn small" data-close>Close</button></div>${html}</div>`;
  document.body.appendChild(bg);
  const close = () => bg.remove();
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  onMount?.(bg, close);
  return close;
}
async function q(promise) {
  const { data, error } = await promise;
  if (error) { console.error(error); toast(error.message); throw error; }
  return data;
}
const opt = (pairs, sel) => pairs.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('');
const field = (name, label, val, type = 'text', extra = '') =>
  `<div class="f"><label for="f-${name}">${esc(label)}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(val ?? '')}" ${extra}></div>`;
const area = (name, label, val) => `<div class="f"><label for="f-${name}">${esc(label)}</label><textarea id="f-${name}" name="${name}">${esc(val ?? '')}</textarea></div>`;
const stagePill = (j) => `<span class="pill ${['complete'].includes(j.stage) ? 'green' : j.stage === 'lost' ? 'grey' : 'walnut'}">${esc(STAGE_LABEL[j.stage])}</span>${j.hold_type ? ` <span class="pill hold">${j.hold_type === 'service' ? 'Service' : 'Reorder'}</span>` : ''}`;

/* =========================================================
   Session, profile, badge
   ========================================================= */
const state = { session: null, profile: null, unread: 0, wordmark: '' };
const isAdmin = () => ['owner', 'admin'].includes(state.profile?.role);

async function loadWordmark() {
  try { state.wordmark = await (await fetch('/icons/wordmark.svg')).text(); } catch { state.wordmark = '<b>ELEVATION</b>'; }
}

async function refreshUnread() {
  const { data } = await sb.rpc('unread_alert_count');
  state.unread = data || 0;
  $$('[data-badge]').forEach((el) => { el.textContent = state.unread; el.style.display = state.unread ? '' : 'none'; });
  try {
    if ('setAppBadge' in navigator) state.unread ? navigator.setAppBadge(state.unread) : navigator.clearAppBadge();
  } catch { /* badge not supported on this device */ }
}

function listenForAlerts() {
  sb.channel('alerts-feed')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, (p) => {
      toast(p.new.title);
      refreshUnread();
      if (location.hash.startsWith('#/alerts') || location.hash === '#/' || location.hash === '') route();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'alerts' }, () => refreshUnread())
    .subscribe();
}

/* =========================================================
   Shell
   ========================================================= */
const NAV = [
  ['#/', 'home', 'Home'], ['#/pipeline', 'pipeline', 'Pipeline'], ['#/clients', 'clients', 'Clients'],
  ['#/folders', 'folders', 'Pros'], ['#/calendar', 'calendar', 'Calendar'], ['#/alerts', 'alerts', 'Alerts'],
];
function shell(active, inner) {
  const side = [...NAV, ...(isAdmin() ? [['#/admin', 'admin', 'Admin']] : [])].map(([href, ic, label]) =>
    `<a href="${href}" class="${active === ic ? 'on' : ''}" title="${label}">${icon(ic)}<span class="label">${label}</span>${ic === 'alerts' ? `<span class="dot" data-badge style="${state.unread ? '' : 'display:none'}">${state.unread}</span>` : ''}</a>`).join('');
  const tabs = [['#/', 'home', 'Home'], ['#/pipeline', 'pipeline', 'Pipeline'], ['#/clients', 'clients', 'Clients'], ['#/calendar', 'calendar', 'Calendar'], ['#/alerts', 'alerts', 'Alerts']]
    .map(([href, ic, label]) => `<a href="${href}" class="${active === ic ? 'on' : ''}">${icon(ic)}${label}${ic === 'alerts' ? `<span class="dot" data-badge style="${state.unread ? '' : 'display:none'}">${state.unread}</span>` : ''}</a>`).join('');
  return `<div class="shell">
    <nav class="side"><div class="brand">${state.wordmark}</div>${side}
      <div class="who"><span class="label">${esc(state.profile?.full_name || state.profile?.email)}<br></span><a href="#/signout">Sign out</a></div></nav>
    <main class="main">${inner}</main>
    <nav class="tabs">${tabs}</nav></div>`;
}
const render = (active, inner) => { $('#app').innerHTML = shell(active, inner); window.scrollTo(0, 0); };

/* =========================================================
   Sign in / owner setup / password reset
   ========================================================= */
function authScreen(mode = 'signin', message = '') {
  const titles = { signin: 'Sign in', signup: 'Create your account', forgot: 'Reset your password', reset: 'Set a new password' };
  const body = {
    signin: `${field('email', 'Email', '', 'email', 'autocomplete="email" required')}${field('password', 'Password', '', 'password', 'autocomplete="current-password" required')}
      <button class="btn primary">Sign in</button>
      <p class="small"><a href="#" data-mode="forgot">Forgot password?</a> · <a href="#" data-mode="signup">Create an account</a></p>`,
    signup: `${field('full_name', 'Your name', '', 'text', 'required')}${field('email', 'Email', '', 'email', 'autocomplete="email" required')}${field('password', 'Password (8+ characters)', '', 'password', 'autocomplete="new-password" minlength="8" required')}
      <button class="btn primary">Create account</button>
      <p class="small muted">The first account becomes the Owner. Anyone after that waits until the Owner approves them.</p>
      <p class="small"><a href="#" data-mode="signin">Back to sign in</a></p>`,
    forgot: `${field('email', 'Email', '', 'email', 'required')}<button class="btn primary">Send reset link</button><p class="small"><a href="#" data-mode="signin">Back to sign in</a></p>`,
    reset: `${field('password', 'New password (8+ characters)', '', 'password', 'minlength="8" required autocomplete="new-password"')}<button class="btn primary">Save password</button>`,
  }[mode];
  $('#app').innerHTML = `<div class="auth"><div class="box"><div class="head">${state.wordmark}<div class="small" style="margin-top:10px;color:#b9b9b6;letter-spacing:2px;text-transform:uppercase">Hub</div></div>
    <form id="auth">${message ? `<div class="note">${esc(message)}</div>` : ''}<h2 style="margin-bottom:14px">${titles[mode]}</h2><div id="auth-err"></div>${body}</form></div></div>`;
  $$('[data-mode]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); authScreen(a.dataset.mode); }));
  $('#auth').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const btn = $('button', e.target); btn.disabled = true;
    const fail = (m) => { $('#auth-err').innerHTML = `<div class="error">${esc(m)}</div>`; btn.disabled = false; };
    if (mode === 'signin') {
      const { error } = await sb.auth.signInWithPassword({ email: d.email, password: d.password });
      if (error) return fail(error.message);
      location.hash = '#/'; start();
    } else if (mode === 'signup') {
      const { data, error } = await sb.auth.signUp({ email: d.email, password: d.password, options: { data: { full_name: d.full_name }, emailRedirectTo: location.origin } });
      if (error) return fail(error.message);
      if (data.session) { location.hash = '#/'; start(); } else authScreen('signin', 'Check your email for a link to confirm your account, then sign in.');
    } else if (mode === 'forgot') {
      const { error } = await sb.auth.resetPasswordForEmail(d.email, { redirectTo: location.origin });
      if (error) return fail(error.message);
      authScreen('signin', 'If that email has an account, a reset link is on its way.');
    } else if (mode === 'reset') {
      const { error } = await sb.auth.updateUser({ password: d.password });
      if (error) return fail(error.message);
      toast('Password saved'); location.hash = '#/'; start();
    }
  });
}

/* =========================================================
   Home
   ========================================================= */
async function viewHome() {
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  const week = new Date(today0); week.setDate(week.getDate() + 7);
  const [jobs, events, alerts] = await Promise.all([
    q(sb.from('jobs').select('id,stage,hold_type').in('stage', ACTIVE_STAGES)),
    q(sb.from('events').select('id,title,starts_at,all_day,location,job_id').gte('starts_at', today0.toISOString()).lt('starts_at', week.toISOString()).order('starts_at')),
    q(sb.from('alerts').select('*').is('read_at', null).order('created_at', { ascending: false }).limit(8)),
  ]);
  const count = (f) => jobs.filter(f).length;
  const sales = count((j) => ['lead', 'meeting', 'estimate', 'contract'].includes(j.stage));
  const leads = count((j) => j.stage === 'lead');
  const hold = count((j) => j.hold_type);
  const inProd = jobs.length - sales;
  render('home', `
    <div class="topbar"><h1>Hi ${esc((state.profile?.full_name || '').split(' ')[0] || 'there')}</h1>
      <div class="actions"><a class="btn primary" href="#/clients/new">+ New client</a></div></div>
    <div class="stats">
      <a class="stat" href="#/pipeline?s=lead" style="text-decoration:none"><b>${leads}</b><span class="muted">New leads</span></a>
      <a class="stat" href="#/pipeline?g=sales" style="text-decoration:none"><b>${sales}</b><span class="muted">In sales</span></a>
      <a class="stat" href="#/pipeline?g=project" style="text-decoration:none"><b>${inProd}</b><span class="muted">Active projects</span></a>
      <a class="stat" href="#/pipeline?s=hold" style="text-decoration:none"><b>${hold}</b><span class="muted">Service / reorder</span></a>
    </div>
    <div class="grid two" style="margin-top:16px">
      <section><div class="spread" style="margin-bottom:8px"><h3>Needs attention</h3><a class="small" href="#/alerts">All alerts</a></div>
        <div class="list">${alerts.length ? alerts.map(alertRow).join('') : '<div class="empty">Nothing waiting on you.</div>'}</div></section>
      <section><div class="spread" style="margin-bottom:8px"><h3>Next 7 days</h3><a class="small" href="#/calendar">Calendar</a></div>
        <div class="list">${events.length ? events.map((e) => `<a href="${e.job_id ? '#/jobs/' + e.job_id : '#/calendar'}"><div class="title">${esc(e.title)}</div><div class="small muted">${e.all_day ? fmtDate(e.starts_at) + ' · all day' : fmtDateTime(e.starts_at)}${e.location ? ' · ' + esc(e.location) : ''}</div></a>`).join('') : '<div class="empty">Nothing scheduled this week.</div>'}</div></section>
    </div>
    <div class="quick" style="margin-top:18px">
      <a class="btn" href="#/folders">Contractors & designers</a>
      ${isAdmin() ? '<a class="btn" href="#/admin">Admin</a>' : ''}
      <button class="btn" id="notif-btn">Turn on notifications</button>
      <a class="btn" href="#/signout">Sign out</a>
    </div>`);
  bindAlertRows();
  $('#notif-btn').addEventListener('click', enableNotifications);
}

/* =========================================================
   Alerts
   ========================================================= */
const alertRow = (a) => `<a href="${a.link ? '#' + a.link : '#/alerts'}" data-alert="${a.id}" class="${a.read_at ? '' : 'unread'}">
  <div class="spread"><span class="title">${esc(a.title)}</span><span class="small muted">${ago(a.created_at)}</span></div>
  ${a.body ? `<div class="small muted">${esc(a.body)}</div>` : ''}</a>`;
function bindAlertRows() {
  $$('[data-alert]').forEach((el) => el.addEventListener('click', async () => {
    await sb.from('alerts').update({ read_at: new Date().toISOString() }).eq('id', el.dataset.alert).is('read_at', null);
    refreshUnread();
  }));
}
async function viewAlerts() {
  const rows = await q(sb.from('alerts').select('*').order('created_at', { ascending: false }).limit(100));
  render('alerts', `<div class="topbar"><h1>Alerts</h1><div class="actions"><button class="btn" id="read-all">Mark all read</button></div></div>
    <div class="list">${rows.length ? rows.map(alertRow).join('') : '<div class="empty">No alerts yet. New inquiries and follow-ups show up here.</div>'}</div>`);
  bindAlertRows();
  $('#read-all').addEventListener('click', async () => {
    await q(sb.from('alerts').update({ read_at: new Date().toISOString() }).is('read_at', null));
    await refreshUnread(); viewAlerts();
  });
}

/* =========================================================
   Pipeline
   ========================================================= */
async function viewPipeline(params) {
  const jobs = await q(sb.from('jobs').select('id,title,stage,hold_type,hold_reason,stage_changed_at,client:clients(id,first_name,last_name,second_first_name,second_last_name,city),pro:pros(company,contact_name)').order('stage_changed_at', { ascending: false }));
  const filter = params.get('s') || (params.get('g') ? 'g:' + params.get('g') : 'active');
  const tabs = [['active', 'All active'], ['g:sales', 'Sales'], ['g:project', 'Projects'], ['hold', 'Service / reorder'],
    ...STAGES.map(([k, l]) => [k, l])];
  const matchKey = (k, j) => {
    if (k === 'active') return ACTIVE_STAGES.includes(j.stage);
    if (k === 'hold') return !!j.hold_type;
    if (k.startsWith('g:')) return STAGES.find((s) => s[0] === j.stage)?.[2] === k.slice(2);
    return j.stage === k;
  };
  const matches = (j) => matchKey(filter, j);
  const counts = (k) => jobs.filter((j) => matchKey(k, j)).length;
  const card = (j, cls = '') => `<a href="#/jobs/${j.id}" class="${cls}" draggable="${cls ? 'true' : 'false'}" data-job="${j.id}">
    <div class="title">${esc(j.title)}</div>
    <div class="small muted">${esc(clientLabel(j.client))}${j.client?.city ? ' · ' + esc(j.client.city) : ''}${j.pro ? ' · via ' + esc(proLabel(j.pro)) : ''}</div>
    <div class="row small" style="margin-top:4px">${stagePill(j)} <span class="muted">${ago(j.stage_changed_at)}</span></div></a>`;
  const list = jobs.filter(matches);
  render('pipeline', `<div class="topbar"><h1>Pipeline</h1><div class="actions"><a class="btn primary" href="#/clients/new">+ New lead</a></div></div>
    <div class="board on">${STAGES.filter((s) => s[0] !== 'lost').map(([k, l]) => {
      const js = jobs.filter((j) => j.stage === k);
      return `<div class="col" data-stage="${k}"><h3><span>${esc(l)}</span><span>${js.length}</span></h3>${js.map((j) => card(j, 'jcard')).join('')}</div>`;
    }).join('')}</div>
    <div class="phone-pipeline">
      <div class="stage-tabs">${tabs.map(([k, l]) => `<button data-filter="${k}" class="${filter === k ? 'on' : ''}">${esc(l)} <span class="muted">${counts(k)}</span></button>`).join('')}</div>
      <div class="list">${list.length ? list.map((j) => card(j)).join('') : '<div class="empty">No jobs here.</div>'}</div>
    </div>`);
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.filter;
    location.hash = '#/pipeline' + (k === 'active' ? '' : k.startsWith('g:') ? '?g=' + k.slice(2) : '?s=' + k);
  }));
  $('.stage-tabs .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  // Drag and drop on the computer board
  let dragging = null;
  $$('.jcard').forEach((c) => c.addEventListener('dragstart', (e) => { dragging = c.dataset.job; e.dataTransfer.effectAllowed = 'move'; }));
  $$('.col').forEach((col) => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', async (e) => {
      e.preventDefault(); col.classList.remove('drop');
      if (!dragging) return;
      await q(sb.from('jobs').update({ stage: col.dataset.stage }).eq('id', dragging));
      toast(`Moved to ${STAGE_LABEL[col.dataset.stage]}`); dragging = null; route();
    });
  });
}

/* =========================================================
   Job page
   ========================================================= */
async function viewJob(id) {
  const [job, events, follows, history] = await Promise.all([
    q(sb.from('jobs').select('*, client:clients(*), pro:pros(*)').eq('id', id).single()),
    q(sb.from('events').select('*').eq('job_id', id).order('starts_at')),
    q(sb.from('follow_ups').select('*').eq('job_id', id).order('due_at')),
    q(sb.from('job_stage_history').select('*').eq('job_id', id).order('changed_at', { ascending: false })),
  ]);
  const c = job.client || {};
  const idx = STAGES.findIndex((s) => s[0] === job.stage);
  const next = STAGES[idx + 1] && STAGES[idx + 1][2] !== 'done' ? STAGES[idx + 1] : (job.stage === 'punch_out' ? STAGES.find((s) => s[0] === 'complete') : null);
  render('pipeline', `
    <div class="topbar"><div><a href="#/pipeline" class="small">← Pipeline</a><h1 style="margin-top:4px">${esc(job.title)}</h1><div class="row" style="margin-top:6px">${stagePill(job)}</div></div>
      <div class="actions"><button class="btn" id="edit-job">Edit</button></div></div>
    <div class="grid side-split">
      <div class="stack">
        <div class="card">
          <h3 style="margin-bottom:10px">Stage</h3>
          <div class="row">
            <select id="stage" style="max-width:260px">${STAGES.map(([k, l]) => `<option value="${k}" ${k === job.stage ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
            ${next ? `<button class="btn primary" id="next-stage" data-to="${next[0]}">Move to ${esc(next[1])} →</button>` : ''}
          </div>
          <div class="row" style="margin-top:12px">
            ${job.hold_type
              ? `<div class="note" style="margin:0;flex:1"><b>${job.hold_type === 'service' ? 'Service' : 'Reorder'} hold:</b> ${esc(job.hold_reason || '')}</div><button class="btn" id="release-hold">Resume job</button>`
              : `<button class="btn" data-hold="reorder">Put on reorder hold</button><button class="btn" data-hold="service">Put on service hold</button>`}
          </div>
          ${job.stage === 'lead' ? `<div class="row" style="margin-top:12px"><button class="btn" id="contacted">${job.last_contact_at ? 'Contacted ' + ago(job.last_contact_at) + ' · update' : 'Mark as contacted'}</button></div>` : ''}
        </div>
        <div class="card">
          <div class="spread" style="margin-bottom:8px"><h3>Schedule</h3><button class="btn small" id="add-event">+ Add</button></div>
          ${events.length ? `<div class="list">${events.map((e) => `<div class="item"><div class="title">${esc(e.title)}</div><div class="small muted">${e.all_day ? fmtDate(e.starts_at) + ' · all day' : fmtDateTime(e.starts_at)}${e.location ? ' · ' + esc(e.location) : ''}</div></div>`).join('')}</div>` : '<div class="muted small">Nothing scheduled.</div>'}
        </div>
        <div class="card">
          <div class="spread" style="margin-bottom:8px"><h3>Follow-ups</h3><button class="btn small" id="add-follow">+ Add</button></div>
          ${follows.length ? `<div class="list">${follows.map((f) => `<label class="item row" style="cursor:pointer"><input type="checkbox" data-follow="${f.id}" ${f.done_at ? 'checked' : ''}><span style="flex:1;${f.done_at ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(f.title)}</span><span class="small ${!f.done_at && new Date(f.due_at) < new Date() ? '' : 'muted'}" style="${!f.done_at && new Date(f.due_at) < new Date() ? 'color:var(--red);font-weight:600' : ''}">${fmtDate(f.due_at)}</span></label>`).join('')}</div>` : '<div class="muted small">No follow-ups set.</div>'}
        </div>
        <div class="card">
          <h3 style="margin-bottom:8px">Job notes</h3>
          <textarea id="job-notes" placeholder="Anything about this job…">${esc(job.notes || '')}</textarea>
          <div class="row" style="margin-top:8px"><button class="btn small" id="save-notes">Save notes</button></div>
        </div>
      </div>
      <div class="stack">
        <div class="card">
          <div class="spread" style="margin-bottom:8px"><h3>Client</h3><a class="small" href="#/clients/${c.id}">Open</a></div>
          <div class="title" style="font-weight:700;color:var(--ink)">${esc(clientLabel(c))}</div>
          ${contactButtons(c)}
          ${addr(job, 'site_') || addr(c) ? `<div class="small" style="margin-top:8px">${esc(addr(job, 'site_') || addr(c))}</div>` : ''}
          ${job.pro ? `<div class="small" style="margin-top:8px">Working with <a href="#/folders/${job.pro.id}">${esc(proLabel(job.pro))}</a></div>` : (c.pro_name ? `<div class="small" style="margin-top:8px">Working with ${esc(c.pro_name)} (not linked)</div>` : '')}
        </div>
        <div class="card">
          <h3 style="margin-bottom:8px">History</h3>
          ${history.map((h) => `<div class="small" style="padding:4px 0">${h.from_stage ? esc(STAGE_LABEL[h.from_stage]) + ' → ' : 'Created as '}<b>${esc(STAGE_LABEL[h.to_stage])}</b> <span class="muted">· ${fmtDateTime(h.changed_at)}</span></div>`).join('')}
        </div>
      </div>
    </div>`);
  const setStage = async (to) => { await q(sb.from('jobs').update({ stage: to }).eq('id', id)); toast(`Moved to ${STAGE_LABEL[to]}`); viewJob(id); };
  $('#stage').addEventListener('change', (e) => setStage(e.target.value));
  $('#next-stage')?.addEventListener('click', (e) => setStage(e.target.dataset.to));
  $('#contacted')?.addEventListener('click', async () => { await q(sb.from('jobs').update({ last_contact_at: new Date().toISOString() }).eq('id', id)); toast('Marked as contacted'); viewJob(id); });
  $('#save-notes').addEventListener('click', async () => { await q(sb.from('jobs').update({ notes: $('#job-notes').value || null }).eq('id', id)); toast('Notes saved'); });
  $('#release-hold')?.addEventListener('click', async () => { await q(sb.from('jobs').update({ hold_type: null, hold_reason: null }).eq('id', id)); toast('Job resumed'); viewJob(id); });
  $$('[data-hold]').forEach((b) => b.addEventListener('click', () => {
    const type = b.dataset.hold;
    modal(type === 'service' ? 'Service hold' : 'Reorder hold', `<form>${area('hold_reason', type === 'service' ? 'What needs to be serviced?' : 'What needs to be reordered?', '')}
      <button class="btn primary">Put job on hold</button></form>`, (m, close) => {
      $('form', m).addEventListener('submit', async (e) => {
        e.preventDefault();
        await q(sb.from('jobs').update({ hold_type: type, hold_reason: formData(e.target).hold_reason }).eq('id', id));
        close(); toast('Job on hold'); viewJob(id);
      });
    });
  }));
  $('#add-event').addEventListener('click', () => eventForm({ job_id: id, client_id: c.id, location: addr(job, 'site_') || addr(c), title: '' }, () => viewJob(id)));
  $('#add-follow').addEventListener('click', () => {
    const d = new Date(); d.setDate(d.getDate() + 2);
    modal('New follow-up', `<form>${field('title', 'What needs to happen?', '', 'text', 'required')}${field('due', 'Due', d.toISOString().slice(0, 10), 'date', 'required')}<button class="btn primary">Add follow-up</button></form>`, (m, close) => {
      $('form', m).addEventListener('submit', async (e) => {
        e.preventDefault(); const f = formData(e.target);
        await q(sb.from('follow_ups').insert({ job_id: id, client_id: c.id, title: f.title, due_at: new Date(f.due + 'T09:00').toISOString() }));
        close(); viewJob(id);
      });
    });
  });
  $$('[data-follow]').forEach((cb) => cb.addEventListener('change', async () => {
    await q(sb.from('follow_ups').update({ done_at: cb.checked ? new Date().toISOString() : null }).eq('id', cb.dataset.follow)); viewJob(id);
  }));
  $('#edit-job').addEventListener('click', () => jobForm(job, () => viewJob(id)));
}

async function jobForm(job, done) {
  const pros = await q(sb.from('pros').select('id,company,contact_name').order('company'));
  modal(job.id ? 'Edit job' : 'New job', `<form>
    ${field('title', 'Job name', job.title, 'text', 'required placeholder="e.g. Kitchen remodel"')}
    <div class="f"><label>Contractor / designer</label><select name="pro_id"><option value="">None</option>${opt(pros.map((p) => [p.id, proLabel(p)]), job.pro_id)}</select></div>
    <fieldset><legend>Job site (if different from client address)</legend>
      ${field('site_street', 'Street', job.site_street)}
      <div class="cols c3">${field('site_city', 'City', job.site_city)}${field('site_state', 'State', job.site_state || 'FL')}${field('site_zip', 'ZIP', job.site_zip)}</div>
    </fieldset>
    <div class="row"><button class="btn primary">Save</button>${job.id && isAdmin() ? '<button type="button" class="btn danger" id="del-job">Delete job</button>' : ''}</div></form>`, (m, close) => {
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault(); const f = formData(e.target);
      if (job.id) await q(sb.from('jobs').update(f).eq('id', job.id));
      else { const row = await q(sb.from('jobs').insert({ ...f, client_id: job.client_id, stage: 'lead' }).select('id').single()); job.id = row.id; }
      close(); toast('Saved'); done(job.id);
    });
    $('#del-job', m)?.addEventListener('click', async () => {
      if (!confirm('Delete this job and its schedule and follow-ups? This cannot be undone.')) return;
      await q(sb.from('jobs').delete().eq('id', job.id)); close(); location.hash = '#/pipeline';
    });
  });
}

/* =========================================================
   Clients
   ========================================================= */
const contactButtons = (c) => {
  const p = digits(c.phone);
  const a = addr(c);
  return `<div class="quick">${p ? `<a class="btn small" href="tel:${p}">Call</a><a class="btn small" href="sms:${p}">Text</a>` : ''}${c.email ? `<a class="btn small" href="mailto:${esc(c.email)}">Email</a>` : ''}${a ? `<a class="btn small" target="_blank" rel="noopener" href="https://maps.apple.com/?daddr=${encodeURIComponent(a)}">Directions</a>` : ''}</div>`;
};
async function viewClients(params) {
  const term = params.get('q') || '';
  let query = sb.from('clients').select('id,first_name,last_name,second_first_name,second_last_name,city,phone,email,created_at,pro:pros(company,contact_name),jobs(stage)').order('created_at', { ascending: false }).limit(300);
  if (term) {
    const t = term.replace(/[%,()]/g, ' ');
    query = query.or(`first_name.ilike.%${t}%,last_name.ilike.%${t}%,second_first_name.ilike.%${t}%,second_last_name.ilike.%${t}%,email.ilike.%${t}%,phone.ilike.%${t}%,city.ilike.%${t}%,street.ilike.%${t}%`);
  }
  const rows = await q(query);
  render('clients', `<div class="topbar"><h1>Clients</h1><div class="actions"><a class="btn primary" href="#/clients/new">+ New client</a></div></div>
    <input class="search" id="search" type="search" placeholder="Search name, phone, email, city, street" value="${esc(term)}">
    <div class="list">${rows.length ? rows.map((c) => `<a href="#/clients/${c.id}"><div class="spread"><span class="title">${esc(clientLabel(c))}</span>${c.jobs?.[0] ? `<span class="pill">${esc(STAGE_LABEL[c.jobs[0].stage])}</span>` : ''}</div>
      <div class="small muted">${[c.city, c.phone, c.pro ? 'via ' + proLabel(c.pro) : ''].filter(Boolean).map(esc).join(' · ')}</div></a>`).join('') : '<div class="empty">No clients found.</div>'}</div>`);
  let t;
  $('#search').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { location.hash = '#/clients' + (e.target.value ? '?q=' + encodeURIComponent(e.target.value) : ''); }, 350); });
  if (term) { const s = $('#search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}

async function viewClient(id) {
  const [c, jobs] = await Promise.all([
    q(sb.from('clients').select('*, pro:pros(*)').eq('id', id).single()),
    q(sb.from('jobs').select('id,title,stage,hold_type,stage_changed_at').eq('client_id', id).order('created_at', { ascending: false })),
  ]);
  const intake = [['Role', c.role], ['Working with', c.working_with], ['Their contractor / designer', c.pro_name], ['Project', c.project_type], ['Project type', c.project_stage],
    ['Install target', c.timeline], ['Planning stage', c.plans], ['Budget', c.budget], ['Priority', c.priority], ['Design retainer', c.retainer], ['Found us via', c.source], ['Prefers', c.contact_pref]]
    .filter(([, v]) => v);
  const att = c.intake?.attachment ? (typeof c.intake.attachment === 'string' ? c.intake.attachment : c.intake.attachment.url) : '';
  render('clients', `
    <div class="topbar"><div><a href="#/clients" class="small">← Clients</a><h1 style="margin-top:4px">${esc(clientLabel(c))}</h1>
      <div class="small muted">Client since ${fmtDate(c.created_at)}</div></div>
      <div class="actions"><a class="btn" href="#/clients/${id}/edit">Edit</a><button class="btn primary" id="new-job">+ New job</button></div></div>
    <div class="grid side-split">
      <div class="stack">
        <div class="card"><h3 style="margin-bottom:8px">Jobs</h3>
          ${jobs.length ? `<div class="list">${jobs.map((j) => `<a href="#/jobs/${j.id}"><div class="spread"><span class="title">${esc(j.title)}</span>${stagePill(j)}</div></a>`).join('')}</div>` : '<div class="muted small">No jobs yet.</div>'}</div>
        ${intake.length || c.details ? `<div class="card"><h3 style="margin-bottom:8px">Intake answers</h3><dl class="kv">${intake.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
          ${c.details ? `<div class="lbl" style="margin-top:12px">Project details</div><div style="white-space:pre-wrap">${esc(c.details)}</div>` : ''}
          ${att ? `<p><a href="${esc(att)}" target="_blank" rel="noopener">Open attached file</a> <span class="small muted">(website links expire; save it if you need it)</span></p>` : ''}</div>` : ''}
        ${c.notes ? `<div class="card"><h3 style="margin-bottom:8px">Notes</h3><div style="white-space:pre-wrap">${esc(c.notes)}</div></div>` : ''}
      </div>
      <div class="stack">
        <div class="card"><h3 style="margin-bottom:8px">Contact</h3>
          <dl class="kv">
            <dt>Primary</dt><dd>${esc(fullName(c))}</dd>
            ${c.phone ? `<dt>Phone</dt><dd><a href="tel:${digits(c.phone)}">${esc(c.phone)}</a></dd>` : ''}
            ${c.email ? `<dt>Email</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd>` : ''}
            ${secondName(c) ? `<dt>Second homeowner</dt><dd>${esc(secondName(c))}</dd>` : ''}
            ${c.second_phone ? `<dt>Phone</dt><dd><a href="tel:${digits(c.second_phone)}">${esc(c.second_phone)}</a></dd>` : ''}
            ${c.second_email ? `<dt>Email</dt><dd><a href="mailto:${esc(c.second_email)}">${esc(c.second_email)}</a></dd>` : ''}
            ${addr(c) ? `<dt>Address</dt><dd>${esc(addr(c))}</dd>` : ''}
            ${c.pro ? `<dt>Contractor / designer</dt><dd><a href="#/folders/${c.pro.id}">${esc(proLabel(c.pro))}</a></dd>` : ''}
          </dl>${contactButtons(c)}</div>
      </div>
    </div>`);
  $('#new-job').addEventListener('click', () => jobForm({ client_id: id, title: c.project_type || '', pro_id: c.pro_id }, (jid) => { location.hash = '#/jobs/' + jid; }));
}

async function viewClientForm(id) {
  const [c, pros] = await Promise.all([
    id ? q(sb.from('clients').select('*').eq('id', id).single()) : Promise.resolve({ state: 'FL' }),
    q(sb.from('pros').select('id,company,contact_name,kind').order('company')),
  ]);
  const presetPro = new URLSearchParams(location.hash.split('?')[1] || '').get('pro');
  render('clients', `<div class="topbar"><div><a href="${id ? '#/clients/' + id : '#/clients'}" class="small">← Back</a><h1 style="margin-top:4px">${id ? 'Edit client' : 'New client'}</h1></div></div>
    <form id="cf" style="max-width:760px">
      <fieldset><legend>Primary contact</legend>
        <div class="cols c2">${field('first_name', 'First name', c.first_name, 'text', 'required')}${field('last_name', 'Last name', c.last_name)}</div>
        <div class="cols c2">${field('phone', 'Phone', c.phone, 'tel')}${field('email', 'Email', c.email, 'email')}</div>
      </fieldset>
      <fieldset><legend>Second homeowner (optional)</legend>
        <div class="cols c2">${field('second_first_name', 'First name', c.second_first_name)}${field('second_last_name', 'Last name', c.second_last_name)}</div>
        <div class="cols c2">${field('second_phone', 'Phone', c.second_phone, 'tel')}${field('second_email', 'Email', c.second_email, 'email')}</div>
      </fieldset>
      <fieldset><legend>Address</legend>
        <div class="cols c2">${field('street', 'Street', c.street)}${field('unit', 'Unit / apt', c.unit)}</div>
        <div class="cols c3">${field('city', 'City', c.city)}${field('state', 'State', c.state)}${field('zip', 'ZIP', c.zip)}</div>
      </fieldset>
      <fieldset><legend>Contractor or designer</legend>
        <div class="f"><label>Linked folder</label><select name="pro_id"><option value="">None</option>${opt(pros.map((p) => [p.id, proLabel(p) + ' (' + p.kind + ')']), c.pro_id || presetPro)}</select></div>
        <p class="small muted">Not listed? <a href="#/folders/new">Add a contractor or designer</a> first.</p>
      </fieldset>
      <fieldset><legend>Project</legend>
        <div class="cols c2">${field('project_type', 'Project', c.project_type, 'text', 'placeholder="Kitchen, closet, built-in…"')}${field('budget', 'Budget', c.budget)}</div>
        <div class="cols c2">${field('timeline', 'Install target', c.timeline)}${field('source', 'How they found us', c.source)}</div>
        <div class="cols c2">${field('contact_pref', 'Prefers to be contacted by', c.contact_pref)}${field('plans', 'Planning stage', c.plans)}</div>
        ${area('details', 'Project details', c.details)}
      </fieldset>
      ${area('notes', 'Notes (gate codes, pets, parking…)', c.notes)}
      <div class="row"><button class="btn primary">${id ? 'Save changes' : 'Save client'}</button>
        ${!id ? '<label class="row small"><input type="checkbox" name="make_job" checked> Also start a Lead in the pipeline</label>' : ''}
        ${id && isAdmin() ? '<button type="button" class="btn danger" id="del-client">Delete client</button>' : ''}</div>
    </form>`);
  $('#cf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = formData(e.target);
    const makeJob = !!f.make_job; delete f.make_job;
    if (id) { await q(sb.from('clients').update(f).eq('id', id)); toast('Saved'); location.hash = '#/clients/' + id; return; }
    const row = await q(sb.from('clients').insert(f).select('id').single());
    if (makeJob) {
      const j = await q(sb.from('jobs').insert({ client_id: row.id, pro_id: f.pro_id, title: `${f.project_type || 'New project'} — ${[f.first_name, f.last_name].filter(Boolean).join(' ')}`, stage: 'lead', site_street: f.street, site_city: f.city, site_state: f.state, site_zip: f.zip }).select('id').single());
      toast('Client and lead created'); location.hash = '#/jobs/' + j.id; return;
    }
    toast('Client saved'); location.hash = '#/clients/' + row.id;
  });
  $('#del-client')?.addEventListener('click', async () => {
    if (!confirm('Delete this client and all of their jobs? This cannot be undone.')) return;
    await q(sb.from('clients').delete().eq('id', id)); location.hash = '#/clients';
  });
}

/* =========================================================
   Contractors & designers (folders)
   ========================================================= */
async function viewFolders() {
  const pros = await q(sb.from('pros').select('id,kind,company,contact_name,phone,clients(id)').order('company'));
  const group = (k, l) => { const ps = pros.filter((p) => p.kind === k); return ps.length ? `<h3 class="group-label">${l}</h3><div class="list">${ps.map((p) => `<a href="#/folders/${p.id}"><div class="spread"><span class="title">${esc(proLabel(p))}</span><span class="pill">${p.clients.length} client${p.clients.length === 1 ? '' : 's'}</span></div>${p.company && p.contact_name ? `<div class="small muted">${esc(p.contact_name)}</div>` : ''}</a>`).join('')}</div>` : ''; };
  render('folders', `<div class="topbar"><h1>Contractors & designers</h1><div class="actions"><a class="btn primary" href="#/folders/new">+ Add</a></div></div>
    ${pros.length ? group('contractor', 'Contractors') + group('designer', 'Designers') + group('other', 'Other') : '<div class="card empty">No folders yet. Add the contractors and designers you work with, and their clients will be grouped under them.</div>'}`);
}
async function viewFolder(id) {
  const [p, clients] = await Promise.all([
    q(sb.from('pros').select('*').eq('id', id).single()),
    q(sb.from('clients').select('id,first_name,last_name,second_first_name,second_last_name,city,jobs(id,title,stage,hold_type)').eq('pro_id', id).order('created_at', { ascending: false })),
  ]);
  render('folders', `<div class="topbar"><div><a href="#/folders" class="small">← Contractors & designers</a><h1 style="margin-top:4px">${esc(proLabel(p))}</h1><div class="small muted">${esc(PRO_KINDS.find((k) => k[0] === p.kind)?.[1])}${p.company && p.contact_name ? ' · ' + esc(p.contact_name) : ''}</div></div>
    <div class="actions"><button class="btn" id="edit-pro">Edit</button><a class="btn primary" href="#/clients/new?pro=${id}">+ Client</a></div></div>
    <div class="grid side-split">
      <div><h3 style="margin-bottom:8px">Clients (${clients.length})</h3>
        <div class="list">${clients.length ? clients.map((c) => `<a href="#/clients/${c.id}"><div class="title">${esc(clientLabel(c))}</div><div class="row small" style="margin-top:4px">${c.jobs.map((j) => stagePill(j)).join(' ') || '<span class="muted">No jobs</span>'}${c.city ? ` <span class="muted">${esc(c.city)}</span>` : ''}</div></a>`).join('') : '<div class="empty">No clients in this folder yet.</div>'}</div></div>
      <div class="card"><h3 style="margin-bottom:8px">Contact</h3><dl class="kv">
        ${p.phone ? `<dt>Phone</dt><dd><a href="tel:${digits(p.phone)}">${esc(p.phone)}</a></dd>` : ''}
        ${p.email ? `<dt>Email</dt><dd><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></dd>` : ''}
        ${addr(p) ? `<dt>Address</dt><dd>${esc(addr(p))}</dd>` : ''}
        ${p.notes ? `<dt>Notes</dt><dd style="white-space:pre-wrap">${esc(p.notes)}</dd>` : ''}</dl>${contactButtons(p)}</div>
    </div>`);
  $('#edit-pro').addEventListener('click', () => proForm(p));
}
function proForm(p = { kind: 'contractor', state: 'FL' }) {
  modal(p.id ? 'Edit contractor / designer' : 'Add contractor / designer', `<form>
    <div class="f"><label>Type</label><select name="kind">${opt(PRO_KINDS, p.kind)}</select></div>
    <div class="cols c2">${field('company', 'Company', p.company)}${field('contact_name', 'Contact name', p.contact_name)}</div>
    <div class="cols c2">${field('phone', 'Phone', p.phone, 'tel')}${field('email', 'Email', p.email, 'email')}</div>
    ${field('street', 'Street', p.street)}<div class="cols c3">${field('city', 'City', p.city)}${field('state', 'State', p.state)}${field('zip', 'ZIP', p.zip)}</div>
    ${area('notes', 'Notes', p.notes)}
    <div class="row"><button class="btn primary">Save</button>${p.id && isAdmin() ? '<button type="button" class="btn danger" id="del-pro">Delete</button>' : ''}</div></form>`, (m, close) => {
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault(); const f = formData(e.target);
      if (!f.company && !f.contact_name) return toast('Add a company or contact name');
      if (p.id) { await q(sb.from('pros').update(f).eq('id', p.id)); close(); viewFolder(p.id); }
      else { const r = await q(sb.from('pros').insert(f).select('id').single()); close(); location.hash = '#/folders/' + r.id; }
    });
    $('#del-pro', m)?.addEventListener('click', async () => {
      if (!confirm('Delete this folder? Its clients are kept, just unlinked.')) return;
      await q(sb.from('pros').delete().eq('id', p.id)); close(); location.hash = '#/folders';
    });
  });
}

/* =========================================================
   Calendar
   ========================================================= */
async function viewCalendar(params) {
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const past = params.get('past') === '1';
  if (past) from.setDate(from.getDate() - 60);
  const to = new Date(from); to.setDate(to.getDate() + (past ? 60 : 90));
  const events = await q(sb.from('events').select('*, job:jobs(id,title)').gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at', { ascending: !past }));
  const byDay = {};
  for (const e of events) { const k = new Date(e.starts_at).toDateString(); (byDay[k] ||= []).push(e); }
  const todayKey = new Date().toDateString();
  render('calendar', `<div class="topbar"><h1>Calendar</h1><div class="actions"><a class="btn" href="#/calendar${past ? '' : '?past=1'}">${past ? 'Upcoming' : 'Past'}</a><button class="btn primary" id="add-event">+ Add</button></div></div>
    <p class="small muted">Google Calendar sync is coming next. For now, events you add here live in the app.</p>
    ${Object.keys(byDay).length ? Object.entries(byDay).map(([day, es]) => `<div class="cal-day ${day === todayKey ? 'today' : ''}"><h3>${day === todayKey ? 'Today · ' : ''}${new Date(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
      <div class="list">${es.map((e) => `<a href="#" data-event="${e.id}"><div class="spread"><span class="title">${esc(e.title)}</span><span class="small muted">${e.all_day ? 'All day' : fmtTime(e.starts_at)}</span></div>
      <div class="small muted">${[e.kind, e.job?.title, e.location].filter(Boolean).map(esc).join(' · ')}</div></a>`).join('')}</div></div>`).join('') : `<div class="card empty">Nothing ${past ? 'in the last 60 days' : 'scheduled in the next 90 days'}.</div>`}`);
  $('#add-event').addEventListener('click', () => eventForm({}, () => viewCalendar(params)));
  $$('[data-event]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); eventForm(events.find((x) => x.id === a.dataset.event), () => viewCalendar(params)); }));
}
async function eventForm(ev, done) {
  const jobs = await q(sb.from('jobs').select('id,title,client_id').in('stage', ACTIVE_STAGES).order('title'));
  const start = ev.starts_at ? toLocalInput(ev.starts_at) : toLocalInput(new Date(Math.ceil(Date.now() / 3600000) * 3600000 + 86400000));
  modal(ev.id ? 'Edit event' : 'New event', `<form>
    ${field('title', 'Title', ev.title, 'text', 'required placeholder="e.g. Measure — Smith kitchen"')}
    <div class="cols c2"><div class="f"><label>Type</label><select name="kind">${opt(EVENT_KINDS.map((k) => [k, k]), ev.kind || 'Appointment')}</select></div>
      <div class="f"><label>Job</label><select name="job_id"><option value="">None</option>${opt(jobs.map((j) => [j.id, j.title]), ev.job_id)}</select></div></div>
    <div class="cols c2">${field('starts_at', 'Starts', start, 'datetime-local', 'required')}${field('ends_at', 'Ends (optional)', ev.ends_at ? toLocalInput(ev.ends_at) : '', 'datetime-local')}</div>
    <label class="row small" style="margin-bottom:12px"><input type="checkbox" name="all_day" ${ev.all_day ? 'checked' : ''}> All day</label>
    ${field('location', 'Location', ev.location)}${area('notes', 'Notes', ev.notes)}
    <div class="row"><button class="btn primary">Save</button>${ev.id ? '<button type="button" class="btn danger" id="del-ev">Delete</button>' : ''}</div></form>`, (m, close) => {
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault(); const f = formData(e.target);
      const row = { title: f.title, kind: f.kind, job_id: f.job_id, location: f.location, notes: f.notes, all_day: !!f.all_day,
        starts_at: new Date(f.starts_at).toISOString(), ends_at: f.ends_at ? new Date(f.ends_at).toISOString() : null,
        client_id: f.job_id ? jobs.find((j) => j.id === f.job_id)?.client_id : (ev.client_id || null) };
      if (ev.id) await q(sb.from('events').update(row).eq('id', ev.id)); else await q(sb.from('events').insert(row));
      close(); toast('Saved'); done();
    });
    $('#del-ev', m)?.addEventListener('click', async () => { if (!confirm('Delete this event?')) return; await q(sb.from('events').delete().eq('id', ev.id)); close(); done(); });
  });
}

/* =========================================================
   Admin: users, permissions, activity log
   ========================================================= */
async function viewAdmin(params) {
  if (!isAdmin()) { location.hash = '#/'; return; }
  const who = params.get('who') || '';
  let logQ = sb.from('activity_log').select('*').order('created_at', { ascending: false }).limit(150);
  if (who) logQ = logQ.eq('actor_id', who);
  const [users, log] = await Promise.all([q(sb.from('profiles').select('*').order('created_at')), q(logQ)]);
  const TABLE = { clients: 'client', jobs: 'job', pros: 'contractor/designer', events: 'event', follow_ups: 'follow-up', profiles: 'user', settings: 'setting' };
  const nameOf = (r) => r?.title || [r?.first_name, r?.last_name].filter(Boolean).join(' ') || r?.company || r?.contact_name || r?.full_name || r?.email || '';
  const SKIP = ['updated_at', 'created_at', 'stage_changed_at', 'id', 'intake', 'created_by', 'last_seen_at'];
  const show = (k, v) => v == null ? '—' : k === 'stage' ? STAGE_LABEL[v] || v : typeof v === 'object' ? JSON.stringify(v) : String(v);
  const describe = (l) => {
    if (l.action === 'sign_in') return `Signed in <span class="muted">${esc(deviceName(l.device))}</span>`;
    const thing = TABLE[l.table_name] || l.table_name;
    const n = esc(nameOf(l.after || l.before));
    if (l.action === 'insert') return `Added ${thing} <b>${n}</b>`;
    if (l.action === 'delete') return `Deleted ${thing} <b>${n}</b>`;
    const changes = Object.keys(l.after || {}).filter((k) => !SKIP.includes(k) && JSON.stringify(l.after[k]) !== JSON.stringify(l.before?.[k]));
    return `Changed ${thing} <b>${n}</b><div class="change">${changes.map((k) => `${esc(k.replace(/_/g, ' '))}: ${esc(show(k, l.before?.[k]))} → <b>${esc(show(k, l.after[k]))}</b>`).join('<br>')}</div>`;
  };
  render('admin', `<div class="topbar"><h1>Admin</h1></div>
    <section><div class="spread" style="margin-bottom:8px"><h3>People & access</h3><button class="btn small" id="invite">+ Invite someone</button></div>
      <div class="list">${users.map((u) => `<div class="item"><div class="spread"><div><div class="title">${esc(u.full_name || u.email)} ${u.id === state.profile.id ? '<span class="pill">You</span>' : ''} ${u.active ? '' : '<span class="pill hold">No access</span>'}</div>
        <div class="small muted">${esc(u.email)} · last seen ${u.last_seen_at ? ago(u.last_seen_at) : 'never'}</div></div>
        <div class="row">
          <select data-role="${u.id}" ${u.id === state.profile.id ? 'disabled' : ''} style="width:auto">${opt(ROLES, u.role)}</select>
          ${u.id === state.profile.id ? '' : `<button class="btn small" data-active="${u.id}" data-on="${u.active}">${u.active ? 'Remove access' : 'Give access'}</button>`}
          <button class="btn small" data-reset="${esc(u.email)}">Send password reset</button>
          <a class="btn small" href="#/admin?who=${u.id}">Activity</a>
        </div></div></div>`).join('')}</div>
      <p class="small muted">Roles: Owner and Admin see everything, including this page. Project manager and Staff can work on clients and jobs. Finer per-person permissions (like hiding owner pay) arrive with the money features.</p>
    </section>
    <section style="margin-top:22px"><div class="spread" style="margin-bottom:8px"><h3>Activity log ${who ? '· ' + esc(users.find((u) => u.id === who)?.full_name || '') : ''}</h3>${who ? '<a class="small" href="#/admin">Show everyone</a>' : ''}</div>
      <div class="list">${log.length ? log.map((l) => `<div class="item"><div class="spread"><span class="small"><b>${esc(l.actor_email || 'System / website')}</b></span><span class="small muted">${fmtDateTime(l.created_at)}</span></div><div class="small">${describe(l)}</div></div>`).join('') : '<div class="empty">No activity yet.</div>'}</div>
    </section>`);
  $$('[data-role]').forEach((s) => s.addEventListener('change', async () => { await q(sb.from('profiles').update({ role: s.value }).eq('id', s.dataset.role)); toast('Role updated'); }));
  $$('[data-active]').forEach((b) => b.addEventListener('click', async () => {
    const on = b.dataset.on === 'true';
    if (on && !confirm('Remove this person\'s access? They are signed out of the app right away. Their past work stays.')) return;
    await q(sb.from('profiles').update({ active: !on }).eq('id', b.dataset.active)); toast(on ? 'Access removed' : 'Access given'); viewAdmin(params);
  }));
  $$('[data-reset]').forEach((b) => b.addEventListener('click', async () => {
    const { error } = await sb.auth.resetPasswordForEmail(b.dataset.reset, { redirectTo: location.origin });
    toast(error ? error.message : 'Reset link sent to ' + b.dataset.reset);
  }));
  $('#invite').addEventListener('click', () => modal('Invite someone', `<p>Send them this link and ask them to tap <b>Create an account</b>:</p>
    <p><input type="text" readonly value="${esc(location.origin)}" onclick="this.select()"></p>
    <p class="small muted">Their account shows up on this page with <b>No access</b>. Pick their role, then tap <b>Give access</b>. You also get an alert when they sign up.</p>`));
}
const deviceName = (ua = '') => /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows computer' : /Mac/.test(ua) ? 'Mac' : 'device';

/* =========================================================
   Push notifications (home screen app)
   ========================================================= */
async function enableNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return modal('Notifications', `<p>On iPhone or iPad, first add the app to your Home Screen: tap <b>Share</b> → <b>Add to Home Screen</b>, then open it from the new icon and tap this button again.</p>`);
  }
  if (!CONFIG.vapidPublicKey) return toast('Notifications are almost ready — finishing setup on our side.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return toast('Notifications were not allowed. You can change this in Settings.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(CONFIG.vapidPublicKey) });
  const j = sub.toJSON();
  await q(sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, keys: j.keys, device: deviceName(navigator.userAgent) }, { onConflict: 'endpoint' }));
  toast('Notifications are on for this device');
}
function urlB64(s) { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map((c) => c.charCodeAt(0))); }

/* =========================================================
   Router
   ========================================================= */
async function route() {
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  try {
    if (path === '/signout') { sessionStorage.removeItem('ecc-seen'); await sb.auth.signOut(); location.hash = '#/'; return start(); }
    if (!parts.length) return await viewHome();
    const [a, b, c] = parts;
    if (a === 'pipeline') return await viewPipeline(params);
    if (a === 'jobs' && b) return await viewJob(b);
    if (a === 'clients' && b === 'new') return await viewClientForm(null);
    if (a === 'clients' && b && c === 'edit') return await viewClientForm(b);
    if (a === 'clients' && b) return await viewClient(b);
    if (a === 'clients') return await viewClients(params);
    if (a === 'folders' && b === 'new') { await viewFolders(); return proForm(); }
    if (a === 'folders' && b) return await viewFolder(b);
    if (a === 'folders') return await viewFolders();
    if (a === 'calendar') return await viewCalendar(params);
    if (a === 'alerts') return await viewAlerts();
    if (a === 'admin') return await viewAdmin(params);
    return await viewHome();
  } catch (e) {
    console.error(e);
    render('home', `<div class="card"><h2>Something went wrong</h2><p class="muted">${esc(e.message || e)}</p><a class="btn" href="#/">Back to home</a></div>`);
  }
}

let started = false;
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  state.session = session;
  if (!session) return authScreen('signin');
  const { data: profile } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  state.profile = profile;
  if (!profile || !profile.active) {
    $('#app').innerHTML = `<div class="auth"><div class="box"><div class="head">${state.wordmark}</div><div style="padding:22px"><h2>Waiting for access</h2>
      <p>Your account is set up. The owner needs to give you access before you can use the hub.</p><a class="btn" href="#/signout">Sign out</a></div></div></div>`;
    $('a[href="#/signout"]').addEventListener('click', async (e) => { e.preventDefault(); await sb.auth.signOut(); start(); });
    return;
  }
  if (!started) { started = true; window.addEventListener('hashchange', route); listenForAlerts(); }
  // Log each time the app is opened (once per browser session), so the activity log shows when people access it
  if (!sessionStorage.getItem('ecc-seen')) { sessionStorage.setItem('ecc-seen', '1'); sb.rpc('record_sign_in', { p_device: navigator.userAgent }).then(() => {}); }
  await refreshUnread();
  route();
}

sb.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') authScreen('reset');
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && state.profile) refreshUnread(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

await loadWordmark();
start();
