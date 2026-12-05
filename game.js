/* OPERAZIONE LUCIA - motor del juego: escenas, fisica, enemigos, jefe, HUD */
(function () {
  'use strict';
  const PT = window.PT;
  const A = PT.audio, r = PT.r, disc = PT.disc, text = PT.text;
  const W = 256, H = 224, T = 16, ROWS = 14;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  /* =============================================================== INPUT */
  const keys = {}, pressed = {};
  function pressKey(code) { if (!keys[code]) pressed[code] = true; keys[code] = true; A.init(); }
  function releaseKey(code) { keys[code] = false; }
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    pressKey(e.code);
  });
  window.addEventListener('keyup', e => releaseKey(e.code));
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  document.querySelectorAll('[data-key]').forEach(b => {
    const code = b.getAttribute('data-key');
    const dn = e => { e.preventDefault(); pressKey(code); b.classList.add('on'); };
    const up = e => { e.preventDefault(); releaseKey(code); b.classList.remove('on'); };
    b.addEventListener('pointerdown', dn);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  const down = (...c) => c.some(k => keys[k]);
  const hit = (...c) => c.some(k => pressed[k]);
  const JUMP = ['KeyZ', 'Space', 'ArrowUp', 'KeyW', 'KeyK'];
  const IN = {
    left: () => down('ArrowLeft', 'KeyA'),
    right: () => down('ArrowRight', 'KeyD'),
    down: () => down('ArrowDown', 'KeyS'),
    jumpHeld: () => down(...JUMP),
    jumpPress: () => hit(...JUMP),
    shootPress: () => hit('KeyX', 'KeyJ', 'KeyL'),
    start: () => hit('Enter', 'Space', 'KeyZ'),
    pause: () => hit('KeyP', 'Escape')
  };

  /* =============================================================== ESTADO */
  const G = {
    scene: 'title', t: 0, frame: 0, lives: 3, score: 0, coins: 0, ammo: 8, levelIdx: 0, L: null,
    taken: new Set(), checkpoint: null, bossActive: false, bossDead: false, bossT: 0, bossPos: null,
    shake: 0, slide: 0, chars: 0, prev: 'play'
  };
  let player = null, enemies = [], items = [], bullets = [], ebullets = [], parts = [], plats = [], tiles = null, lucia = null;
  const cam = { x: 0 };
  const titleTiles = PT.makeTiles(0);

  function setScene(s) { G.scene = s; G.t = 0; }

  /* ============================================================== FISICA */
  function tileAt(tx, ty) {
    const L = G.L;
    if (tx < 0 || tx >= L.w) return 1;
    if (ty < 0 || ty >= ROWS) return 0;
    return L.g[ty][tx];
  }
  const isSolid = id => id === 1 || id === 2 || id === 4;

  function moveX(e, dx) {
    e.x += dx; e.hitX = false;
    if (dx === 0) return;
    const y0 = Math.floor(e.y / T), y1 = Math.floor((e.y + e.h - 1) / T);
    const x0 = Math.floor(e.x / T), x1 = Math.floor((e.x + e.w - 1) / T);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++)
        if (isSolid(tileAt(tx, ty))) {
          if (dx > 0) e.x = tx * T - e.w; else e.x = (tx + 1) * T;
          e.hitX = true; return;
        }
  }

  function moveY(e, dy) {
    const prevBottom = e.y + e.h;
    e.y += dy; e.onGround = false;
    const x0 = Math.floor(e.x / T), x1 = Math.floor((e.x + e.w - 1) / T);
    const y0 = Math.floor(e.y / T), y1 = Math.floor((e.y + e.h - 1) / T);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        const id = tileAt(tx, ty);
        if (isSolid(id)) {
          if (dy > 0) { e.y = ty * T - e.h; e.onGround = true; }
          else if (dy < 0) { e.y = (ty + 1) * T; }
          e.vy = 0; return;
        }
        if (id === 5 && dy > 0 && !e.drop && prevBottom <= ty * T + 0.01) {
          e.y = ty * T - e.h; e.onGround = true; e.vy = 0; return;
        }
      }
  }

  function ridePlats(e, prevBottom) {
    if (e.vy < 0) return;
    for (const pl of plats) {
      if (e.x + e.w > pl.x + 1 && e.x < pl.x + pl.w - 1) {
        const b = e.y + e.h;
        if (b >= pl.y && prevBottom <= pl.y + 3) {
          e.y = pl.y - e.h; e.vy = 0; e.onGround = true; e.ride = pl; return;
        }
      }
    }
  }

  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }

  function onPlank(p) {
    const ty = Math.floor((p.y + p.h) / T);
    const a = tileAt(Math.floor((p.x + 2) / T), ty), b = tileAt(Math.floor((p.x + p.w - 3) / T), ty);
    return (a === 5 || b === 5) && !isSolid(a) && !isSolid(b);
  }

  /* =========================================================== PARTICULAS */
  function burst(x, y, col, n, sp) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * (sp || 2) + 0.3;
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 20 + (Math.random() * 20) | 0, col: col, sz: Math.random() < 0.4 ? 3 : 2 });
    }
  }

  /* ============================================================== NIVELES */
  function mkEnemy(s) {
    const e = { type: s.t, x: s.x * T, y: 0, vx: 0, vy: 0, dir: -1, t: (Math.random() * 60) | 0, hp: 1, alive: true, onGround: false, cd: 60, state: '', timer: 0, flash: 0, inv: 0, aim: 0, muz: 0 };
    switch (s.t) {
      case 'soldier': e.w = 10; e.h = 15; e.sp = 0.45; e.score = 100; break;
      case 'rifleman': e.w = 10; e.h = 15; e.hp = 2; e.score = 200; e.cd = 80; break;
      case 'dog': e.w = 14; e.h = 9; e.sp = 0.55; e.score = 100; break;
      case 'crow': e.w = 10; e.h = 8; e.score = 150; e.by = s.y * T; break;
      case 'boss': e.w = 22; e.h = 32; e.hp = 16; e.maxHp = 16; e.score = 5000; e.state = 'idle'; e.timer = 80; e.pat = 0; e.dir = -1; break;
    }
    e.y = s.t === 'crow' ? s.y * T : s.y * T - e.h;
    e.x += (T - e.w) / 2;
    return e;
  }

  function loadLevel(idx, respawn) {
    const L = PT.levels[idx]();
    G.L = L; G.levelIdx = idx;
    if (!respawn) { G.taken = new Set(); G.checkpoint = null; }
    tiles = PT.makeTiles(L.theme);
    const sp = G.checkpoint || L.start;
    player = { x: sp.x * T + 3, y: sp.y * T - 15, w: 10, h: 15, vx: 0, vy: 0, dir: 1, onGround: false, coy: 0, jb: 0, cd: 0, inv: 0, stun: 0, anim: 'idle', t: 0, ride: null, drop: 0, muzzle: 0, hp: 3, hitX: false };
    enemies = L.spawns.map(mkEnemy);
    items = [];
    L.items.forEach((it, i) => {
      const id = idx + ':' + i;
      if (!G.taken.has(id)) items.push({ t: it.t, x: it.x * T, y: it.y * T, id: id, ph: Math.random() * 6 });
    });
    bullets = []; ebullets = []; parts = [];
    plats = L.plats.map(p => Object.assign({}, p));
    lucia = null; G.bossActive = false; G.bossDead = false; G.bossT = 0; G.bossPos = null;
    G.ammo = Math.max(G.ammo, 8);
    updateCam(true);
    A.play(L.music);
    setScene('play');
  }

  function startLevelCard(i) { G.levelIdx = i; A.stop(); setScene('card'); }

  function newGame() { G.lives = 3; G.score = 0; G.coins = 0; G.ammo = 8; }

  /* ============================================================== JUGADOR */
  function damagePlayer(srcX) {
    const p = player;
    if (p.inv > 0 || G.scene !== 'play') return;
    p.hp--;
    A.sfx('hurt'); G.shake = 6;
    if (p.hp <= 0) { killPlayer(); return; }
    p.inv = 110; p.stun = 14; p.vy = -3.2;
    p.vx = ((p.x + p.w / 2) < srcX ? -1 : 1) * 2.2;
  }

  function killPlayer() {
    if (G.scene !== 'play') return;
    player.hp = 0; player.vy = -5; player.vx = 0;
    A.stop(); A.sfx('die');
    setScene('dead');
  }

  function updatePlayer() {
    const p = player, L = G.L;
    if (p.ride) { moveX(p, p.ride.dx); p.y = p.ride.y - p.h; p.ride = null; }
    if (p.inv > 0) p.inv--;
    if (p.stun > 0) p.stun--;
    if (p.cd > 0) p.cd--;
    if (p.muzzle > 0) p.muzzle--;
    if (p.drop > 0) p.drop--;

    let ax = 0;
    if (p.stun <= 0) { if (IN.left()) ax--; if (IN.right()) ax++; }
    if (ax) { p.dir = ax; p.vx = approach(p.vx, ax * 1.25, p.onGround ? 0.18 : 0.11); }
    else p.vx = approach(p.vx, 0, p.onGround ? 0.25 : 0.04);

    if (IN.jumpPress() && p.stun <= 0) p.jb = 7;
    if (p.jb > 0) p.jb--;
    if (p.onGround) p.coy = 6; else if (p.coy > 0) p.coy--;
    if (p.jb > 0 && p.coy > 0) {
      if (IN.down() && onPlank(p)) { p.drop = 12; p.y += 2; p.jb = 0; p.coy = 0; }
      else { p.vy = -6.5; p.jb = 0; p.coy = 0; A.sfx('jump'); }
    }
    if (!IN.jumpHeld() && p.vy < -2.6 && p.stun <= 0) p.vy = -2.6;
    p.vy = Math.min(7.5, p.vy + 0.34);

    if (IN.shootPress() && p.stun <= 0) {
      if (G.ammo > 0 && p.cd <= 0) {
        G.ammo--; p.cd = 14; p.muzzle = 4;
        bullets.push({ x: p.x + 5 + p.dir * 11 - (p.dir < 0 ? 4 : 0), y: p.y + 7, vx: p.dir * 4.2, life: 70 });
        A.sfx('shoot');
      } else if (G.ammo <= 0) A.sfx('empty');
    }

    moveX(p, p.vx);
    if (p.hitX) p.vx = 0;
    const prevBottom = p.y + p.h;
    moveY(p, p.vy);
    ridePlats(p, prevBottom);

    p.t += Math.abs(p.vx) * 1.7 + 0.1;
    p.anim = !p.onGround ? 'jump' : (Math.abs(p.vx) > 0.25 ? 'walk' : 'idle');

    // pinchos
    const x0 = Math.floor((p.x + 1) / T), x1 = Math.floor((p.x + p.w - 2) / T);
    const y0 = Math.floor((p.y + p.h - 4) / T), y1 = Math.floor((p.y + p.h - 1) / T);
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++)
        if (tileAt(tx, ty) === 3 && p.y + p.h > ty * T + 9) damagePlayer(p.x + p.w / 2 - p.dir * 6);
    if (G.scene !== 'play') return;
    if (p.y > ROWS * T + 8) { killPlayer(); return; }

    // checkpoints
    for (const ck of L.checks) {
      const box = { x: ck.x * T, y: ck.y * T - 32, w: 16, h: 32 };
      if (overlap(p, box) && (!G.checkpoint || G.checkpoint.x < ck.x)) {
        G.checkpoint = { x: ck.x, y: ck.y };
        A.sfx('check'); burst(ck.x * T + 6, ck.y * T - 28, '#ffe060', 10, 1.5);
      }
    }
    // meta
    if (L.goal) {
      const box = { x: L.goal.x * T, y: L.goal.y * T - 32, w: 16, h: 32 };
      if (overlap(p, box)) completeLevel();
    }
  }

  function completeLevel() {
    A.stop(); A.jingle('clear');
    G.score += 500;
    setScene('levelclear');
  }

  /* ============================================================== ENEMIGOS */
  function hurtEnemy(e, dmg) {
    if (!e.alive) return;
    if (e.type === 'boss') {
      if (e.inv > 0) return;
      e.inv = 45; e.flash = 45; G.shake = 5;
    } else e.flash = 6;
    e.hp -= dmg;
    A.sfx('hit');
    burst(e.x + e.w / 2, e.y + e.h / 2, '#ffe0a0', 5, 1.5);
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    e.alive = false;
    G.score += e.score;
    burst(e.x + e.w / 2, e.y + e.h / 2, e.type === 'crow' ? '#303040' : '#c8d0a0', 14, 2.6);
    if (e.type === 'boss') {
      G.bossDead = true; G.bossT = 0; G.bossPos = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
      A.stop(); A.sfx('boom'); G.shake = 30;
      ebullets = [];
      enemies.forEach(o => { if (o !== e) o.alive = false; });
      return;
    }
    if ((e.type === 'soldier' || e.type === 'rifleman') && Math.random() < 0.3)
      items.push({ t: 'ammo', x: e.x - 3, y: e.y + e.h - 16, id: null, ph: 0 });
    else if (Math.random() < 0.25)
      items.push({ t: 'coin', x: e.x, y: e.y + e.h - 16, id: null, ph: 0 });
  }

  function walker(e, p) {
    let sp = e.sp;
    if (e.type === 'dog') {
      const dx = p.x - e.x, dy = Math.abs((p.y + p.h) - (e.y + e.h));
      if (Math.abs(dx) < 100 && dy < 24) {
        if (e.state !== 'charge') { e.state = 'charge'; A.sfx('bark'); }
        e.dir = dx > 0 ? 1 : -1; sp = 1.7;
      } else if (e.state === 'charge' && Math.abs(dx) > 130) e.state = '';
    }
    e.vy = Math.min(7, e.vy + 0.34);
    moveX(e, e.dir * sp);
    if (e.hitX) { e.dir *= -1; e.state = ''; }
    moveY(e, e.vy);
    if (e.onGround && e.state !== 'charge') {
      const fx = e.dir > 0 ? e.x + e.w + 1 : e.x - 2;
      const id = tileAt(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T));
      if (!(isSolid(id) || id === 5)) e.dir *= -1;
    }
    if (e.y > ROWS * T + 40) e.alive = false;
  }

  function enemyFire(e, vx, dy) {
    ebullets.push({ x: e.x + (e.dir > 0 ? e.w : -4), y: e.y + dy, vx: vx, vy: 0, life: 200 });
  }

  function bossAI(e, p) {
    if (e.inv > 0) e.inv--;
    e.vy = Math.min(8, e.vy + 0.34);
    const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
    const face = dx > 0 ? 1 : -1;
    const enr = e.hp <= e.maxHp / 2;
    e.timer--;
    switch (e.state) {
      case 'idle':
        e.dir = face;
        if (e.timer <= 0) {
          const seq = ['walk', 'shoot', 'jump', 'charge', 'shoot', 'walk', 'charge'];
          e.state = seq[e.pat++ % seq.length];
          e.timer = { walk: 70, shoot: 100, jump: 200, charge: 85 }[e.state];
          e.sub = 0; e.air = 0;
        }
        break;
      case 'walk':
        e.dir = face; moveX(e, face * (enr ? 0.95 : 0.65));
        if (e.timer <= 0) { e.state = 'idle'; e.timer = enr ? 20 : 40; }
        break;
      case 'shoot':
        e.dir = face;
        if (e.timer === 80 || e.timer === 55 || e.timer === 30) { enemyFire(e, e.dir * (enr ? 2.7 : 2.1), 22); A.sfx('rifle'); e.muz = 6; }
        if (e.timer <= 0) { e.state = 'idle'; e.timer = enr ? 20 : 45; }
        break;
      case 'jump':
        if (e.sub === 0) { e.vy = -7.6; e.vx = face * (enr ? 2.1 : 1.6); e.sub = 1; e.air = 0; e.dir = face; }
        e.air++;
        moveX(e, e.vx); if (e.hitX) e.vx = 0;
        if (e.sub === 1 && e.onGround && e.air > 6) { e.state = 'idle'; e.timer = 40; e.vx = 0; G.shake = 8; A.sfx('boom'); }
        break;
      case 'charge':
        if (e.timer > 45) { e.dir = face; e.flash = 2; }
        else {
          moveX(e, e.dir * (enr ? 3.1 : 2.5));
          if (e.hitX) { e.state = 'idle'; e.timer = 55; G.shake = 8; A.sfx('boom'); }
        }
        if (e.timer <= 0) { e.state = 'idle'; e.timer = 30; }
        break;
    }
    moveY(e, e.vy);
    if (e.muz > 0) e.muz--;
  }

  function updateEnemies() {
    const p = player;
    for (const e of enemies) {
      if (!e.alive) continue;
      e.t++;
      if (e.flash > 0) e.flash--;
      if (e.type !== 'boss' && (e.x < cam.x - 90 || e.x > cam.x + W + 90)) continue;
      switch (e.type) {
        case 'soldier': case 'dog': walker(e, p); break;
        case 'crow': {
          const dx = p.x - e.x;
          if (Math.abs(dx) < 130) { e.x += Math.sign(dx) * 0.55; e.dir = dx > 0 ? 1 : -1; if (Math.abs(dx) < 90) e.by += Math.sign((p.y + 2) - e.by) * 0.3; }
          else e.x += e.dir * 0.2;
          e.by = Math.max(24, Math.min(150, e.by));
          e.y = e.by + Math.sin(e.t * 0.07) * 12;
          break;
        }
        case 'rifleman': {
          e.vy = Math.min(7, e.vy + 0.34); moveY(e, e.vy);
          const dx = p.x - e.x, dy = (p.y + p.h) - (e.y + e.h);
          e.dir = dx > 0 ? 1 : -1;
          if (e.cd > 0) e.cd--;
          if (Math.abs(dx) < 170 && Math.abs(dy) < 70 && e.cd <= 0) { e.cd = 120; e.aim = 14; }
          if (e.aim > 0) { e.aim--; if (e.aim === 0) { enemyFire(e, e.dir * 1.9, 7); A.sfx('rifle'); e.muz = 6; } }
          if (e.muz > 0) e.muz--;
          break;
        }
        case 'boss': if (G.bossActive) bossAI(e, p); break;
      }
    }
    // contacto con el jugador
    if (G.scene !== 'play') return;
    for (const e of enemies) {
      if (!e.alive || G.scene !== 'play') continue;
      if (p.x + p.w > e.x + 1 && p.x < e.x + e.w - 1 && p.y + p.h > e.y + 1 && p.y < e.y + e.h - 1) {
        const stomp = p.vy > 0.3 && (p.y + p.h) - e.y < (e.type === 'boss' ? 14 : 9);
        if (stomp) {
          hurtEnemy(e, e.type === 'boss' ? 2 : 99);
          A.sfx('stomp');
          p.vy = IN.jumpHeld() ? -6.2 : -4.2;
          if (e.type === 'boss') p.y = e.y - p.h - 1;
        } else damagePlayer(e.x + e.w / 2);
      }
    }
  }

  function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx; b.life--;
      let dead = b.life <= 0 || isSolid(tileAt(Math.floor((b.x + 2) / T), Math.floor((b.y + 1) / T)));
      if (dead && b.life > 0) burst(b.x, b.y, '#ffe060', 3, 1);
      if (!dead) {
        const bb = { x: b.x, y: b.y, w: 4, h: 2 };
        for (const e of enemies) {
          if (e.alive && overlap(bb, e)) { hurtEnemy(e, 1); dead = true; break; }
        }
      }
      if (dead) bullets.splice(i, 1);
    }
    for (let i = ebullets.length - 1; i >= 0; i--) {
      const b = ebullets[i];
      b.x += b.vx; b.y += b.vy; b.life--;
      let dead = b.life <= 0 || isSolid(tileAt(Math.floor((b.x + 2) / T), Math.floor((b.y + 1) / T)));
      if (!dead && overlap({ x: b.x, y: b.y, w: 4, h: 3 }, player)) { damagePlayer(b.x); dead = true; }
      if (dead) ebullets.splice(i, 1);
    }
  }

  function collect(it) {
    switch (it.t) {
      case 'coin': G.coins++; G.score += 10; A.sfx('coin'); if (G.coins % 50 === 0) { G.lives++; A.sfx('life'); } break;
      case 'ammo': G.ammo = Math.min(40, G.ammo + 6); A.sfx('pickup'); break;
      case 'wine': if (player.hp < 3) player.hp++; else G.score += 200; A.sfx('pickup'); break;
    }
    if (it.id) G.taken.add(it.id);
  }

  function updateItems() {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (overlap(player, { x: it.x + 2, y: it.y + 2, w: 12, h: 12 })) { collect(it); items.splice(i, 1); }
    }
  }

  function updateParts() {
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.x += q.vx; q.y += q.vy; q.vy += 0.12; q.life--;
      if (q.life <= 0) parts.splice(i, 1);
    }
  }

  function updatePlats() {
    for (const p of plats) {
      const ox = p.x, oy = p.y;
      if (p.ax === 'x') {
        p.x += p.sp * p.dir;
        if (p.x >= p.max) { p.x = p.max; p.dir = -1; } else if (p.x <= p.min) { p.x = p.min; p.dir = 1; }
      } else {
        p.y += p.sp * p.dir;
        if (p.y >= p.max) { p.y = p.max; p.dir = -1; } else if (p.y <= p.min) { p.y = p.min; p.dir = 1; }
      }
      p.dx = p.x - ox; p.dy = p.y - oy;
    }
  }

  function updateCam(snap) {
    const L = G.L;
    const target = Math.max(0, Math.min(L.w * T - W, player.x + 5 - W / 2 + player.dir * 18));
    cam.x = snap ? target : cam.x + (target - cam.x) * 0.12;
    cam.x = Math.max(0, Math.min(L.w * T - W, cam.x));
  }

  function updateBossFlow() {
    const L = G.L;
    if (L.boss && !G.bossActive && !G.bossDead && player.x > (L.arenaX + 2) * T) {
      for (let ty = 1; ty <= 10; ty++) L.set(L.arenaX - 1, ty, 2);
      enemies.push(mkEnemy({ t: 'boss', x: L.boss.x, y: L.boss.y }));
      G.bossActive = true;
      A.play('boss'); A.sfx('boom'); G.shake = 14;
    }
    if (G.bossDead) {
      G.bossT++;
      if (G.bossT < 70 && G.bossT % 6 === 0) {
        burst(G.bossPos.x + (Math.random() - 0.5) * 30, G.bossPos.y + (Math.random() - 0.5) * 30, Math.random() < 0.5 ? '#ff9030' : '#ffe060', 10, 3);
        A.sfx('boom');
      }
      if (G.bossT === 90) A.jingle('victory');
      if (G.bossT === 150 && !lucia) { lucia = { x: (L.w - 4) * T + 3, y: 11 * T - 15, w: 10, h: 15 }; A.sfx('pickup'); }
      if (lucia && overlap(player, lucia)) startEnding();
    }
  }

  function updatePlay() {
    if (IN.pause()) { setScene('paused'); return; }
    updatePlats();
    updatePlayer();
    if (G.scene !== 'play') return;
    updateEnemies();
    if (G.scene !== 'play') return;
    updateBullets();
    updateItems();
    updateBossFlow();
    updateParts();
    updateCam(false);
    if (G.shake > 0) G.shake--;
  }

  /* ================================================================ HUD */
  function hud(c) {
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 0, W, 16);
    for (let i = 0; i < 3; i++) PT.heart(c, 6 + i * 10, 5, i < player.hp ? '#ee3333' : '#4a2424');
    text(c, 'VIDAS ' + G.lives, 40, 5, '#ffffff');
    r(c, 92, 5, 3, 6, '#e8c040'); r(c, 92, 5, 3, 2, '#b08030');
    text(c, 'X' + G.ammo, 99, 5, G.ammo > 0 ? '#ffffff' : '#ff6060');
    r(c, 128, 6, 5, 5, '#e8b820');
    text(c, 'X' + String(G.coins).padStart(2, '0'), 137, 5, '#ffe080');
    text(c, String(G.score).padStart(6, '0'), 250, 5, '#ffffff', { align: 'right' });
    if (A.isMuted()) text(c, 'SIN SONIDO', 250, 18, '#aaaaaa', { align: 'right' });
    if (G.bossActive && !G.bossDead) {
      const b = enemies.find(e => e.type === 'boss');
      if (b) {
        text(c, 'CORONEL SCARPA', 128, 20, '#ff8080', { align: 'center' });
        r(c, 60, 29, 136, 7, '#000000'); r(c, 61, 30, 134, 5, '#401010');
        r(c, 61, 30, Math.max(0, Math.round(134 * b.hp / b.maxHp)), 5, '#e83030');
      }
    }
  }

  /* ============================================================== DIBUJO */
  function drawTile(c, id, tx, ty, dx, dy) {
    switch (id) {
      case 1: {
        const above = tileAt(tx, ty - 1);
        c.drawImage(isSolid(above) ? tiles.dirt[(tx * 3 + ty * 7) % 3] : tiles.top, dx, dy);
        break;
      }
      case 2: c.drawImage(tiles.brick, dx, dy); break;
      case 3: c.drawImage(tiles.spike, dx, dy); break;
      case 4: c.drawImage(tiles.crate, dx, dy); break;
      case 5: c.drawImage(tiles.plank, dx, dy); break;
    }
  }

  function renderPlay(c) {
    const L = G.L, cx = Math.round(cam.x), p = player;
    c.save();
    if (G.shake > 0) c.translate(((Math.random() * 2 - 1) * Math.min(3, G.shake)) | 0, ((Math.random() * 2 - 1) * Math.min(3, G.shake)) | 0);
    PT.drawBG(c, L.theme, cx, G.frame);
    const x0 = Math.floor(cx / T), x1 = Math.min(L.w - 1, x0 + 17);
    for (let ty = 0; ty < ROWS; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        const id = L.g[ty][tx];
        if (id) drawTile(c, id, tx, ty, tx * T - cx, ty * T);
      }
    for (const pl of plats) PT.drawPlat(c, Math.round(pl.x) - cx, Math.round(pl.y));
    for (const ck of L.checks) PT.drawCheck(c, ck.x * T - cx + 4, ck.y * T, !!(G.checkpoint && ck.x <= G.checkpoint.x), G.frame);
    if (L.goal) PT.drawGoal(c, L.goal.x * T - cx, L.goal.y * T, G.frame);
    for (const it of items) PT.drawItem(c, it.t, it.x - cx, it.y, G.frame, it.ph);
    if (lucia) {
      PT.drawLucia(c, lucia.x - cx - 0, lucia.y, -1, G.frame, true);
      PT.heart(c, lucia.x - cx + 1, lucia.y - 12 - Math.round(Math.abs(Math.sin(G.frame * 0.1)) * 3), '#ff4466');
    }
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.flash > 0 && (G.frame >> 1) & 1) continue;
      const ex = Math.round(e.x) - cx, ey = Math.round(e.y);
      if (ex < -40 || ex > W + 40) continue;
      switch (e.type) {
        case 'soldier': PT.person(c, 'soldier', ex - 1, ey - 1, e.dir, 'walk', e.t * 1.2); break;
        case 'rifleman':
          PT.person(c, 'rifleman', ex - 1, ey - 1, e.dir, 'idle', e.t);
          if (e.muz > 0) r(c, ex + 5 + e.dir * 13 - 1, ey + 6, 3, 3, '#fff2a0');
          break;
        case 'dog': PT.drawDog(c, ex, ey, e.dir, e.t, e.state === 'charge'); break;
        case 'crow': PT.drawCrow(c, ex, ey, e.dir, e.t); break;
        case 'boss':
          PT.person(c, 'boss', ex - 1, ey, e.dir, e.state === 'walk' || (e.state === 'charge' && e.timer <= 45) ? 'walk' : (e.onGround ? 'idle' : 'jump'), e.t * 1.4, 2);
          if (e.muz > 0) r(c, ex + 11 + e.dir * 22 - 2, ey + 18, 5, 4, '#fff2a0');
          break;
      }
    }
    if (!(p.inv > 0 && (G.frame >> 2) & 1) || G.scene === 'dead') {
      PT.person(c, 'marco', Math.round(p.x) - cx - 1, Math.round(p.y) - 1, p.dir, p.anim, p.t, 1);
      if (p.muzzle > 0) r(c, Math.round(p.x) - cx + 5 + p.dir * 11 - 1, Math.round(p.y) + 7, 3, 3, '#fff2a0');
    }
    for (const b of bullets) { r(c, Math.round(b.x) - cx, Math.round(b.y), 4, 2, '#ffe060'); r(c, Math.round(b.x) - cx + (b.vx > 0 ? -2 : 4), Math.round(b.y), 2, 2, '#c08020'); }
    for (const b of ebullets) r(c, Math.round(b.x) - cx, Math.round(b.y), 4, 3, '#ff6a40');
    for (const q of parts) r(c, Math.round(q.x) - cx, Math.round(q.y), q.sz, q.sz, q.col);
    c.restore();
    hud(c);
  }

  function box(c, x, y, w, h) {
    r(c, x, y, w, h, '#101a58'); r(c, x, y, w, (h / 2) | 0, '#18267a');
    r(c, x, y, w, 2, '#f0f0ff'); r(c, x, y + h - 2, w, 2, '#f0f0ff');
    r(c, x, y, 2, h, '#f0f0ff'); r(c, x + w - 2, y, 2, h, '#f0f0ff');
    r(c, x + 2, y + 2, w - 4, 1, '#6a88e0'); r(c, x + 2, y + h - 3, w - 4, 1, '#6a88e0');
    r(c, x + 2, y + 2, 1, h - 4, '#6a88e0'); r(c, x + w - 3, y + 2, 1, h - 4, '#6a88e0');
  }

  function strip(c, tl, off, y) {
    const o = Math.floor(off) % 16;
    for (let x = -o; x < W; x += 16) {
      c.drawImage(tl.top, x, y);
      for (let k = 1; k <= 3; k++) c.drawImage(tl.dirt[(((x + o) >> 4) + k) % 3], x, y + k * 16);
    }
  }

  /* ---------- ilustraciones de la presentacion y el final ---------- */
  function artFarm(c, t, drawing) {
    PT.drawBG(c, 0, 0, t);
    r(c, 0, 176, W, 48, '#4a7a34'); r(c, 0, 176, W, 3, '#6ab848');
    for (let x = 6; x < 150; x += 9) { r(c, x, 170, 5, 6, '#2f6a26'); r(c, x + 1, 168, 3, 2, '#58a038'); }
    r(c, 170, 136, 62, 40, '#e8cc9c'); r(c, 224, 136, 8, 40, '#c8a878');
    r(c, 164, 128, 74, 8, '#b4482e'); r(c, 170, 120, 62, 8, '#c85a38'); r(c, 180, 112, 42, 8, '#d86a44');
    r(c, 214, 100, 8, 14, '#9a5a40');
    r(c, 196, 150, 12, 26, '#6a3a20'); r(c, 198, 164, 2, 2, '#e8c040');
    r(c, 178, 146, 10, 10, '#4a3030'); r(c, 214, 146, 10, 10, '#4a3030');
    r(c, 177, 145, 12, 1, '#7a4a30'); r(c, 213, 145, 12, 1, '#7a4a30');
    PT.person(c, 'marcoP', 92, 160, 1, 'idle', t, 1);
    PT.drawLucia(c, 116, 161, -1, t, !!drawing);
    if (drawing) {
      r(c, 107, 163, 8, 7, '#fff8e0'); r(c, 109, 165, 2, 2, '#f8c020'); r(c, 112, 168, 2, 1, '#8a5a30');
    }
  }

  function artTruck(c, t) {
    PT.drawBG(c, 1, 0, t);
    r(c, 0, 176, W, 48, '#161626');
    // camion militar
    r(c, 150, 134, 80, 10, '#3a4034');
    r(c, 150, 144, 56, 32, '#2a3028');
    r(c, 128, 150, 24, 26, '#323a30'); r(c, 132, 154, 12, 8, '#8aa0b8');
    r(c, 120, 168, 8, 8, '#555');
    disc(c, 138, 176, 8, '#101010'); disc(c, 168, 176, 8, '#101010'); disc(c, 214, 176, 8, '#101010');
    c.fillStyle = 'rgba(255,240,150,0.25)';
    c.beginPath(); c.moveTo(122, 170); c.lineTo(10, 140); c.lineTo(10, 200); c.closePath(); c.fill();
    // soldados y Lucia
    PT.person(c, 'soldier', 186, 160, -1, 'idle', t);
    PT.person(c, 'soldier', 204, 160, -1, 'idle', t);
    PT.drawLucia(c, 176, 147, -1, t, false);
    // Marco
    PT.person(c, 'marcoP', 36, 160, 1, 'idle', t);
    r(c, 46, 168, 8, 2, '#f0b890');
    if ((t % 40) < 20) r(c, 0, 0, W, 224, 'rgba(210,0,0,0.12)');
  }

  function artNote(c, t) {
    r(c, 0, 0, W, 224, '#17120e');
    for (let x = 0; x < W; x += 24) r(c, x, 0, 1, 130, '#201810');
    r(c, 0, 112, W, 80, '#5a3a1a'); r(c, 0, 112, W, 3, '#8a5a30');
    for (let x = 10; x < W; x += 36) r(c, x, 130, 22, 1, '#4a2e14');
    r(c, 72, 100, 100, 60, '#e8dcb8'); r(c, 72, 100, 100, 2, '#fff4d8');
    for (let i = 0; i < 5; i++) r(c, 82, 112 + i * 8, 78 - (i % 2) * 18, 1, '#6a5a3a');
    disc(c, 150, 150, 5, '#a02020');
    const f = Math.floor(Math.sin(t * 0.3) * 2);
    r(c, 204, 96, 6, 28, '#f0e8c8'); r(c, 204, 96, 6, 2, '#d8d0b0');
    r(c, 205, 86 - f, 4, 10 + f, '#f8a020'); r(c, 206, 90 - f, 2, 5 + f, '#ffe870');
    c.globalAlpha = 0.14; disc(c, 207, 92, 40, '#f8c050'); c.globalAlpha = 1;
  }

  function artVow(c, t) {
    PT.drawBG(c, 0, 20, t);
    r(c, 0, 176, W, 48, '#3a5a2c'); r(c, 0, 176, W, 3, '#58a038');
    PT.person(c, 'marco', 100, 144, 1, 'idle', t, 2);
  }

  function artCell(c, t) {
    PT.drawBG(c, 2, 0, t);
    r(c, 0, 176, W, 48, '#3e3e4c'); r(c, 0, 176, W, 3, '#6a6a7e');
    for (let x = 0; x < W; x += 16) r(c, x, 192, 1, 32, '#2c2c38');
    // barrotes abiertos
    for (let i = 0; i < 3; i++) r(c, 30 + i * 12, 100, 3, 76, '#4a4a58');
    PT.person(c, 'marcoP', 108, 160, 1, 'idle', t);
    PT.drawLucia(c, 124, 161, -1, t, true);
    for (let i = 0; i < 3; i++) PT.heart(c, 112 + i * 9, 130 - ((t / 2 + i * 20) % 40) | 0, '#ff4466');
  }

  function artFree(c, t) {
    PT.drawBG(c, 0, t * 0.6, t);
    strip(c, titleTiles, t * 0.6, 176);
    PT.person(c, 'marcoP', 104, 160, 1, 'walk', t);
    PT.drawLucia(c, 120, 161, 1, t, false);
    r(c, 114, 168, 6, 2, '#f0b890');
  }

  const INTRO = [
    { art: artFarm, who: '', text: 'TOSCANA, SEPTIEMBRE DE 1943. Italia arde en la guerra, pero en la villa Bellini, entre viñedos dorados, todavía hay paz.' },
    { art: (c, t) => artFarm(c, t, true), who: 'LUCIA', text: '¡Papá, mira! Dibujé nuestra casa con el sol detrás de las colinas. ¿Te gusta?' },
    { art: (c, t) => artFarm(c, t, true), who: 'MARCO', text: 'Es hermosa, mi pequeña. Mientras tengamos las vides y este sol, no nos falta nada.' },
    { art: artTruck, who: '', text: 'Pero esa noche, los hombres del Coronel Scarpa irrumpieron en la villa con camiones y reflectores...' },
    { art: artTruck, who: 'LUCIA', text: '¡¡PAPÁÁÁ!!' },
    { art: artNote, who: '', text: 'Sobre la mesa dejaron una nota: "Quiero las llaves de la bodega Bellini. Ven solo al Castello di Ferro, o no volverás a ver a tu hija. Col. Scarpa."' },
    { art: artVow, who: 'MARCO', text: 'Tomaré mi viejo revólver y mi boina. Cruzaré el pueblo, la estación y el castillo entero. Nadie me quitará a mi hija.' }
  ];

  const END = [
    { art: artCell, who: 'MARCO', text: '¡Lucia! ¿Estás bien? Perdóname por tardar tanto.' },
    { art: artCell, who: 'LUCIA', text: '¡Papá! Sabía que vendrías por mí. ¡Eres el hombre más valiente de toda Italia!' },
    { art: artFree, who: '', text: 'Sin su coronel, los soldados huyeron al amanecer y el pueblo pudo respirar de nuevo.' },
    { art: artFree, who: '', text: 'Padre e hija volvieron a casa entre los viñedos. Y esa noche, Lucia dibujó un sol nuevo, más grande que nunca.' }
  ];

  function renderDialog(c, slide) {
    c.save();
    c.beginPath(); c.rect(0, 0, W, 148); c.clip();
    c.translate(0, -40);
    slide.art(c, G.frame);
    c.restore();
    box(c, 4, 150, 248, 70);
    let y = 158;
    if (slide.who) { text(c, slide.who, 14, y, '#f8d048'); y += 12; }
    const lines = PT.wrap(slide.text, 37);
    let n = Math.floor(G.chars);
    for (const ln of lines) {
      text(c, ln.slice(0, Math.max(0, n)), 14, y, '#ffffff');
      n -= ln.length + 1; y += 10;
      if (n <= 0) break;
    }
    if (G.chars >= slide.text.length && ((G.frame >> 4) & 1)) text(c, '>', 238, 207, '#f8d048');
  }

  function dialogStep(list, onDone, skipKey) {
    const s = list[G.slide];
    const before = Math.floor(G.chars);
    G.chars += 0.8;
    if (Math.floor(G.chars) > before && Math.floor(G.chars) % 3 === 0 && G.chars < s.text.length) A.sfx('blip');
    if (skipKey && hit('Escape')) { onDone(); return; }
    if (IN.start() || hit('KeyX')) {
      if (G.chars < s.text.length) G.chars = s.text.length;
      else { G.slide++; G.chars = 0; A.sfx('select'); if (G.slide >= list.length) onDone(); }
    }
  }

  function startEnding() {
    A.stop(); A.play('ending');
    G.slide = 0; G.chars = 0;
    setScene('ending');
  }

  /* ============================================================== ESCENAS */
  function renderTitle(c) {
    PT.drawBG(c, 0, G.t * 0.5, G.frame);
    strip(c, titleTiles, G.t * 0.5, 176);
    PT.person(c, 'marcoP', 110, 160, 1, 'walk', G.t);
    PT.drawLucia(c, 128, 161, 1, G.t, false);
    r(c, 122, 168, 6, 2, '#f0b890');
    text(c, 'OPERAZIONE', 128, 22, '#f8d048', { align: 'center', scale: 3 });
    text(c, 'LUCIA', 128, 52, '#ffffff', { align: 'center', scale: 4 });
    r(c, 78, 86, 33, 3, '#20a040'); r(c, 111, 86, 34, 3, '#f4f4f4'); r(c, 145, 86, 33, 3, '#d02030');
    text(c, 'ITALIA 1943 - UNA AVENTURA DE 8 BITS', 128, 96, '#ffe8b0', { align: 'center' });
    if ((G.t >> 5) % 2 === 0) text(c, 'PRESIONA ENTER', 128, 122, '#ffffff', { align: 'center', scale: 2 });
    text(c, 'FLECHAS: MOVER   Z: SALTAR   X: DISPARAR', 128, 196, '#ffffff', { align: 'center' });
    text(c, 'P: PAUSA    M: SONIDO', 128, 208, '#c0c0e0', { align: 'center' });
  }

  const cardCache = {};
  function cardMeta(i) {
    if (!cardCache[i]) { const L = PT.levels[i](); cardCache[i] = { num: L.num, name: L.name, sub: L.sub }; }
    return cardCache[i];
  }

  function renderCard(c) {
    const L = cardMeta(G.levelIdx);
    r(c, 0, 0, W, H, '#000');
    text(c, 'NIVEL ' + L.num, 128, 62, '#f8d048', { align: 'center', scale: 2 });
    text(c, L.name, 128, 90, '#ffffff', { align: 'center', scale: 2 });
    text(c, L.sub, 128, 118, '#a8b0e8', { align: 'center' });
    r(c, 78, 134, 33, 3, '#20a040'); r(c, 111, 134, 34, 3, '#f4f4f4'); r(c, 145, 134, 33, 3, '#d02030');
    PT.person(c, 'marco', ((G.t * 1.6) % 300) - 20, 168, 1, 'walk', G.t);
    r(c, 0, 184, W, 2, '#3a3a5a');
    text(c, 'VIDAS ' + G.lives, 128, 205, '#ffffff', { align: 'center' });
  }

  function renderOverlayPanel(c, lines) {
    c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(0, 0, W, H);
    lines.forEach(l => text(c, l[0], 128, l[1], l[2], { align: 'center', scale: l[3] || 1 }));
  }

  function render(c) {
    switch (G.scene) {
      case 'title': renderTitle(c); break;
      case 'intro': renderDialog(c, INTRO[Math.min(G.slide, INTRO.length - 1)]); text(c, 'ESC: SALTAR', 250, 4, '#ffffff', { align: 'right' }); break;
      case 'card': renderCard(c); break;
      case 'play': case 'dead': renderPlay(c); break;
      case 'paused': renderPlay(c); renderOverlayPanel(c, [['PAUSA', 90, '#f8d048', 3], ['P: CONTINUAR', 130, '#ffffff'], ['M: SONIDO', 144, '#c0c0e0']]); break;
      case 'levelclear':
        renderPlay(c);
        renderOverlayPanel(c, [['¡NIVEL COMPLETADO!', 70, '#f8d048', 2], ['PUNTAJE ' + String(G.score).padStart(6, '0'), 110, '#ffffff'], ['LIRAS ' + G.coins, 124, '#ffe080'], ['BONUS +500', 138, '#80ff80'], [G.t > 60 && ((G.t >> 4) & 1) ? 'PRESIONA ENTER' : '', 170, '#ffffff']]);
        break;
      case 'gameover':
        r(c, 0, 0, W, H, '#000');
        text(c, 'GAME OVER', 128, 70, '#e83030', { align: 'center', scale: 3 });
        text(c, 'LUCIA TE ESPERA...', 128, 108, '#ffffff', { align: 'center' });
        text(c, 'PUNTAJE ' + String(G.score).padStart(6, '0'), 128, 126, '#ffe080', { align: 'center' });
        if ((G.t >> 5) % 2 === 0 || G.t < 30) text(c, 'ENTER: CONTINUAR   ESC: TITULO', 128, 160, '#ffffff', { align: 'center' });
        break;
      case 'ending': renderDialog(c, END[Math.min(G.slide, END.length - 1)]); break;
      case 'fin': {
        PT.drawBG(c, 0, G.t * 0.3, G.frame);
        strip(c, titleTiles, G.t * 0.3, 176);
        c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, W, H);
        PT.person(c, 'marcoP', 104, 160, 1, 'walk', G.t);
        PT.drawLucia(c, 120, 161, 1, G.t, false);
        text(c, 'FIN', 128, 24, '#f8d048', { align: 'center', scale: 5 });
        text(c, '¡GRACIAS POR JUGAR!', 128, 72, '#ffffff', { align: 'center' });
        text(c, 'PUNTAJE FINAL ' + String(G.score).padStart(6, '0'), 128, 92, '#ffe080', { align: 'center' });
        text(c, 'LIRAS RECOGIDAS ' + G.coins, 128, 106, '#ffe080', { align: 'center' });
        text(c, 'VIDAS RESTANTES ' + G.lives, 128, 120, '#ffe080', { align: 'center' });
        if ((G.t >> 5) % 2 === 0) text(c, 'ENTER: VOLVER AL TITULO', 128, 200, '#ffffff', { align: 'center' });
        break;
      }
    }
    if (A.isMuted() && G.scene !== 'play') text(c, 'SIN SONIDO', 4, 214, '#999999');
  }

  /* ============================================================== UPDATE */
  function update() {
    G.frame++; G.t++;
    if (hit('KeyM')) A.toggleMute();
    switch (G.scene) {
      case 'title':
        if (IN.start()) { A.sfx('select'); newGame(); G.slide = 0; G.chars = 0; setScene('intro'); }
        break;
      case 'intro':
        dialogStep(INTRO, () => startLevelCard(0), true);
        break;
      case 'card':
        if (G.t > 150 || (G.t > 25 && IN.start())) loadLevel(G.levelIdx, false);
        break;
      case 'play': updatePlay(); break;
      case 'paused':
        if (IN.pause()) setScene('play');
        break;
      case 'dead': {
        const p = player;
        p.vy += 0.3; p.y += p.vy; p.anim = 'jump';
        updateParts();
        if (G.t > 110) {
          G.lives--;
          if (G.lives <= 0) { A.jingle('gameover'); setScene('gameover'); }
          else loadLevel(G.levelIdx, true);
        }
        break;
      }
      case 'levelclear':
        updateParts();
        if (G.t > 60 && IN.start()) startLevelCard(G.levelIdx + 1);
        break;
      case 'gameover':
        if (G.t > 30 && IN.start()) { G.lives = 3; G.score = 0; startLevelCard(G.levelIdx); }
        else if (hit('Escape')) { A.play('title'); setScene('title'); }
        break;
      case 'ending':
        dialogStep(END, () => { A.sfx('life'); setScene('fin'); }, false);
        break;
      case 'fin':
        if (G.t > 60 && IN.start()) { A.play('title'); setScene('title'); }
        break;
    }
  }

  /* ================================================================ LOOP */
  let last = 0, acc = 0;
  const STEP = 1000 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!last) last = now;
    acc += Math.min(100, now - last);
    last = now;
    while (acc >= STEP) {
      update();
      for (const k in pressed) delete pressed[k];
      acc -= STEP;
    }
    render(ctx);
  }

  A.play('title');
  PT._dbg = {
    G: G,
    start: function (i) { newGame(); loadLevel(i, false); },
    get player() { return player; },
    get enemies() { return enemies; },
    update: update, render: function () { render(ctx); },
    clear: function () { for (const k in pressed) delete pressed[k]; },
    cam: cam, keys: keys, pressed: pressed
  };
  requestAnimationFrame(frame);
})();
