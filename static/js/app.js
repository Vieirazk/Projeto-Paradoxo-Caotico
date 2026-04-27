// ═══════════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════════
let me = null, myRole = null, myId = null;
let myTheme = 'blood';
let myAchievements = [];
let curChar = null, curDice = 20;
let abIdx = null, abIsNew = false;
let loreEditing = false;
let pendingNoteImage = null;
let lastNotifTimestamp = 0;
let notifQueue = [];
let notifSeenIds = new Set();
let galleryFilter = '';
const MONTHS = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];

const THEMES = [
  { id:'blood',      name:'Sangue',     color:'#c41e3a' },
  { id:'abyssal',    name:'Abismal',    color:'#2060d0' },
  { id:'gold',       name:'Dourado',    color:'#e0b850' },
  { id:'paranormal', name:'Paranormal', color:'#b020e0' },
  { id:'cinder',     name:'Cinzas',     color:'#a0a0a0' },
  { id:'verdant',    name:'Verdejante', color:'#00c878' },
  { id:'frost',      name:'Gélido',     color:'#88d8e8' },
  { id:'inferno',    name:'Inferno',    color:'#ff5a1e' },
];

const isMaster = () => myRole === 'master';

// Apply theme via body class
function applyTheme(t) {
  myTheme = t || 'blood';
  document.body.className = document.body.className.replace(/\btheme-\S+/g, '').trim();
  document.body.classList.add('theme-' + myTheme);
}

// ═══════════════════════════════════════════════════════════════════════════
// AUDIO — sintetizado via WebAudio (sem assets)
// ═══════════════════════════════════════════════════════════════════════════
let _audioCtx = null;
function getAudio(){ if(!_audioCtx){ try{ _audioCtx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ _audioCtx = null; } } return _audioCtx; }
function playGlitchSound() {
  const ctx = getAudio(); if (!ctx) return;
  const now = ctx.currentTime;
  // Pulso curto + ruído sintetizado
  const noiseLen = 0.35 * ctx.sampleRate;
  const buf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i=0;i<noiseLen;i++){ data[i] = (Math.random()*2-1) * (1 - i/noiseLen) * 0.6; }
  const noise = ctx.createBufferSource(); noise.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = 7;
  const ng = ctx.createGain(); ng.gain.value = 0.18;
  noise.connect(filter); filter.connect(ng); ng.connect(ctx.destination);
  noise.start(now); noise.stop(now + 0.35);
  // beep glitch
  const o = ctx.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(420,now); o.frequency.linearRampToValueAtTime(120,now+0.3);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001,now); g.gain.exponentialRampToValueAtTime(0.16,now+0.02); g.gain.exponentialRampToValueAtTime(0.0001,now+0.32);
  o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now+0.34);
  // sub click
  const o2 = ctx.createOscillator(); o2.type='square'; o2.frequency.value=80;
  const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.18,now); g2.gain.exponentialRampToValueAtTime(0.0001,now+0.06);
  o2.connect(g2); g2.connect(ctx.destination); o2.start(now); o2.stop(now+0.06);
}
function playCritSound() {
  const ctx = getAudio(); if (!ctx) return;
  const now = ctx.currentTime;
  for (let i=0;i<3;i++){
    const o = ctx.createOscillator(); o.type='triangle'; o.frequency.value = 660 + i*220;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001,now+i*.06); g.gain.exponentialRampToValueAtTime(.13,now+i*.06+.02); g.gain.exponentialRampToValueAtTime(0.0001,now+i*.06+.5);
    o.connect(g); g.connect(ctx.destination); o.start(now+i*.06); o.stop(now+i*.06+.55);
  }
}
function playFumbleSound() {
  const ctx = getAudio(); if (!ctx) return;
  const now = ctx.currentTime;
  const o = ctx.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(280,now); o.frequency.exponentialRampToValueAtTime(60,now+.7);
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001,now); g.gain.exponentialRampToValueAtTime(.18,now+.05); g.gain.exponentialRampToValueAtTime(.0001,now+.75);
  o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now+.8);
}
function playBellSound() {
  const ctx = getAudio(); if (!ctx) return;
  const now = ctx.currentTime;
  const o = ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(1320,now); o.frequency.exponentialRampToValueAtTime(880,now+.4);
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001,now); g.gain.exponentialRampToValueAtTime(.06,now+.02); g.gain.exponentialRampToValueAtTime(.0001,now+.5);
  o.connect(g); g.connect(ctx.destination); o.start(now); o.stop(now+.55);
}
function playAchievementSound(){
  const ctx = getAudio(); if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f,i)=>{
    const o = ctx.createOscillator(); o.type='triangle'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001,now+i*.08); g.gain.exponentialRampToValueAtTime(.1,now+i*.08+.02); g.gain.exponentialRampToValueAtTime(.0001,now+i*.08+.4);
    o.connect(g); g.connect(ctx.destination); o.start(now+i*.08); o.stop(now+i*.08+.45);
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════════════════
async function checkAuth() {
  const r = await fetch('/api/auth/me');
  const d = await r.json();
  if (d.logged_in) {
    me = d.name; myRole = d.role; myId = d.id;
    myTheme = d.theme || 'blood';
    myAchievements = d.achievements || [];
    applyTheme(myTheme);
    onLoggedIn();
  }
}

async function loadQuickAccounts() {
  const r = await fetch('/api/auth/users');
  const users = await r.json();
  const c = document.getElementById('quick-accounts');
  const od = document.getElementById('or-divider');
  if (!users.length) { c.style.display='none'; od.style.display='none'; return; }
  c.style.display='flex'; od.style.display='block';
  // Show each user TWICE: as player AND as master option (so can switch role)
  c.innerHTML = users.map(u =>
    `<button class="qa-btn" onclick="quickLogin('${u.name.replace(/'/g,"\\'")}','player')">${u.name}</button>` +
    (u.role === 'master' ? `<button class="qa-btn qa-master" onclick="quickLogin('${u.name.replace(/'/g,"\\'")}','master')">♔ ${u.name}</button>` : '')
  ).join('');
}

async function quickLogin(name, role) {
  const body = { name, role };
  if (role === 'master') {
    const pass = prompt('Senha do Mestre:');
    if (!pass) return;
    body.password = pass;
  }
  const r = await fetch('/api/auth/login', {
    method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
  });
  const d = await r.json();
  if (d.ok) { me=d.name; myRole=d.role; myTheme=d.theme||'blood'; applyTheme(myTheme); closeAuth(); onLoggedIn(); }
  else showToast(d.error || 'Erro', 'err');
}

function showMasterPass() { document.getElementById('master-pass-row').style.display='block'; }

async function loginAs(role) {
  const name = document.getElementById('inp-name').value.trim();
  if (!name) { showToast('Informe seu nome!', 'err'); return; }
  const r = await fetch('/api/auth/login', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ name, role })
  });
  const d = await r.json();
  if (d.ok) { me=d.name; myRole=d.role; myTheme=d.theme||'blood'; applyTheme(myTheme); closeAuth(); onLoggedIn(); }
  else showToast(d.error, 'err');
}

async function loginAsMaster() {
  const name = document.getElementById('inp-name').value.trim() || 'Mestre';
  const pass = document.getElementById('inp-pass').value;
  const r = await fetch('/api/auth/login', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ name, role:'master', password:pass })
  });
  const d = await r.json();
  if (d.ok) { me=d.name; myRole=d.role; myTheme=d.theme||'blood'; applyTheme(myTheme); closeAuth(); onLoggedIn(); }
  else { showToast('Senha incorreta', 'err'); document.getElementById('inp-pass').value=''; }
}

async function doLogout() {
  await fetch('/api/auth/logout', { method:'POST' });
  me=null; myRole=null; myId=null; myTheme='blood';
  applyTheme('blood');
  stopNotificationPolling();
  // Reset UI completely
  document.getElementById('nav-tabs').style.display='none';
  document.getElementById('nav-user').style.display='none';
  document.getElementById('master-badge').style.display='none';
  document.getElementById('nav-crown').style.display='none';
  // Hide master-only tabs
  document.querySelectorAll('.master-only-tab').forEach(el => el.style.display='none');
  showPage('home');
}

function onLoggedIn() {
  document.getElementById('nav-tabs').style.display='flex';
  document.getElementById('nav-user').style.display='flex';
  document.getElementById('nav-uname').textContent = me;
  // Reset everything first
  document.getElementById('master-badge').style.display='none';
  document.getElementById('nav-crown').style.display='none';
  document.querySelectorAll('.master-only-tab').forEach(el => el.style.display='none');

  // Show master-only stuff if applicable
  if (isMaster()) {
    document.getElementById('master-badge').style.display='block';
    document.getElementById('nav-crown').style.display='inline';
    document.querySelectorAll('.master-only-tab').forEach(el => el.style.display='');
  }
  renderThemePicker();
  // Initialize notif baseline so we don't get a flood of historic notifications
  lastNotifTimestamp = Date.now() / 1000;
  showPage('sessions');
  loadAllData();
  startNotificationPolling();
}

function loadAllData() {
  loadSessions(); loadChars(); loadLore(); loadDiceLog();
  if (me) loadNotes();
  if (isMaster()) loadLogs();
}

function openAuth() { loadQuickAccounts(); document.getElementById('auth-overlay').classList.add('open'); }
function closeAuth() { document.getElementById('auth-overlay').classList.remove('open'); }

// ═══════════════════════════════════════════════════════════════════════════
// PAGE NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById('page-'+name);
  if (target) target.classList.add('active');
  document.querySelectorAll('.ntab[data-page]').forEach(b => {
    b.classList.toggle('active', b.dataset.page === name);
  });
  if (name === 'dice' && !diceRenderer) setTimeout(initDiceScene, 100);
  // Close 'Outros' dropdown
  document.querySelector('.ntab-drop')?.classList.remove('open');

  // Refresh data on tab open
  if (name === 'sessions') loadSessions();
  if (name === 'chars') loadChars();
  if (name === 'lore') loadLore();
  if (name === 'dice') loadDiceLog();
  if (name === 'notes') loadNotes();
  if (name === 'capas') loadCapas();
  if (name === 'logs') loadLogs();
  if (name === 'gallery') loadGallery();
  if (name === 'achievements') loadAchievements();
  if (name === 'stats') loadStats();
}

function goHome() {
  if (!me) showPage('home');
  else showPage('sessions');
}

function toggleDrop() {
  document.querySelector('.ntab-drop').classList.toggle('open');
}

// ═══════════════════════════════════════════════════════════════════════════
// SESSIONS
// ═══════════════════════════════════════════════════════════════════════════
async function loadSessions() {
  const r = await fetch('/api/sessions');
  const sessions = await r.json();
  const el = document.getElementById('sess-list');
  document.getElementById('sess-master-ctrl').style.display = isMaster() ? 'block' : 'none';
  if (!sessions.length) {
    el.innerHTML = '<p style="color:var(--dim);font-style:italic;text-align:center;padding:2rem;">Nenhuma sessão marcada.</p>';
    return;
  }
  el.innerHTML = sessions.map((s,i) => {
    const d = new Date(s.date+'T12:00:00');
    const del = isMaster() ? `<button onclick="event.stopPropagation();delSession('${s.id}')" style="background:none;border:none;color:var(--blood2);cursor:pointer;font-size:.8rem;">✕</button>` : '';
    return `<div class="sess-card" style="animation-delay:${i*.07}s">
      <div><div class="sess-day">${d.getDate()}</div><div class="sess-month">${MONTHS[d.getMonth()]}</div></div>
      <div class="sess-info">
        <h3>${escapeHtml(s.title)}</h3>
        <p>${escapeHtml(s.desc||'')}</p>
        ${s.local?`<p style="color:var(--moon);font-size:.72rem;margin-top:.2rem;">📍 ${escapeHtml(s.local)}</p>`:''}
      </div>
      <div class="sess-time">${s.time}<br>${del}</div>
    </div>`;
  }).join('');
}

function toggleSessForm() {
  const f = document.getElementById('sess-form');
  f.style.display = f.style.display === 'none' ? 'block' : 'none';
}

async function addSession() {
  const title = document.getElementById('sf-title').value.trim();
  const date = document.getElementById('sf-date').value;
  const time = document.getElementById('sf-time').value;
  if (!title || !date || !time) { showToast('Preencha título, data e horário', 'err'); return; }
  const r = await fetch('/api/sessions', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({
      title, date, time,
      local: document.getElementById('sf-local').value,
      desc: document.getElementById('sf-desc').value
    })
  });
  if (r.ok) {
    toggleSessForm(); loadSessions(); showToast('Sessão criada!');
    ['sf-title','sf-date','sf-time','sf-local','sf-desc'].forEach(id => document.getElementById(id).value = '');
  }
}

async function delSession(id) {
  if (!confirm('Remover sessão?')) return;
  await fetch('/api/sessions/'+id, { method:'DELETE' });
  loadSessions();
  loadCapas();
}

// ═══════════════════════════════════════════════════════════════════════════
// CHARACTERS
// ═══════════════════════════════════════════════════════════════════════════
function buildCharCardHTML(c, i, opts) {
  opts = opts || {};
  const hp = Math.round(c.status.pv / c.status.pvMax * 100) || 0;
  const pe = Math.round(c.status.pe / c.status.peMax * 100) || 0;
  const sa = Math.round(c.status.san / c.status.sanMax * 100) || 0;
  const mine = c.player_name && c.player_name.toLowerCase() === me.toLowerCase();
  const ownerCls = mine ? 'ot-mine' : (isMaster() ? 'ot-master' : 'ot-other');
  const ownerTxt = mine ? 'Meu Personagem' : (isMaster() ? 'Mestre' : 'Jogador: ' + (c.player_name || '—'));
  const dead = !!c.dead;
  const variantCount = (c.variants || []).length;
  const hasVariants = variantCount > 0;
  const isAltSoul = c.active_variant && c.active_variant !== 'main';

  // Avatar — quando morto, embrulha em SVG de esfera rachada
  let ava;
  if (c.photo) {
    ava = `<img class="char-ava" src="${c.photo}?v=${Date.now()}" alt="" style="border:2px solid ${c.color};background:${c.color};">`;
  } else {
    ava = `<div class="char-ava" style="background:linear-gradient(135deg,${c.color},#0a0a2a);border-color:${c.color};">${escapeHtml(c.name.charAt(0))}</div>`;
  }
  const avaWrap = dead
    ? `<div class="cracked-orb-wrap">${ava}<svg class="cracked-orb-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><filter id="crk-${c.id}"><feTurbulence baseFrequency=".9" numOctaves="2"/><feDisplacementMap in="SourceGraphic" scale="1"/></filter></defs>
        <path d="M50 4 L48 28 L62 38 L40 46 L58 60 L34 56 L52 76 L28 70 L46 96" stroke="#e8e8ee" stroke-width="1.1" fill="none" opacity=".88" filter="url(#crk-${c.id})"/>
        <path d="M50 4 L52 22 L40 32 L66 40 L48 52 L72 56 L52 74 L70 84 L54 96" stroke="#a8a8b4" stroke-width=".7" fill="none" opacity=".6"/>
        <path d="M2 50 L24 48 L36 60 L20 70 L40 76 L18 88" stroke="#c8c8d4" stroke-width=".6" fill="none" opacity=".5"/>
        <circle cx="48" cy="28" r="1" fill="#fff"/><circle cx="62" cy="38" r="1.2" fill="#fff"/>
        <circle cx="40" cy="46" r="1" fill="#fff"/><circle cx="34" cy="56" r="1.1" fill="#fff"/>
        <circle cx="28" cy="70" r="1" fill="#fff"/><circle cx="52" cy="22" r=".9" fill="#fff"/>
       </svg></div>`
    : ava;

  const soulPip = isAltSoul
    ? `<span class="soul-pip" title="Alma alternativa ativa" style="background:${c.color};box-shadow:0 0 10px ${c.color};">⚝</span>`
    : (hasVariants ? `<span class="soul-pip soul-pip-main" title="Alma principal">◉</span>` : '');

  // Card de morto (cemitério): contorno rosado + animação
  const cardCls = ['char-card'];
  if (dead) cardCls.push('char-dead');
  if (opts.cemetery) cardCls.push('char-tomb');

  const deadDecor = dead
    ? `<div class="dead-roses">
         <span class="rose r1">🥀</span><span class="rose r2">🥀</span>
         <span class="rose r3">🥀</span><span class="rose r4">🥀</span>
       </div>
       <div class="dead-banner">⚰ ${escapeHtml(c.death_date || 'TOMBADO EM SERVIÇO')} ⚰</div>`
    : '';

  return `<div class="${cardCls.join(' ')}" onclick="openChar('${c.id}')" style="animation-delay:${i*.09}s;${dead?'--char-color:'+c.color+';':''}">
    <div class="char-top"></div>
    ${deadDecor}
    <div class="char-head">${avaWrap}
      <div class="char-meta">
        <h3>${escapeHtml(c.name)} ${soulPip}</h3>
        <div class="char-alias">"${escapeHtml(c.alias)}"</div>
        <div class="char-cls">${escapeHtml(c.classe)}</div>
      </div>
    </div>
    <div class="stat-bars">
      <div class="sbar-row"><div class="sbar-hdr"><span>PV</span><span>${c.status.pv}/${c.status.pvMax}</span></div><div class="sbar"><div class="sbar-fill b-hp" style="width:${hp}%"></div></div></div>
      <div class="sbar-row"><div class="sbar-hdr"><span>PE</span><span>${c.status.pe}/${c.status.peMax}</span></div><div class="sbar"><div class="sbar-fill b-pe" style="width:${pe}%"></div></div></div>
      <div class="sbar-row"><div class="sbar-hdr"><span>SAN</span><span>${c.status.san}/${c.status.sanMax}</span></div><div class="sbar"><div class="sbar-fill b-san" style="width:${sa}%"></div></div></div>
    </div>
    <div class="nex-wrap">
      <div class="nex-hdr"><span>NEX</span><span>${c.nex}%</span></div>
      <div class="nex-bar"><div class="nex-fill" style="width:${c.nex}%"></div></div>
    </div>
    <div class="char-mini-stats">
      <div class="cms"><div class="cms-val">${c.status.pr}</div><div class="cms-lbl">PR</div></div>
      <div class="cms"><div class="cms-val">${c.status.defesa}</div><div class="cms-lbl">DEF</div></div>
      <div class="cms"><div class="cms-val">${c.nivel}</div><div class="cms-lbl">NÍV</div></div>
    </div>
    <div class="char-foot">
      <div class="char-lvl">Nex ${c.nex}% · ${escapeHtml(c.vinculo||'—')}</div>
      <div class="owner-tag ${ownerCls}">${ownerTxt}</div>
    </div>
  </div>`;
}

async function loadChars() {
  const r = await fetch('/api/characters');
  const chars = await r.json();
  const grid = document.getElementById('chars-grid');
  const cemWrap = document.getElementById('cemetery-wrap');
  const cemGrid = document.getElementById('cemetery-grid');

  const alive = chars.filter(c => !c.dead);
  const dead = chars.filter(c => c.dead);

  let html = alive.map((c, i) => buildCharCardHTML(c, i)).join('');
  if (isMaster()) {
    html += `<div class="char-add-card" onclick="openCreateChar()">
      <div class="char-add-icon">＋</div>
      <div class="char-add-txt">Criar Personagem</div>
    </div>`;
  }
  grid.innerHTML = html;

  // Cemitério
  if (dead.length) {
    cemWrap.style.display = 'block';
    cemGrid.innerHTML = dead.map((c, i) => buildCharCardHTML(c, i, { cemetery: true })).join('');
  } else {
    cemWrap.style.display = 'none';
    cemGrid.innerHTML = '';
  }
}

async function openChar(id) {
  const r = await fetch('/api/characters/' + id);
  curChar = await r.json();
  const isDead = !!curChar.dead;
  // Personagem morto → somente leitura para todos (exceto Mestre)
  const can = isMaster() || (
    curChar.player_name &&
    curChar.player_name.toLowerCase() === me.toLowerCase() &&
    !isDead
  );

  // Header: photo or initial — esfera rachada se morto
  const avaWrap = document.getElementById('cm-ava-wrap');
  let inner;
  if (curChar.photo) {
    inner = `<img class="cmod-ava" src="${curChar.photo}?v=${Date.now()}" alt="" style="border:2px solid ${curChar.color};">
      <div class="cmod-ava-overlay">📷</div>`;
  } else {
    inner = `<div class="cmod-ava" style="background:linear-gradient(135deg,${curChar.color},#0a0a2a);border-color:${curChar.color};">${escapeHtml(curChar.name.charAt(0))}</div>
      <div class="cmod-ava-overlay">📷</div>`;
  }
  if (isDead) {
    inner += `<svg class="cracked-orb-overlay big" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="M50 4 L48 28 L62 38 L40 46 L58 60 L34 56 L52 76 L28 70 L46 96" stroke="#e8e8ee" stroke-width="1.2" fill="none" opacity=".9"/>
      <path d="M50 4 L52 22 L40 32 L66 40 L48 52 L72 56 L52 74 L70 84 L54 96" stroke="#a8a8b4" stroke-width=".8" fill="none" opacity=".65"/>
      <path d="M2 50 L24 48 L36 60 L20 70 L40 76 L18 88" stroke="#c8c8d4" stroke-width=".7" fill="none" opacity=".55"/>
    </svg>`;
  }
  avaWrap.innerHTML = inner;
  avaWrap.onclick = () => can && document.getElementById('photo-input').click();
  avaWrap.style.cursor = can ? 'pointer' : 'default';

  // Modal pega classe de morto + glitch idle quando alma secundária ativa
  const cmod = document.querySelector('#char-modal .cmod');
  cmod.classList.toggle('cmod-dead', isDead);
  const onAlt = curChar.active_variant && curChar.active_variant !== 'main';
  cmod.classList.toggle('soul-secondary', !!onAlt);

  // Almas (variantes) — barra de troca abaixo do nome
  renderSouls();

  // Master tools (criar/remover variante, alternar morte)
  renderMasterTools();

  document.getElementById('cm-name').textContent = curChar.name;
  document.getElementById('cm-alias').textContent = '"' + curChar.alias + '"';
  document.getElementById('cm-class').textContent = curChar.classe + ' · Nex ' + curChar.nex + '%';

  // INFO TAB — owner can edit ALL fields now
  const infoFields = [
    ['NOME','name'], ['CODINOME','alias'], ['IDADE','idade'],
    ['NACIONALIDADE','nacionalidade'], ['SEXO','sexo'], ['TAMANHO','tamanho'],
    ['PESO','peso'], ['OCUPAÇÃO','ocupacao'], ['VÍNCULO','vinculo'],
    ['TRANSCENDÊNCIA','transcendencia'], ['CLASSE','classe'], ['SUBCLASSE','subclasse'],
    ['NÍVEL','nivel'], ['NEX %','nex']
  ];
  let infoHtml = '<div class="ig">' + infoFields.map(([l,k]) =>
    `<div class="if"><label>${l}</label>${can
      ? `<input type="${(k==='nivel'||k==='nex')?'number':'text'}" data-key="${k}" value="${escapeHtml(String(curChar[k]||''))}">`
      : `<div class="fval">${escapeHtml(String(curChar[k]||'—'))}</div>`
    }</div>`
  ).join('') +
    `<div class="if if-full"><label>PERSONALIDADE</label>${can
      ? `<textarea data-key="personalidade">${escapeHtml(curChar.personalidade||'')}</textarea>`
      : `<div class="fval" style="font-style:italic;color:var(--dim);">${escapeHtml(curChar.personalidade||'—')}</div>`
    }</div>` +
    (isMaster() ? `<div class="if if-full"><label>JOGADOR (Conceder Acesso)</label><select data-key="player_name" id="cm-player-sel"><option value="">— Nenhum —</option></select></div>` : '') +
    `<div class="if"><label>COR DO PERSONAGEM</label>${can
      ? `<input type="color" data-key="color" value="${curChar.color}" style="width:60px;height:30px;padding:0;border:1px solid var(--border);">`
      : `<div style="width:24px;height:24px;background:${curChar.color};border:1px solid var(--border);"></div>`
    }</div>` +
    '</div>';
  document.getElementById('cp-info').innerHTML = infoHtml;

  if (isMaster()) {
    const pr = await fetch('/api/auth/users');
    const users = await pr.json();
    const sel = document.getElementById('cm-player-sel');
    if (sel) {
      users.forEach(u => {
        const o = document.createElement('option');
        o.value = u.name;
        o.textContent = u.name + (u.role === 'master' ? ' (Mestre)' : '');
        if (curChar.player_name === u.name) o.selected = true;
        sel.appendChild(o);
      });
    }
  }

  // STATUS TAB
  const s = curChar.status, a = curChar.atributos;
  document.getElementById('cp-status').innerHTML = `
    <div class="ig">
      ${[['PV','pv','pvMax','b-hp'],['PE','pe','peMax','b-pe'],['SAN','san','sanMax','b-san']].map(([l,v,m,cls]) => `
        <div class="if"><label>${l} (atual / máx)</label>${can
          ? `<div style="display:flex;align-items:center;gap:.4rem;">
              <input type="number" data-status="${v}" value="${s[v]}" style="width:55px;">
              <span style="color:var(--dim)">/</span>
              <input type="number" data-status="${m}" value="${s[m]}" style="width:55px;opacity:.6;">
            </div>`
          : `<div class="fval">${s[v]}/${s[m]}</div>`}
          <div class="sbar" style="margin-top:.4rem;height:4px;"><div class="sbar-fill ${cls}" style="width:${Math.round(s[v]/s[m]*100)}%"></div></div>
        </div>`).join('')}
      ${[['PR','pr'],['DEFESA','defesa'],['DESLOCAMENTO','deslocamento'],['DANO FÍSICO','danoFisico']].map(([l,k]) => `
        <div class="if"><label>${l}</label>${can
          ? `<input type="text" data-status="${k}" value="${escapeHtml(String(s[k]||''))}">`
          : `<div class="fval">${escapeHtml(String(s[k]||'—'))}</div>`}
        </div>`).join('')}
    </div>
    <div class="section-label"><span>Atributos</span></div>
    <div class="attr-grid">
      ${Object.entries(a).map(([k,v]) => `
        <div class="attr-box">
          <div class="attr-val">${can
            ? `<input type="number" data-attr="${k}" value="${v}">`
            : v}</div>
          <div class="attr-lbl">${k}</div>
        </div>`).join('')}
    </div>`;

  // PERICIAS — agora editáveis
  renderPericias(can);

  // HABILIDADES
  renderAbilities(can);

  // INVENTARIO
  renderInventory(can);

  // HISTORIA
  document.getElementById('cp-historia').innerHTML = can
    ? `<div class="if"><label>História do Personagem</label><textarea data-key="historia" style="min-height:240px;border:1px solid var(--border);padding:.8rem;width:100%;background:rgba(0,0,0,.3);">${escapeHtml(curChar.historia||'')}</textarea></div>`
    : `<div class="history-text">${escapeHtml(curChar.historia||'Sem história registrada.').replace(/\n/g,'<br>')}</div>`;

  document.getElementById('cm-save').style.display = can ? 'flex' : 'none';
  ctab('info');
  document.getElementById('char-modal').classList.add('open');
}

function renderPericias(can) {
  const pers = curChar.pericias || [];
  let html = pers.length ? '<div class="skills-wrap">' + pers.map((p, i) => {
    if (can) {
      return `<div class="sk-row" data-perindex="${i}">
        <span class="sk-name"><input type="text" value="${escapeHtml(p[0])}" data-perfield="0"></span>
        <span class="sk-val"><input type="text" value="${escapeHtml(p[1])}" data-perfield="1"></span>
        <button class="sk-del" onclick="delPericia(${i})">✕</button>
      </div>`;
    }
    return `<div class="sk-row"><span class="sk-name">${escapeHtml(p[0])}</span><span class="sk-val">${escapeHtml(p[1])}</span></div>`;
  }).join('') + '</div>' : '<p style="color:var(--dim);font-style:italic;">Nenhuma perícia registrada.</p>';
  if (can) {
    html += '<div style="margin-top:.8rem;"><button class="add-btn-mini" onclick="addPericia()">+ Adicionar Perícia</button></div>';
  }
  document.getElementById('cp-pericias').innerHTML = html;
}

function addPericia() {
  if (!curChar.pericias) curChar.pericias = [];
  curChar.pericias.push(['Nova Perícia [ATR]', '+0']);
  renderPericias(true);
}

function delPericia(i) {
  curChar.pericias.splice(i, 1);
  renderPericias(true);
}

function renderAbilities(can) {
  const habs = curChar.habilidades || [];
  const addBtn = can ? `<div style="margin-top:.8rem;"><button class="btn btn-chaos btn-sm" onclick="openAbModal(-1,true)">+ Nova Habilidade</button></div>` : '';
  document.getElementById('cp-habs').innerHTML =
    (habs.length ? habs.map((h, i) => `<div class="ab-item" onclick="${can?`openAbModal(${i},false)`:``}">
      <div class="ab-name"><span>⚡ ${escapeHtml(h.name)} <span class="ab-tier">[${escapeHtml(h.tier)}]</span></span>${can?'<span class="ab-edit-hint">✎</span>':''}</div>
      <div class="ab-desc">${h.custo&&h.custo!=='—'?`<span style="color:var(--gold);font-size:.72rem;">${escapeHtml(h.custo)} · </span>`:''}${escapeHtml(h.desc)}</div>
    </div>`).join('') : '<p style="color:var(--dim);font-style:italic;">Nenhuma habilidade.</p>') + addBtn;
}

function renderInventory(can) {
  const inv = curChar.inventario || [];
  let html = inv.length ? '<ul class="inv-list">' + inv.map((it, i) => {
    if (can) {
      const usesLeft = it.uses_left !== undefined ? it.uses_left : (it.max_uses || 0);
      return `<li class="inv-item" style="display:block;padding:.8rem;border:1px solid var(--border);margin-bottom:.5rem;">
        <div style="display:flex;gap:.5rem;align-items:center;margin-bottom:.4rem;">
          <span class="inv-bullet">◆</span>
          <input class="inv-edit-name" type="text" value="${escapeHtml(it.name)}" data-invfield="name" data-invidx="${i}" placeholder="Item" style="flex:1;background:transparent;border:none;border-bottom:1px solid var(--border);padding:.3rem 0;color:var(--text);outline:none;font-size:.9rem;">
          <button class="sk-del" onclick="delInventory(${i})">✕</button>
        </div>
        <input class="inv-edit-desc" type="text" value="${escapeHtml(it.desc||'')}" data-invfield="desc" data-invidx="${i}" placeholder="Descrição (opcional)" style="width:100%;background:transparent;border:none;border-bottom:1px solid var(--border);padding:.3rem 0;color:var(--dim);outline:none;font-size:.85rem;font-style:italic;margin-bottom:.4rem;">
        <div class="inv-item-effects">
          <div class="inv-effect-input"><label>+PV</label><input type="number" data-invfield="pv_heal" data-invidx="${i}" value="${it.pv_heal||0}"></div>
          <div class="inv-effect-input"><label>+PE</label><input type="number" data-invfield="pe_heal" data-invidx="${i}" value="${it.pe_heal||0}"></div>
          <div class="inv-effect-input"><label>+SAN</label><input type="number" data-invfield="san_heal" data-invidx="${i}" value="${it.san_heal||0}"></div>
        </div>
        <div class="inv-uses-row">
          <label>Usos:</label>
          <select data-invfield="infinite_uses" data-invidx="${i}" onchange="toggleInvUses(${i}, this)">
            <option value="true" ${it.infinite_uses!==false?'selected':''}>Infinito</option>
            <option value="false" ${it.infinite_uses===false?'selected':''}>Limitado</option>
          </select>
          <input type="number" data-invfield="max_uses" data-invidx="${i}" value="${it.max_uses||1}" min="1" style="display:${it.infinite_uses===false?'inline-block':'none'};" placeholder="Qtd">
          ${it.infinite_uses===false?`<span style="color:var(--gold);font-size:.7rem;">Restante: ${usesLeft}</span>`:''}
        </div>
      </li>`;
    }
    const usesLeft = it.uses_left !== undefined ? it.uses_left : (it.max_uses || 0);
    const usesTxt = it.infinite_uses === false ? ` <span style="color:var(--gold);font-size:.7rem;">[${usesLeft} uso${usesLeft===1?'':'s'} restante${usesLeft===1?'':'s'}]</span>` : '';
    const effectsTxt = (it.pv_heal || it.pe_heal || it.san_heal) ?
      ` <span style="color:var(--green);font-size:.72rem;">${it.pv_heal?`+${it.pv_heal} PV `:''}${it.pe_heal?`+${it.pe_heal} PE `:''}${it.san_heal?`+${it.san_heal} SAN`:''}</span>` : '';
    return `<li class="inv-item"><span class="inv-bullet">◆</span>
      <div><div class="inv-name">${escapeHtml(it.name)}${usesTxt}${effectsTxt}</div>${it.desc?`<div class="inv-desc">${escapeHtml(it.desc)}</div>`:''}</div>
    </li>`;
  }).join('') + '</ul>' : '<p style="color:var(--dim);font-style:italic;">Inventário vazio.</p>';
  if (can) {
    html += '<div style="margin-top:.8rem;"><button class="add-btn-mini" onclick="addInventory()">+ Adicionar Item</button></div>';
  }
  document.getElementById('cp-inv').innerHTML = html;
}

function toggleInvUses(idx, sel) {
  const inputs = document.querySelectorAll(`[data-invidx="${idx}"][data-invfield="max_uses"]`);
  inputs.forEach(inp => inp.style.display = sel.value === 'false' ? 'inline-block' : 'none');
}

function addInventory() {
  if (!curChar.inventario) curChar.inventario = [];
  curChar.inventario.push({ name: 'Novo item', desc: '', pv_heal: 0, pe_heal: 0, san_heal: 0, infinite_uses: true, max_uses: 1 });
  renderInventory(true);
}

function delInventory(i) {
  curChar.inventario.splice(i, 1);
  renderInventory(true);
}

function closeCharModal() { document.getElementById('char-modal').classList.remove('open'); curChar = null; }

function ctab(t) {
  const tabs = ['info','status','pericias','habs','inv','historia'];
  document.querySelectorAll('.ctab').forEach((b, i) => b.classList.toggle('active', tabs[i] === t));
  document.querySelectorAll('.cpanel').forEach(p => p.classList.remove('active'));
  document.getElementById('cp-' + t).classList.add('active');
}

async function saveChar() {
  if (!curChar) return;
  const upd = {};
  document.querySelectorAll('#cp-info [data-key]').forEach(el => {
    const v = el.value;
    upd[el.dataset.key] = (el.type === 'number') ? (parseInt(v) || 0) : v;
  });
  const statusUpd = {};
  document.querySelectorAll('[data-status]').forEach(el => {
    statusUpd[el.dataset.status] = isNaN(el.value) || el.type === 'text' ? el.value : parseFloat(el.value);
  });
  if (Object.keys(statusUpd).length) upd.status = { ...curChar.status, ...statusUpd };
  const attrUpd = {};
  document.querySelectorAll('[data-attr]').forEach(el => {
    attrUpd[el.dataset.attr] = parseInt(el.value) || 0;
  });
  if (Object.keys(attrUpd).length) upd.atributos = { ...curChar.atributos, ...attrUpd };
  // Pericias from inputs
  const perRows = document.querySelectorAll('[data-perindex]');
  if (perRows.length) {
    const newPers = [];
    perRows.forEach(row => {
      const inputs = row.querySelectorAll('[data-perfield]');
      newPers.push([inputs[0].value, inputs[1].value]);
    });
    upd.pericias = newPers;
  }
  // Inventory
  const invInputs = document.querySelectorAll('[data-invidx]');
  if (invInputs.length || curChar.inventario.length === 0) {
    const invMap = {};
    invInputs.forEach(el => {
      const idx = el.dataset.invidx;
      if (!invMap[idx]) invMap[idx] = {};
      let v = el.value;
      const f = el.dataset.invfield;
      if (f === 'infinite_uses') v = (v === 'true');
      else if (['pv_heal','pe_heal','san_heal','max_uses'].includes(f)) v = parseInt(v) || 0;
      invMap[idx][f] = v;
    });
    // preserve uses_left from existing items if structure changed
    const newInv = Object.values(invMap).filter(it => it.name);
    newInv.forEach((it, i) => {
      const old = (curChar.inventario || [])[i];
      if (old && it.infinite_uses === false) {
        // If max_uses didn't change, preserve uses_left, else reset
        if (old.max_uses === it.max_uses && old.uses_left !== undefined) {
          it.uses_left = old.uses_left;
        } else {
          it.uses_left = it.max_uses;
        }
      }
    });
    upd.inventario = newInv;
  }
  // Historia
  const hist = document.querySelector('[data-key="historia"]');
  if (hist) upd.historia = hist.value;

  const r = await fetch('/api/characters/' + curChar.id, {
    method:'PUT', headers:{'Content-Type':'application/json'},
    body: JSON.stringify(upd)
  });
  if (r.ok) { showToast('Ficha salva!'); loadChars(); closeCharModal(); }
  else showToast('Erro ao salvar', 'err');
}

// ═══════════════════════════════════════════════════════════════════════════
// ABILITY MODAL
// ═══════════════════════════════════════════════════════════════════════════
function openAbModal(idx, isNew) {
  abIdx = idx; abIsNew = isNew;
  const h = isNew ? {
    name:'', tier:'TIER I', custo:'', desc:'',
    pe_cost: 0, san_cost: 0, buff_turns: 0,
    status_mods: { defesa:0, pr:0, dano:0 },
    attr_mods: { forca:0, agilidade:0, vigor:0, intelectualidade:0, presenca:0, tecnica:0 }
  } : curChar.habilidades[idx];

  document.getElementById('abm-title').textContent = isNew ? 'Nova Habilidade' : 'Editar: ' + h.name;
  document.getElementById('abm-name').value = h.name || '';
  document.getElementById('abm-tier').value = h.tier || 'TIER I';
  document.getElementById('abm-custo').value = h.custo || '';
  document.getElementById('abm-desc').value = h.desc || '';
  document.getElementById('abm-pe-cost').value = h.pe_cost || 0;
  document.getElementById('abm-san-cost').value = h.san_cost || 0;
  document.getElementById('abm-buff-turns').value = h.buff_turns || 0;

  // Status mods
  const sm = h.status_mods || {};
  document.getElementById('abm-mod-defesa').value = sm.defesa || 0;
  document.getElementById('abm-mod-pr').value = sm.pr || 0;
  document.getElementById('abm-mod-dano').value = sm.dano || 0;

  // Attr mods
  const am = h.attr_mods || {};
  document.getElementById('abm-mod-for').value = am.forca || 0;
  document.getElementById('abm-mod-agi').value = am.agilidade || 0;
  document.getElementById('abm-mod-vig').value = am.vigor || 0;
  document.getElementById('abm-mod-int').value = am.intelectualidade || 0;
  document.getElementById('abm-mod-pre').value = am.presenca || 0;
  document.getElementById('abm-mod-tec').value = am.tecnica || 0;

  // Master controls PE cost (player can see but can't edit if their char)
  const peInput = document.getElementById('abm-pe-cost');
  const sanInput = document.getElementById('abm-san-cost');
  if (!isMaster()) {
    // Player can edit their own PE cost only if it's not yet set (new ability) — allow them to set initial cost
    // Master can always edit
    if (!isNew && (h.pe_cost !== undefined && h.pe_cost > 0)) {
      peInput.disabled = true;
      sanInput.disabled = true;
      peInput.title = 'Apenas o Mestre pode alterar custos já definidos';
    } else {
      peInput.disabled = false;
      sanInput.disabled = false;
    }
  } else {
    peInput.disabled = false;
    sanInput.disabled = false;
  }

  document.getElementById('abm-del').style.display = isNew ? 'none' : 'inline-block';
  document.getElementById('ab-modal').classList.add('open');
}

function closeAbModal() { document.getElementById('ab-modal').classList.remove('open'); }

async function saveAbility() {
  const peCost = parseInt(document.getElementById('abm-pe-cost').value) || 0;
  const h = {
    name: document.getElementById('abm-name').value.trim(),
    tier: document.getElementById('abm-tier').value,
    custo: document.getElementById('abm-custo').value.trim(),
    desc: document.getElementById('abm-desc').value.trim(),
    pe_cost: peCost,
    san_cost: parseInt(document.getElementById('abm-san-cost').value) || 0,
    buff_turns: parseInt(document.getElementById('abm-buff-turns').value) || 0,
    status_mods: {
      defesa: parseInt(document.getElementById('abm-mod-defesa').value) || 0,
      pr: parseInt(document.getElementById('abm-mod-pr').value) || 0,
      dano: parseInt(document.getElementById('abm-mod-dano').value) || 0
    },
    attr_mods: {
      forca: parseInt(document.getElementById('abm-mod-for').value) || 0,
      agilidade: parseInt(document.getElementById('abm-mod-agi').value) || 0,
      vigor: parseInt(document.getElementById('abm-mod-vig').value) || 0,
      intelectualidade: parseInt(document.getElementById('abm-mod-int').value) || 0,
      presenca: parseInt(document.getElementById('abm-mod-pre').value) || 0,
      tecnica: parseInt(document.getElementById('abm-mod-tec').value) || 0
    }
  };
  if (!h.name) { showToast('Informe o nome', 'err'); return; }

  // Validation: if player (not master), enforce PE cost > 0 unless ability is "Passiva"
  if (!isMaster() && h.pe_cost === 0 && h.tier !== 'Passiva' && h.tier !== 'Vínculo') {
    if (!confirm('Esta habilidade não tem custo de PE. Apenas o Mestre pode confirmar isso. Deseja continuar?')) {
      return;
    }
  }

  const habs = [...curChar.habilidades];
  if (abIsNew) habs.push(h); else habs[abIdx] = h;
  const r = await fetch('/api/characters/' + curChar.id, {
    method:'PUT', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ habilidades: habs })
  });
  if (r.ok) {
    curChar.habilidades = habs;
    const can = isMaster() || (curChar.player_name && curChar.player_name.toLowerCase() === me.toLowerCase());
    renderAbilities(can);
    closeAbModal(); showToast('Salvo!');
  }
}

async function deleteAbility() {
  if (!confirm('Excluir?')) return;
  const habs = curChar.habilidades.filter((_, i) => i !== abIdx);
  await fetch('/api/characters/' + curChar.id, {
    method:'PUT', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ habilidades: habs })
  });
  curChar.habilidades = habs;
  const can = isMaster() || (curChar.player_name && curChar.player_name.toLowerCase() === me.toLowerCase());
  renderAbilities(can);
  closeAbModal(); showToast('Removido.');
}

// ═══════════════════════════════════════════════════════════════════════════
// SOULS / VARIANTS
// ═══════════════════════════════════════════════════════════════════════════
function renderSouls() {
  const bar = document.getElementById('cm-souls');
  if (!curChar) { bar.style.display = 'none'; return; }
  const variants = curChar.variants || [];
  if (!variants.length) { bar.style.display = 'none'; bar.innerHTML = ''; return; }
  bar.style.display = 'flex';
  const active = curChar.active_variant || 'main';
  // Pip da alma principal
  let html = `<button class="soul-chip ${active==='main'?'active':''}" onclick="switchSoul('main')" title="Alma principal">
    <span class="soul-chip-dot" style="background:${curChar.color};"></span>
    <span class="soul-chip-lbl">Principal</span>
  </button>`;
  variants.forEach(v => {
    html += `<button class="soul-chip ${active===v.id?'active':''}" onclick="switchSoul('${v.id}')" title="${escapeHtml(v.name||'Alma')}" style="--soul:${v.color||'#5a0060'};">
      <span class="soul-chip-dot" style="background:${v.color||'#5a0060'};"></span>
      <span class="soul-chip-lbl">${escapeHtml((v.name||'Alma').slice(0,18))}</span>
    </button>`;
  });
  bar.innerHTML = html;
}

function renderMasterTools() {
  const tools = document.getElementById('cm-master-tools');
  if (!isMaster() || !curChar) { tools.style.display = 'none'; return; }
  tools.style.display = 'flex';
  const isDead = !!curChar.dead;
  const isAlt = curChar.active_variant && curChar.active_variant !== 'main';
  tools.innerHTML = `
    <button class="mt-btn mt-soul" onclick="openVariantModal()" title="Criar nova alma para este corpo">
      ⚝ <span>Nova Alma</span>
    </button>
    ${isAlt ? `<button class="mt-btn mt-del-soul" onclick="deleteCurrentVariant()" title="Remover esta alma alternativa">
      ✕ <span>Apagar Alma</span>
    </button>` : ''}
    <button class="mt-btn ${isDead?'mt-revive':'mt-kill'}" onclick="toggleDeath()" title="${isDead?'Reverter morte':'Marcar como morto'}">
      ${isDead ? '✦ <span>Ressuscitar</span>' : '⚰ <span>Marcar Morto</span>'}
    </button>
  `;
}

let switchingSoul = false;
async function switchSoul(variantId) {
  if (switchingSoul) return;
  if ((curChar.active_variant || 'main') === variantId) return;
  switchingSoul = true;

  const cmod = document.querySelector('#char-modal .cmod');
  const avaWrap = document.getElementById('cm-ava-wrap');
  const tear = document.getElementById('glitch-tear');

  // ── GLITCH: rasgo visual (sem som) ──
  cmod.classList.add('soul-glitching');
  avaWrap.classList.add('soul-burst');
  tear.classList.add('show');

  // ~430ms in, troca os dados (no meio do glitch)
  setTimeout(async () => {
    try {
      const r = await fetch(`/api/characters/${curChar.id}/active-variant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variant_id: variantId })
      });
      const d = await r.json();
      if (d.character) {
        await openChar(curChar.id);   // re-render
        loadChars();
        showToast('⚝ Alma trocada');
      } else {
        showToast(d.error || 'Erro ao trocar alma', 'err');
      }
    } catch (e) {
      showToast('Erro ao trocar alma', 'err');
    }
    setTimeout(() => {
      cmod.classList.remove('soul-glitching');
      avaWrap.classList.remove('soul-burst');
      tear.classList.remove('show');
      switchingSoul = false;
    }, 500);
  }, 430);
}

function openVariantModal() {
  if (!curChar) return;
  document.getElementById('cv-name').value = '';
  document.getElementById('cv-alias').value = '';
  document.getElementById('cv-color').value = '#5a0060';
  document.getElementById('cv-copy').value = '';
  document.getElementById('create-variant-modal').classList.add('open');
}

function closeVariantModal() {
  document.getElementById('create-variant-modal').classList.remove('open');
}

async function createVariant() {
  const name = document.getElementById('cv-name').value.trim();
  if (!name) { showToast('Informe o nome da alma', 'err'); return; }
  const body = {
    name,
    alias: document.getElementById('cv-alias').value.trim() || '???',
    color: document.getElementById('cv-color').value,
    copy_from: document.getElementById('cv-copy').value || null
  };
  const r = await fetch(`/api/characters/${curChar.id}/variants`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const d = await r.json();
  if (r.ok) {
    closeVariantModal();
    showToast('⚝ Nova alma criada!');
    await openChar(curChar.id);
    loadChars();
  } else {
    showToast(d.error || 'Erro', 'err');
  }
}

async function deleteCurrentVariant() {
  if (!curChar || !curChar.active_variant || curChar.active_variant === 'main') return;
  if (!confirm('Apagar permanentemente esta alma alternativa? A alma principal voltará a ser a ativa.')) return;
  const r = await fetch(`/api/characters/${curChar.id}/variants/${curChar.active_variant}`, {
    method: 'DELETE'
  });
  if (r.ok) {
    showToast('Alma removida');
    await openChar(curChar.id);
    loadChars();
  } else {
    showToast('Erro ao remover', 'err');
  }
}

async function toggleDeath() {
  if (!curChar) return;
  const willDie = !curChar.dead;
  const msg = willDie
    ? `Marcar "${curChar.name}" como MORTO? Será movido ao cemitério.`
    : `Reverter morte de "${curChar.name}"? Ele voltará à lista de vivos.`;
  if (!confirm(msg)) return;
  const r = await fetch(`/api/characters/${curChar.id}/death`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dead: willDie })
  });
  if (r.ok) {
    showToast(willDie ? '⚰ Personagem morto' : '✦ Ressuscitado!');
    closeCharModal();
    loadChars();
  } else {
    showToast('Erro', 'err');
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CREATE CHAR
// ═══════════════════════════════════════════════════════════════════════════
async function openCreateChar() {
  const r = await fetch('/api/auth/users');
  const users = await r.json();
  const sel = document.getElementById('cc-player');
  sel.innerHTML = '<option value="">— Nenhum —</option>' + users.map(u =>
    `<option value="${escapeHtml(u.name)}">${escapeHtml(u.name)}${u.role==='master'?' (Mestre)':''}</option>`
  ).join('');
  document.getElementById('create-char-modal').classList.add('open');
}

function closeCreateChar() { document.getElementById('create-char-modal').classList.remove('open'); }

async function createChar() {
  const name = document.getElementById('cc-name').value.trim();
  if (!name) { showToast('Nome obrigatório', 'err'); return; }
  const body = {
    name,
    alias: document.getElementById('cc-alias').value || '???',
    classe: document.getElementById('cc-classe').value || 'A definir',
    subclasse: document.getElementById('cc-sub').value || '—',
    nivel: parseInt(document.getElementById('cc-nivel').value) || 1,
    nex: parseInt(document.getElementById('cc-nex').value) || 0,
    player_name: document.getElementById('cc-player').value,
    color: document.getElementById('cc-color').value
  };
  const r = await fetch('/api/characters', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  if (r.ok) {
    closeCreateChar(); loadChars(); showToast('Personagem criado!');
    ['cc-name','cc-alias','cc-classe','cc-sub'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('cc-nivel').value = '1';
    document.getElementById('cc-nex').value = '0';
  } else showToast('Erro ao criar', 'err');
}

// Photo upload
async function uploadPhoto(e) {
  const f = e.target.files[0];
  if (!f || !curChar) return;
  const fd = new FormData();
  fd.append('photo', f);
  const r = await fetch('/api/characters/' + curChar.id + '/photo', { method:'POST', body: fd });
  if (r.ok) {
    const d = await r.json();
    curChar.photo = d.photo;
    showToast('Foto atualizada!');
    loadChars();
    // Refresh modal head
    const avaWrap = document.getElementById('cm-ava-wrap');
    avaWrap.innerHTML = `<img class="cmod-ava" src="${d.photo}?v=${Date.now()}" alt="" style="border:2px solid ${curChar.color};">
      <div class="cmod-ava-overlay">📷</div>`;
  } else showToast('Erro no upload', 'err');
  e.target.value = '';
}

// ═══════════════════════════════════════════════════════════════════════════
// LORE
// ═══════════════════════════════════════════════════════════════════════════
async function loadLore() {
  const r = await fetch('/api/lore');
  const d = await r.json();
  const el = document.getElementById('lore-display');
  el.innerHTML = d.lore.split('\n\n').filter(p => p.trim()).map(p => `<p>${escapeHtml(p.trim())}</p>`).join('');
  document.getElementById('lore-area').value = d.lore;
  document.getElementById('lore-master-ctrl').style.display = isMaster() ? 'block' : 'none';
}

function toggleLoreEdit() {
  loreEditing = !loreEditing;
  document.getElementById('lore-area').style.display = loreEditing ? 'block' : 'none';
  document.getElementById('lore-display').style.display = loreEditing ? 'none' : 'block';
  document.getElementById('lore-save-row').style.display = loreEditing ? 'flex' : 'none';
  document.getElementById('lore-edit-btn').textContent = loreEditing ? '✎ Cancelar' : '✎ Editar Lore';
}

function cancelLoreEdit() { if (loreEditing) toggleLoreEdit(); }

async function saveLore() {
  const lore = document.getElementById('lore-area').value;
  const r = await fetch('/api/lore', {
    method:'PUT', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ lore })
  });
  if (r.ok) { loadLore(); toggleLoreEdit(); showToast('Lore salva!'); }
}

// ═══════════════════════════════════════════════════════════════════════════
// DICE
// ═══════════════════════════════════════════════════════════════════════════
function pickDice(s, btn) {
  curDice = s;
  document.querySelectorAll('.dtype').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (diceMesh) buildDiceMesh(s);
}

async function rollDice() {
  if (diceRolling) return;
  const count = parseInt(document.getElementById('d-count').value) || 1;
  const mod = parseInt(document.getElementById('d-mod').value) || 0;
  const label = document.getElementById('d-label').value.trim();

  diceRolling = true;
  document.getElementById('d-main').textContent = '...';
  document.getElementById('d-main').className = 'dice-main-result normal';
  document.getElementById('d-detail').textContent = 'Rolando...';
  document.getElementById('rolls-display').innerHTML = '';

  let ticks = 0;
  const flicker = setInterval(() => {
    document.getElementById('d-main').textContent = Math.ceil(Math.random() * curDice * count);
    if (++ticks > 25) clearInterval(flicker);
  }, 45);

  const r = await fetch('/api/dice/roll', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ sides: curDice, count, mod, label })
  });
  const d = await r.json();

  setTimeout(() => {
    clearInterval(flicker);
    diceRolling = false;

    const el = document.getElementById('d-main');
    el.textContent = d.total;

    let type = 'normal';
    if (d.is_crit) type = 'crit';
    else if (d.is_fumble) type = 'fumble';
    else {
      const max = curDice * count;
      const high = max * 0.75;
      if (d.total >= high) type = 'high';
    }

    el.className = 'dice-main-result ' + type;
    setDiceColor(type);

    // Screen FX paranormal: crit / fumble
    if (d.is_crit) triggerCritFx();
    else if (d.is_fumble) triggerFumbleFx();

    const modStr = mod !== 0 ? (mod > 0 ? '+' : '') + mod : '';
    const labelStr = label ? `[${label}] ` : '';
    document.getElementById('d-detail').textContent =
      `${labelStr}${count}d${curDice}${modStr} → [${d.rolls.join(', ')}]${d.is_crit?' ✦ CRÍTICO!':d.is_fumble?' ✕ FUMBLE':''}`;

    // Individual pip display
    const pips = document.getElementById('rolls-display');
    const max = curDice;
    const high = Math.floor(max * 0.75);
    pips.innerHTML = d.rolls.map((v, i) => {
      const cls = v === max ? 'pip-crit' : v >= high ? 'pip-high' : v === 1 ? 'pip-fumble' : 'pip-normal';
      return `<div class="roll-pip ${cls}" style="animation-delay:${i*.08}s">${v}</div>`;
    }).join('');

    loadDiceLog();
  }, 800);
}

function applyPreset(sides, count, mod, label) {
  curDice = sides;
  document.querySelectorAll('.dtype').forEach(b => {
    b.classList.toggle('active', parseInt(b.dataset.s) === sides);
  });
  if (diceMesh) buildDiceMesh(sides);
  document.getElementById('d-count').value = count;
  document.getElementById('d-mod').value = mod;
  document.getElementById('d-label').value = label || '';
}

async function loadDiceLog() {
  const r = await fetch('/api/dice/log');
  const log = await r.json();
  const el = document.getElementById('dice-log-body');
  document.getElementById('clear-log-btn').style.display = isMaster() ? 'block' : 'none';
  if (!log.length) {
    el.innerHTML = '<div style="padding:1.2rem;color:var(--dim);font-style:italic;text-align:center;">Nenhuma rolagem.</div>';
    return;
  }
  el.innerHTML = log.map(e => {
    const max = e.sides * e.count;
    const high = max * 0.75;
    const cls = e.is_crit ? 'lt-c' : e.is_fumble ? 'lt-f' : (e.total >= high ? 'lt-h' : 'lt-n');
    const lbl = e.label ? `[${escapeHtml(e.label)}] ` : '';
    const modS = e.mod ? (e.mod > 0 ? '+' : '') + e.mod : '';
    return `<div class="log-entry">
      <span class="log-player">${escapeHtml(e.player)}</span>
      <span class="log-roll">${lbl}${e.count}d${e.sides}${modS} [${e.rolls.join(',')}]</span>
      <span class="log-total ${cls}">${e.total}${e.is_crit?' ★':e.is_fumble?' ✕':''}</span>
      <span class="log-time">${e.time}</span>
    </div>`;
  }).join('');
}

async function clearLog() {
  if (!confirm('Limpar todo o registro?')) return;
  await fetch('/api/dice/clear', { method:'DELETE' });
  loadDiceLog();
}

// ═══════════════════════════════════════════════════════════════════════════
// NOTES (mural)
// ═══════════════════════════════════════════════════════════════════════════
async function loadNotes() {
  const r = await fetch('/api/notes');
  if (!r.ok) return;
  const notes = await r.json();
  const el = document.getElementById('notes-grid');
  if (!notes.length) {
    el.innerHTML = '<p style="color:var(--dim);font-style:italic;text-align:center;padding:2rem;grid-column:1/-1;">Nenhuma anotação ainda. Seja o primeiro!</p>';
    return;
  }
  el.innerHTML = notes.map(n => {
    const canDel = isMaster() || n.player.toLowerCase() === me.toLowerCase();
    return `<div class="note-card">
      ${canDel?`<button class="note-del" onclick="delNote('${n.id}')">✕</button>`:''}
      <div class="note-card-head">
        <span>${escapeHtml(n.player)}</span>
        <span class="note-card-time">${n.time}</span>
      </div>
      ${n.text?`<div class="note-card-text">${escapeHtml(n.text)}</div>`:''}
      ${n.image?`<img src="${n.image}" class="note-card-img" onclick="openLightbox('${n.image}')">`:''}
    </div>`;
  }).join('');
}

function pickNoteImage() {
  document.getElementById('note-img-input').click();
}

function noteImagePreview(e) {
  const f = e.target.files[0];
  if (!f) return;
  pendingNoteImage = f;
  const reader = new FileReader();
  reader.onload = ev => {
    const p = document.getElementById('notes-img-preview');
    p.src = ev.target.result;
    p.style.display = 'block';
  };
  reader.readAsDataURL(f);
}

async function postNote() {
  const text = document.getElementById('note-text').value.trim();
  if (!text && !pendingNoteImage) { showToast('Escreva algo ou anexe imagem', 'err'); return; }
  const fd = new FormData();
  fd.append('text', text);
  if (pendingNoteImage) fd.append('image', pendingNoteImage);
  const r = await fetch('/api/notes', { method:'POST', body: fd });
  if (r.ok) {
    document.getElementById('note-text').value = '';
    document.getElementById('notes-img-preview').style.display = 'none';
    document.getElementById('note-img-input').value = '';
    pendingNoteImage = null;
    loadNotes(); showToast('Postado!');
  } else showToast('Erro ao postar', 'err');
}

async function delNote(id) {
  if (!confirm('Remover anotação?')) return;
  await fetch('/api/notes/' + id, { method:'DELETE' });
  loadNotes();
}

// ═══════════════════════════════════════════════════════════════════════════
// CAPAS DE EPISÓDIO
// ═══════════════════════════════════════════════════════════════════════════
async function loadCapas() {
  const r = await fetch('/api/sessions');
  const sessions = await r.json();
  const el = document.getElementById('capas-grid');
  if (!sessions.length) {
    el.innerHTML = '<p style="color:var(--dim);font-style:italic;text-align:center;padding:2rem;grid-column:1/-1;">Nenhuma sessão criada ainda. O Mestre precisa criar uma sessão primeiro.</p>';
    return;
  }
  el.innerHTML = sessions.map(s => {
    const d = new Date(s.date+'T12:00:00');
    const dateStr = `${d.getDate()} ${MONTHS[d.getMonth()]} · ${s.time}`;
    return `<div class="capa-card">
      <div class="capa-img-wrap" ${s.cover?`onclick="openLightbox('${s.cover}')"`:''}>
        ${s.cover
          ? `<img src="${s.cover}?v=${Date.now()}" alt="">`
          : `<div class="capa-placeholder">
              <div class="capa-placeholder-icon">🎬</div>
              <div>Sem capa</div>
            </div>`
        }
      </div>
      <div class="capa-info">
        <div class="capa-title">${escapeHtml(s.title)}</div>
        <div class="capa-meta">${dateStr}${s.local?' · '+escapeHtml(s.local):''}</div>
      </div>
      ${isMaster()?`<div class="capa-actions">
        <input type="file" id="cover-input-${s.id}" accept="image/*" style="display:none;" onchange="uploadCover(event,'${s.id}')">
        <button class="btn btn-sm btn-gold" onclick="document.getElementById('cover-input-${s.id}').click()">${s.cover?'Trocar Capa':'Adicionar Capa'}</button>
      </div>`:''}
    </div>`;
  }).join('');
}

async function uploadCover(e, sid) {
  const f = e.target.files[0];
  if (!f) return;
  const fd = new FormData();
  fd.append('cover', f);
  const r = await fetch('/api/sessions/' + sid + '/cover', { method:'POST', body: fd });
  if (r.ok) { showToast('Capa atualizada!'); loadCapas(); }
  else showToast('Erro no upload', 'err');
  e.target.value = '';
}

// ═══════════════════════════════════════════════════════════════════════════
// LOGS (master only)
// ═══════════════════════════════════════════════════════════════════════════
async function loadLogs() {
  if (!isMaster()) return;
  const r = await fetch('/api/logs');
  if (!r.ok) return;
  const logs = await r.json();
  const el = document.getElementById('logs-list');
  if (!logs.length) {
    el.innerHTML = '<p style="color:var(--dim);font-style:italic;text-align:center;padding:2rem;">Nenhum registro ainda.</p>';
    return;
  }
  el.innerHTML = logs.map(l => `<div class="log-item">
    <div class="log-item-time">${l.time}<span class="lt-date">${l.date}</span></div>
    <div class="log-item-info">
      <div class="log-item-player">${escapeHtml(l.player)}</div>
      <div class="log-item-action">${escapeHtml(l.action)}${l.target?` <span style="color:var(--gold);">→ ${escapeHtml(l.target)}</span>`:''}</div>
      ${l.details?`<div class="log-item-details">${escapeHtml(l.details)}</div>`:''}
    </div>
    <div class="log-item-role lr-${l.role==='master'?'master':'player'}">${l.role==='master'?'Mestre':'Jog'}</div>
  </div>`).join('');
}

async function clearLogs() {
  if (!confirm('Limpar TODO o registro de logs?')) return;
  await fetch('/api/logs/clear', { method:'DELETE' });
  loadLogs();
  showToast('Logs limpos.');
}

// Auto-refresh logs every 5s when master is on logs tab
setInterval(() => {
  if (isMaster() && document.getElementById('page-logs')?.classList.contains('active')) {
    loadLogs();
  }
}, 5000);

// ═══════════════════════════════════════════════════════════════════════════
// LIGHTBOX
// ═══════════════════════════════════════════════════════════════════════════
function openLightbox(src) {
  const lb = document.getElementById('lightbox');
  document.getElementById('lightbox-img').src = src;
  lb.classList.add('open');
}
function closeLightbox() { document.getElementById('lightbox').classList.remove('open'); }

// ═══════════════════════════════════════════════════════════════════════════
// UTILS
// ═══════════════════════════════════════════════════════════════════════════
function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

let toastT;
function showToast(msg, type = 'ok') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast ' + type + ' show';
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 3000);
}

// ═══════════════════════════════════════════════════════════════════════════
// EVENTS
// ═══════════════════════════════════════════════════════════════════════════
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeCharModal(); closeAbModal(); closeCreateChar();
    closeVariantModal();
    cancelLoreEdit(); closeLightbox();
    document.querySelector('.ntab-drop')?.classList.remove('open');
  }
  if (e.key === 'Enter' && document.getElementById('auth-overlay').classList.contains('open')) {
    if (document.getElementById('master-pass-row').style.display !== 'none') loginAsMaster();
    else loginAs('player');
  }
});

window.addEventListener('click', e => {
  // Close dropdown when clicking outside
  if (!e.target.closest('.ntab-drop')) {
    document.querySelector('.ntab-drop')?.classList.remove('open');
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// THEME PICKER
// ═══════════════════════════════════════════════════════════════════════════
function renderThemePicker() {
  const grid = document.getElementById('theme-grid');
  if (!grid) return;
  grid.innerHTML = THEMES.map(t =>
    `<div class="theme-swatch ${t.id===myTheme?'active':''}" style="--sw:${t.color};background:${t.color};"
      onclick="pickTheme('${t.id}')" title="${t.name}">${t.name.slice(0,3)}</div>`
  ).join('');
}
function toggleThemePicker() {
  document.getElementById('theme-picker').classList.toggle('open');
}
async function pickTheme(t) {
  applyTheme(t);
  renderThemePicker();
  document.getElementById('theme-picker').classList.remove('open');
  await fetch('/api/auth/theme', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ theme: t })
  });
  showToast('Tema aplicado: ' + (THEMES.find(x => x.id === t)?.name || t));
}

// ═══════════════════════════════════════════════════════════════════════════
// NOTIFICATIONS (real-time bell)
// ═══════════════════════════════════════════════════════════════════════════
let _notifTimer = null;
function startNotificationPolling() {
  stopNotificationPolling();
  _notifTimer = setInterval(pollNotifications, 5000);
  pollNotifications();
}
function stopNotificationPolling() {
  if (_notifTimer) { clearInterval(_notifTimer); _notifTimer = null; }
}
async function pollNotifications() {
  if (!me) return;
  try {
    const r = await fetch('/api/notifications?since=' + lastNotifTimestamp);
    if (!r.ok) return;
    const items = await r.json();
    if (!items.length) return;
    items.reverse().forEach(n => {
      if (notifSeenIds.has(n.id)) return;
      notifSeenIds.add(n.id);
      // Não toca/anuncia o que eu mesmo gerei (a não ser conquistas)
      const isMine = (n.actor || '').toLowerCase() === (me || '').toLowerCase();
      if (n.kind === 'achievement') {
        // Achievement personalizada para mim → toast grande + som
        if (isMine) showAchievementToast(n);
      } else if (!isMine) {
        // Beep discreto e bumb counter
        playBellSound();
      }
      notifQueue.unshift(n);
      lastNotifTimestamp = Math.max(lastNotifTimestamp, n.timestamp);
    });
    notifQueue = notifQueue.slice(0, 30);
    renderNotifications();
  } catch (e) { /* silent */ }
}
function renderNotifications() {
  const list = document.getElementById('notif-list');
  const counter = document.getElementById('notif-count');
  // Count unread (open panel marks all read)
  const unread = notifQueue.filter(n => !n._read).length;
  if (unread > 0) { counter.textContent = unread; counter.classList.add('show'); }
  else counter.classList.remove('show');
  if (!list) return;
  if (!notifQueue.length) {
    list.innerHTML = '<div class="notif-empty">Sem notificações ainda…</div>'; return;
  }
  const ico = { dice:'🎲', edit:'✎', note:'✉', death:'⚰', soul:'⚝', achievement:'🏆', gallery:'🎨' };
  list.innerHTML = notifQueue.map(n =>
    `<div class="notif-item ${n._read?'':'is-new'}">
      <div class="notif-icon">${ico[n.kind]||'•'}</div>
      <div class="notif-text">${escapeHtml(n.text)}</div>
      <div class="notif-time">${escapeHtml(n.time)}</div>
    </div>`
  ).join('');
}
function toggleNotifPanel() {
  const w = document.getElementById('notif-wrap');
  w.classList.toggle('open');
  if (w.classList.contains('open')) {
    notifQueue.forEach(n => n._read = true);
    renderNotifications();
  }
}
function clearNotifications() {
  notifQueue = []; renderNotifications();
}

// ═══════════════════════════════════════════════════════════════════════════
// CRIT / FUMBLE FX (paranormal)
// ═══════════════════════════════════════════════════════════════════════════
function triggerCritFx() {
  const o = document.getElementById('fx-crit-overlay');
  o.classList.remove('show'); void o.offsetWidth; o.classList.add('show');
  document.body.classList.remove('fx-shaking'); void document.body.offsetWidth;
  document.body.classList.add('fx-shaking');
  playCritSound();
  setTimeout(() => { o.classList.remove('show'); document.body.classList.remove('fx-shaking'); }, 1500);
}
function triggerFumbleFx() {
  const o = document.getElementById('fx-fumble-overlay');
  o.classList.remove('show'); void o.offsetWidth; o.classList.add('show');
  document.body.classList.remove('fx-shaking'); void document.body.offsetWidth;
  document.body.classList.add('fx-shaking');
  playFumbleSound();
  setTimeout(() => { o.classList.remove('show'); document.body.classList.remove('fx-shaking'); }, 1500);
}

// ═══════════════════════════════════════════════════════════════════════════
// ACHIEVEMENTS
// ═══════════════════════════════════════════════════════════════════════════
async function loadAchievements() {
  if (!me) return;
  const r = await fetch('/api/achievements');
  const d = await r.json();
  document.getElementById('ach-unlocked-count').textContent = d.unlocked_count;
  document.getElementById('ach-total-count').textContent = d.total_count;
  const grid = document.getElementById('ach-grid');
  grid.innerHTML = d.achievements.map(a =>
    `<div class="ach-card ${a.unlocked?'unlocked':'locked'}">
      <div class="ach-icon-big">${a.icon}</div>
      <div class="ach-info">
        <div class="ach-title-big">${escapeHtml(a.title)}</div>
        <div class="ach-desc-big">${escapeHtml(a.desc)}${a.unlocked?'':' <span style="color:var(--blood2);">(bloqueado)</span>'}</div>
      </div>
    </div>`
  ).join('');
}
function showAchievementToast(notif) {
  const t = document.getElementById('ach-toast');
  // Texto vem como "icon name desbloqueou: Título"
  const iconMatch = (notif.text || '').match(/^(\S+)\s/);
  const titleMatch = (notif.text || '').match(/desbloqueou:\s*(.+)$/);
  document.getElementById('ach-toast-icon').textContent = iconMatch ? iconMatch[1] : '🏆';
  document.getElementById('ach-toast-title').textContent = titleMatch ? titleMatch[1] : (notif.target || 'Conquista');
  document.getElementById('ach-toast-desc').textContent = 'Veja em "Conquistas" no menu Outros';
  t.classList.add('show');
  playAchievementSound();
  setTimeout(() => t.classList.remove('show'), 5000);
}

// ═══════════════════════════════════════════════════════════════════════════
// GALLERY
// ═══════════════════════════════════════════════════════════════════════════
function toggleGalForm() {
  document.getElementById('gal-form').classList.toggle('open');
  // Populate char select
  const sel = document.getElementById('gal-char');
  if (sel.options.length <= 1) {
    fetch('/api/characters').then(r => r.json()).then(chars => {
      chars.forEach(c => {
        const o = document.createElement('option');
        o.value = c.id; o.textContent = c.name;
        sel.appendChild(o);
      });
    });
  }
}

async function loadGallery() {
  if (!me) return;
  document.getElementById('gal-add-btn').style.display = 'inline-block';
  // Fetch characters for filters
  const cr = await fetch('/api/characters');
  const chars = await cr.json();
  const filtersEl = document.getElementById('gal-filters');
  let filtersHtml = `<button class="gal-filter-btn ${galleryFilter===''?'active':''}" onclick="filterGallery('')">Todas</button>`;
  filtersHtml += `<button class="gal-filter-btn ${galleryFilter==='_general'?'active':''}" onclick="filterGallery('_general')">Geral</button>`;
  chars.forEach(c => {
    filtersHtml += `<button class="gal-filter-btn ${galleryFilter===c.id?'active':''}" onclick="filterGallery('${c.id}')">${escapeHtml(c.name)}</button>`;
  });
  filtersEl.innerHTML = filtersHtml;

  // Fetch items
  const url = (galleryFilter && galleryFilter !== '_general') ? `/api/gallery?character_id=${galleryFilter}` : '/api/gallery';
  const r = await fetch(url);
  let items = await r.json();
  if (galleryFilter === '_general') items = items.filter(i => !i.character_id);

  const grid = document.getElementById('gal-grid');
  if (!items.length) {
    grid.innerHTML = '<p style="color:var(--dim);font-style:italic;text-align:center;padding:2rem;grid-column:1/-1;">Galeria vazia. Seja o primeiro a postar!</p>';
    return;
  }
  grid.innerHTML = items.map(it => {
    const charName = it.character_id ? (chars.find(c => c.id === it.character_id)?.name || '—') : 'Geral';
    const canDel = isMaster() || (it.player||'').toLowerCase() === (me||'').toLowerCase();
    return `<div class="gal-card">
      ${canDel?`<button class="gal-del" onclick="event.stopPropagation();delGallery('${it.id}')">✕</button>`:''}
      <div class="gal-card-img" onclick="openLightbox('${it.image}')"><img src="${it.image}" alt=""></div>
      <div class="gal-info">
        <div class="gal-title">${escapeHtml(it.title)}</div>
        <div class="gal-meta">${escapeHtml(charName)} · ${escapeHtml(it.player||'?')} · ${escapeHtml(it.time||'')}</div>
        ${it.desc?`<div class="gal-desc">${escapeHtml(it.desc)}</div>`:''}
      </div>
    </div>`;
  }).join('');
}
function filterGallery(id) { galleryFilter = id; loadGallery(); }
async function postGallery() {
  const f = document.getElementById('gal-img').files[0];
  if (!f) { showToast('Selecione uma imagem', 'err'); return; }
  const fd = new FormData();
  fd.append('image', f);
  fd.append('title', document.getElementById('gal-title').value);
  fd.append('desc', document.getElementById('gal-desc').value);
  fd.append('character_id', document.getElementById('gal-char').value);
  const r = await fetch('/api/gallery', { method:'POST', body: fd });
  if (r.ok) {
    document.getElementById('gal-title').value = '';
    document.getElementById('gal-desc').value = '';
    document.getElementById('gal-img').value = '';
    toggleGalForm();
    loadGallery();
    showToast('Arte publicada!');
  } else showToast('Erro ao publicar', 'err');
}
async function delGallery(id) {
  if (!confirm('Remover esta arte?')) return;
  await fetch('/api/gallery/' + id, { method:'DELETE' });
  loadGallery();
}

// ═══════════════════════════════════════════════════════════════════════════
// STATS DASHBOARD (master)
// ═══════════════════════════════════════════════════════════════════════════
async function loadStats() {
  if (!isMaster()) return;
  const r = await fetch('/api/stats');
  if (!r.ok) return;
  const s = await r.json();
  const grid = document.getElementById('stats-grid');
  const cards = [
    ['🎲', s.total_dice_rolls || 0, 'Dados Rolados',     ''],
    ['✦',  s.total_crits || 0,      'Críticos',          'special'],
    ['✕',  s.total_fumbles || 0,    'Fumbles',           'danger'],
    ['📅', s.sessions_total || 0,   'Sessões',           ''],
    ['⚔',  s.creatures_defeated||0, 'Criaturas',         ''],
    ['⚰',  s.characters_fallen||0,  'Personagens Caídos','danger'],
    ['👤', s.characters_alive || 0, 'Vivos',             ''],
    ['⚝',  s.soul_switches || 0,    'Trocas de Alma',    'special'],
    ['🎨', s.gallery_total || 0,    'Itens da Galeria',  ''],
    ['✎',  s.notes_total || 0,      'Anotações',         ''],
    ['◉',  s.users_total || 0,      'Jogadores',         ''],
    ['⚝',  s.variants_total || 0,   'Almas Extras',      ''],
  ];
  grid.innerHTML = cards.map(([ic,n,l,cls]) =>
    `<div class="stat-card ${cls}">
      <div style="font-size:.8rem;color:var(--dim);">${ic}</div>
      <div class="stat-num">${n}</div>
      <div class="stat-lbl">${l}</div>
    </div>`
  ).join('');

  const tp = document.getElementById('top-players');
  if (!s.top_players || !s.top_players.length) {
    tp.innerHTML = '<div style="padding:1rem;color:var(--dim);font-style:italic;text-align:center;">Sem dados ainda.</div>';
  } else {
    tp.innerHTML = s.top_players.map((p,i) =>
      `<div class="tp-row">
        <div class="tp-rank">${i+1}</div>
        <div class="tp-name">${escapeHtml(p.name)}</div>
        <div class="tp-rolls">${p.rolls} rolls</div>
      </div>`
    ).join('');
  }
}
async function addCreature(d) {
  const r = await fetch('/api/stats/creatures', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ delta: d })
  });
  if (r.ok) loadStats();
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
  applyTheme('blood');
  initHeroScene();
  checkAuth();
  // Modal click-outside
  document.getElementById('char-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeCharModal(); });
  document.getElementById('ab-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeAbModal(); });
  document.getElementById('create-char-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeCreateChar(); });
  document.getElementById('create-variant-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeVariantModal(); });
  document.getElementById('auth-overlay').addEventListener('click', e => { if (e.target === e.currentTarget && me) closeAuth(); });
  // Close theme/notif when clicking outside
  document.addEventListener('click', e => {
    if (!e.target.closest('.theme-picker')) document.getElementById('theme-picker')?.classList.remove('open');
    if (!e.target.closest('.notif-wrap'))   document.getElementById('notif-wrap')?.classList.remove('open');
  });
});
