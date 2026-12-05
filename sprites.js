/* Todo el arte esta dibujado por codigo (pixel art procedural): tiles, personajes, fondos */
(function () {
  'use strict';
  const PT = window.PT = window.PT || {};
  const W = 256;

  const r = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  function disc(c, cx, cy, rad, col) {
    c.fillStyle = col;
    for (let dy = -rad; dy <= rad; dy++) {
      const w = Math.floor(Math.sqrt(rad * rad - dy * dy + 0.5));
      c.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  const rngMake = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  PT.r = r; PT.disc = disc;

  /* ------------------------------------------------------------------ TILES */
  const PAL = [
    { grass: ['#58b838', '#3a8a28'], dirt: ['#8a5a30', '#6a4422', '#a67040'], brick: ['#c47a52', '#d89068', '#7a4a38'],
      crate: ['#a8742e', '#7a5020', '#c8923e'], plank: ['#b08040', '#7a5a28'], spike: ['#d0d0e0', '#8888a0'] },
    { grass: ['#3a7a68', '#265a4a'], dirt: ['#3c3650', '#2a2438', '#4e4666'], brick: ['#6a4e5e', '#845e70', '#34242c'],
      crate: ['#7a5a30', '#54381a', '#9a7440'], plank: ['#7a6040', '#4e3a22'], spike: ['#b0b8d0', '#6a7090'] },
    { grass: ['#8a8a9e', '#5e5e72'], dirt: ['#3e3e4c', '#2c2c38', '#505062'], brick: ['#6c6674', '#807a8a', '#2e2a36'],
      crate: ['#6a4a24', '#46301a', '#8a6232'], plank: ['#6a5436', '#46361e'], spike: ['#c8c8d8', '#7a7a92'] }
  ];

  PT.makeTiles = function (theme) {
    const P = PAL[theme] || PAL[0];
    const rnd = rngMake(theme * 77 + 5);
    const mk = fn => {
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16;
      fn(cv.getContext('2d'));
      return cv;
    };
    const dirtBase = (c) => {
      r(c, 0, 0, 16, 16, P.dirt[0]);
      for (let i = 0; i < 9; i++) r(c, (rnd() * 14) | 0, (rnd() * 15) | 0, 2, 1, P.dirt[1 + (i % 2)]);
    };
    const T = {};
    T.dirt = [0, 1, 2].map(() => mk(c => dirtBase(c)));
    T.top = mk(c => {
      dirtBase(c);
      r(c, 0, 0, 16, 4, P.grass[1]);
      r(c, 0, 0, 16, 3, P.grass[0]);
      for (let x = 0; x < 16; x += 2) r(c, x, 3, 1, 2, P.grass[0]);
      for (let x = 1; x < 16; x += 4) r(c, x, 0, 1, 1, P.grass[1]);
    });
    T.brick = mk(c => {
      r(c, 0, 0, 16, 16, P.brick[2]);
      for (let row = 0; row < 2; row++) {
        const off = row ? -4 : 0;
        for (let bx = off; bx < 16; bx += 8) {
          r(c, bx, row * 8, 7, 7, P.brick[0]);
          r(c, bx, row * 8, 7, 1, P.brick[1]);
        }
      }
    });
    T.crate = mk(c => {
      r(c, 0, 0, 16, 16, P.crate[1]);
      r(c, 2, 2, 12, 12, P.crate[0]);
      for (let i = 0; i < 12; i++) { r(c, 2 + i, 2 + i, 2, 1, P.crate[2]); r(c, 2 + i, 13 - i, 2, 1, P.crate[2]); }
      r(c, 0, 0, 16, 1, P.crate[2]);
    });
    T.plank = mk(c => {
      r(c, 0, 0, 16, 5, P.plank[0]);
      r(c, 0, 4, 16, 1, P.plank[1]);
      r(c, 0, 0, 16, 1, '#ffffff22');
      r(c, 1, 2, 1, 1, P.plank[1]); r(c, 14, 2, 1, 1, P.plank[1]); r(c, 7, 1, 2, 1, P.plank[1]);
    });
    T.spike = mk(c => {
      r(c, 0, 14, 16, 2, '#4a4a58');
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 8; j++) {
          const w = Math.min(4, 1 + Math.floor(j / 2));
          r(c, i * 4 + Math.floor((4 - w) / 2), 8 + j, w, 1, P.spike[0]);
        }
        r(c, i * 4 + 1, 10, 1, 4, P.spike[1]);
      }
    });
    return T;
  };

  /* ------------------------------------------------------------- PERSONAJES */
  const PERS = {
    marco: { hat: '#2a2a70', hatL: '#4a4ab0', skin: '#f0b890', shirt: '#ece4d0', vest: '#7a4a24', pants: '#3a3a52', boots: '#161616', belt: '#4a2a10', gun: true, stache: true },
    marcoP: { hat: '#2a2a70', hatL: '#4a4ab0', skin: '#f0b890', shirt: '#ece4d0', vest: '#7a4a24', pants: '#3a3a52', boots: '#161616', belt: '#4a2a10', gun: false, stache: true },
    soldier: { hat: '#4a5240', hatL: '#6a7458', skin: '#e8b088', shirt: '#6b7a5a', pants: '#58624a', boots: '#161616', belt: '#2a2a2a', band: '#b02020', rifle: true, helmet: true },
    rifleman: { hat: '#2e3a52', hatL: '#4a5a7a', skin: '#e8b088', shirt: '#4a5a70', pants: '#363f52', boots: '#161616', belt: '#2a2a2a', band: '#b02020', rifle: true, helmet: true },
    boss: { hat: '#22222e', hatL: '#4a4a62', skin: '#e8b088', shirt: '#3a3a48', vest: '#b02020', pants: '#26262e', boots: '#0e0e0e', belt: '#c8a020', band: '#c8a020', medals: true, stache: true, cap: true, gun: true }
  };

  PT.person = function (c, kind, x, y, dir, anim, t, s) {
    s = s || 1;
    const p = PERS[kind] || PERS.marco;
    c.save();
    c.translate(Math.round(x + 6 * s), Math.round(y));
    c.scale(dir * s, s);
    const f = Math.floor(t / 5) % 4;
    let o = 0, lh = 5;
    if (anim === 'walk') o = [0, 2, 0, -2][f];
    let a = -3 + o, b = 0 - o;
    if (anim === 'jump') { a = -4; b = 1; lh = 4; }
    const leg = lx => { r(c, lx, 11, 3, lh - 2, p.pants); r(c, lx, 11 + lh - 2, 4, 2, p.boots); };
    leg(b); leg(a);
    r(c, -4, 6, 8, 5, p.shirt);
    if (p.vest) { r(c, -4, 6, 2, 5, p.vest); r(c, 2, 6, 2, 5, p.vest); }
    r(c, -4, 10, 8, 1, p.belt);
    if (p.medals) { r(c, -2, 7, 1, 2, '#f8d048'); r(c, 0, 7, 1, 2, '#f8d048'); }
    r(c, -3, 2, 6, 4, p.skin);
    r(c, 1, 3, 1, 1, '#101010');
    if (p.stache) r(c, 0, 5, 3, 1, '#2a1a10');
    if (p.helmet) {
      r(c, -4, 0, 8, 3, p.hat); r(c, -4, 0, 8, 1, p.hatL); r(c, -4, 3, 1, 2, p.hat);
    } else if (p.cap) {
      r(c, -4, 0, 8, 3, p.hat); r(c, -4, 0, 8, 1, p.hatL); r(c, -4, 2, 8, 1, p.band); r(c, 2, 3, 4, 1, '#0a0a0a');
    } else {
      r(c, -4, 0, 8, 2, p.hat); r(c, -4, 0, 8, 1, p.hatL); r(c, -5, 1, 2, 1, p.hat);
    }
    r(c, 1, 7, 3, 3, p.shirt);
    r(c, 4, 8, 2, 2, p.skin);
    if (p.band) r(c, 1, 7, 3, 1, p.band);
    if (p.gun) { r(c, 5, 8, 5, 2, '#707080'); r(c, 5, 9, 2, 3, '#3a3a44'); }
    if (p.rifle) { r(c, 3, 8, 10, 2, '#5a4226'); r(c, 9, 8, 4, 1, '#2a2a2a'); }
    c.restore();
  };

  PT.drawDog = function (c, x, y, dir, t, charging) {
    c.save();
    c.translate(Math.round(x + 7), Math.round(y));
    c.scale(dir, 1);
    const f = Math.floor(t / (charging ? 3 : 6)) % 2;
    r(c, -7, 1, 3, 2, '#6a4020');
    r(c, -7, 2, 10, 5, '#8a5a2a');
    r(c, -7, 2, 10, 1, '#a8743a');
    r(c, 2, 0, 5, 5, '#8a5a2a');
    r(c, 6, 2, 2, 2, '#4a2e14');
    r(c, 2, -1, 2, 2, '#5a3a18');
    r(c, 5, 1, 1, 1, '#000');
    if (charging) r(c, 5, 4, 3, 1, '#c03030');
    const l1 = f ? 1 : -1;
    r(c, -6 + l1, 7, 2, 2, '#5a3a18'); r(c, -3 - l1, 7, 2, 2, '#5a3a18');
    r(c, 0 + l1, 7, 2, 2, '#5a3a18'); r(c, 2 - l1, 7, 2, 2, '#5a3a18');
    c.restore();
  };

  PT.drawCrow = function (c, x, y, dir, t) {
    c.save();
    c.translate(Math.round(x + 5), Math.round(y));
    c.scale(dir, 1);
    const f = Math.floor(t / 6) % 2;
    r(c, -3, 3, 7, 4, '#15151c');
    r(c, 2, 2, 4, 3, '#15151c');
    r(c, 5, 3, 3, 1, '#e0a020');
    r(c, 3, 3, 1, 1, '#ffffff');
    r(c, -5, 4, 3, 2, '#15151c');
    if (f === 0) r(c, -2, -1, 5, 4, '#2a2a36'); else r(c, -2, 6, 5, 3, '#2a2a36');
    c.restore();
  };

  PT.drawLucia = function (c, x, y, dir, t, bounce) {
    const by = bounce ? Math.round(Math.abs(Math.sin(t * 0.12)) * 3) : 0;
    c.save();
    c.translate(Math.round(x + 5), Math.round(y - by));
    c.scale(dir, 1);
    r(c, -4, 0, 8, 3, '#4a2a12');
    r(c, -5, 2, 2, 5, '#4a2a12'); r(c, 3, 2, 2, 5, '#4a2a12');
    r(c, -5, 1, 2, 1, '#e83040'); r(c, 3, 1, 2, 1, '#e83040');
    r(c, -3, 2, 6, 4, '#f4c0a0');
    r(c, 1, 3, 1, 1, '#101010');
    r(c, 0, 5, 2, 1, '#d06060');
    r(c, -4, 6, 8, 6, '#d83040');
    r(c, -2, 6, 4, 1, '#ffffff');
    r(c, -4, 11, 8, 1, '#a02030');
    r(c, -2, 12, 2, 3, '#f4c0a0'); r(c, 1, 12, 2, 3, '#f4c0a0');
    r(c, -3, 14, 3, 1, '#2a1a10'); r(c, 1, 14, 3, 1, '#2a1a10');
    c.restore();
  };

  PT.heart = function (c, x, y, col) {
    const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
    c.fillStyle = col;
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < 7; i++) if (rows[j][i] === '#') c.fillRect(x + i, y + j, 1, 1);
  };

  /* ----------------------------------------------------------------- OBJETOS */
  PT.drawItem = function (c, type, x, y, t, ph) {
    const bob = Math.round(Math.sin((t + (ph || 0) * 10) * 0.08) * 1);
    if (type === 'coin') {
      const f = Math.floor(t / 8 + (ph || 0)) % 4;
      const w = [8, 6, 2, 6][f];
      const px = x + 4 + (8 - w) / 2;
      r(c, px, y + 4 + bob, w, 8, '#e8b820');
      if (w > 2) { r(c, px + 1, y + 5 + bob, 1, 6, '#fff0a0'); r(c, px, y + 11 + bob, w, 1, '#a07810'); }
    } else if (type === 'ammo') {
      r(c, x + 2, y + 6 + bob, 12, 8, '#5a4a2a');
      r(c, x + 2, y + 6 + bob, 12, 1, '#7a6a3a');
      r(c, x + 3, y + 3 + bob, 2, 4, '#d8b040'); r(c, x + 7, y + 3 + bob, 2, 4, '#d8b040'); r(c, x + 11, y + 3 + bob, 2, 4, '#d8b040');
      r(c, x + 3, y + 3 + bob, 2, 1, '#8a5a30'); r(c, x + 7, y + 3 + bob, 2, 1, '#8a5a30'); r(c, x + 11, y + 3 + bob, 2, 1, '#8a5a30');
      r(c, x + 6, y + 9 + bob, 4, 3, '#e0d0a0');
    } else if (type === 'wine') {
      r(c, x + 6, y + 1 + bob, 4, 3, '#2a6a2a');
      r(c, x + 5, y + 4 + bob, 6, 10, '#2a6a2a');
      r(c, x + 5, y + 4 + bob, 1, 10, '#4a9a4a');
      r(c, x + 5, y + 8 + bob, 6, 4, '#d8382c');
      r(c, x + 6, y + 9 + bob, 4, 1, '#f0e0c0');
      r(c, x + 6, y + 0 + bob, 4, 1, '#c0a060');
    }
  };

  PT.drawCheck = function (c, x, gy, active, t) {
    const bx = x, by = gy;
    r(c, bx + 3, by - 32, 2, 32, '#d8d8e0');
    r(c, bx + 2, by - 34, 4, 2, '#e8c040');
    if (active) {
      const wave = Math.round(Math.sin(t * 0.15) * 1);
      r(c, bx + 5, by - 32, 5, 5, '#20a040');
      r(c, bx + 10 + wave, by - 32, 5, 5, '#f4f4f4');
      r(c, bx + 15 + wave, by - 32, 5, 5, '#d02030');
    } else {
      r(c, bx + 5, by - 14, 4, 4, '#607060');
      r(c, bx + 9, by - 14, 4, 4, '#8a8a8a');
      r(c, bx + 13, by - 14, 4, 4, '#705050');
    }
    r(c, bx, by - 2, 8, 2, '#5a5a6a');
  };

  PT.drawGoal = function (c, x, gy, t) {
    const y = gy - 32;
    r(c, x - 2, y - 2, 20, 34, '#6a6a7a');
    r(c, x - 2, y - 2, 20, 2, '#9a9aaa');
    r(c, x, y + 2, 16, 30, '#3a2410');
    r(c, x + 2, y + 4, 12, 28, '#5a3a1a');
    r(c, x + 7, y + 4, 2, 28, '#3a2410');
    r(c, x + 11, y + 18, 2, 2, '#e8c040');
    if ((t >> 4) % 2) {
      r(c, x + 2, y - 14, 12, 8, '#e8c040');
      r(c, x + 9, y - 12, 2, 4, '#3a2410'); r(c, x + 11, y - 11, 2, 2, '#3a2410'); r(c, x + 4, y - 11, 6, 2, '#3a2410');
    }
  };

  PT.drawPlat = function (c, x, y) {
    r(c, x, y, 32, 8, '#6a4a28');
    r(c, x, y, 32, 2, '#a07840');
    r(c, x, y + 6, 32, 2, '#3a2810');
    for (let i = 3; i < 32; i += 8) r(c, x + i, y + 3, 2, 2, '#d0c090');
    r(c, x + 2, y + 8, 4, 2, '#2a2a30'); r(c, x + 26, y + 8, 4, 2, '#2a2a30');
  };

  /* ------------------------------------------------------------------ FONDOS */
  function hillLayer(c, off, base, col, h0, h1, p1, p2) {
    c.fillStyle = col;
    for (let x = 0; x < W; x += 4) {
      const wx = x + off;
      const h = h0 + h1 * Math.sin(wx / p1) + (h1 / 2) * Math.sin(wx / p2 + 1.7);
      c.fillRect(x, Math.round(base - h), 4, Math.round(h) + 1);
    }
  }

  function bgToscana(c, cx, t) {
    const bands = ['#3b2a6e', '#5a3478', '#8a407a', '#c0507a', '#e8706a', '#f89868', '#fcc070', '#fde0a0'];
    bands.forEach((b, i) => r(c, 0, i * 22, W, 22, b));
    r(c, 0, 176, W, 48, '#3e5a30');
    disc(c, 176, 132, 22, '#fde8a8'); disc(c, 176, 132, 16, '#fff6cc');
    for (let i = 0; i < 4; i++) {
      const x = ((i * 90 - cx * 0.05 - t * 0.05) % 360 + 360) % 360 - 60;
      r(c, Math.round(x), 34 + i * 14, 40 + i * 8, 3, '#e07a98');
      r(c, Math.round(x) + 8, 31 + i * 14, 24, 3, '#ec90a8');
    }
    hillLayer(c, cx * 0.1, 176, '#7a4a80', 36, 18, 38, 13);
    hillLayer(c, cx * 0.22, 176, '#58704a', 22, 12, 52, 17);
    // cipreses
    const o1 = cx * 0.45;
    for (let i = Math.floor(o1 / 64) - 1; i <= Math.floor((o1 + W) / 64) + 1; i++) {
      const x = Math.round(i * 64 + ((i * 37) & 31) - o1);
      const ws = [2, 4, 6, 6, 6, 6, 6, 4, 2];
      for (let k = 0; k < ws.length; k++) r(c, x - ws[k] / 2, 136 + k * 4, ws[k], 4, k % 2 ? '#1e4a2a' : '#2a5e36');
      r(c, x - 1, 172, 2, 4, '#3a2a18');
    }
    // casas
    const o2 = cx * 0.7;
    for (let i = Math.floor(o2 / 120) - 1; i <= Math.floor((o2 + W) / 120) + 1; i++) {
      const x = Math.round(i * 120 + ((i * 53) & 47) - o2) + 30;
      r(c, x, 150, 36, 26, '#e6c898'); r(c, x + 30, 150, 6, 26, '#c8a878');
      r(c, x - 3, 144, 42, 6, '#b4482e'); r(c, x + 2, 138, 32, 6, '#c85a38'); r(c, x + 8, 134, 20, 4, '#d86a44');
      r(c, x + 6, 156, 6, 8, '#4a3030'); r(c, x + 22, 162, 8, 14, '#6a3a20');
    }
  }

  const STARS = [];
  for (let i = 0; i < 55; i++) STARS.push([(i * 97) % 256, (i * 53) % 120, i % 3]);

  function bgNight(c, cx, t) {
    const bands = ['#070718', '#0c0c26', '#12123a', '#1a1a4e', '#222260', '#2a2a70', '#323280'];
    bands.forEach((b, i) => r(c, 0, i * 26, W, 26, b));
    r(c, 0, 176, W, 48, '#14142a');
    STARS.forEach((s, i) => { if (((t >> 4) + i) % 9 !== 0) r(c, s[0], s[1], s[2] === 0 ? 2 : 1, 1, s[2] === 2 ? '#ffffff' : '#a8a8d8'); });
    disc(c, 206, 38, 14, '#f4f0d0'); disc(c, 201, 34, 3, '#d8d4b0'); disc(c, 211, 43, 2, '#d8d4b0');
    hillLayer(c, cx * 0.08, 176, '#161640', 50, 20, 42, 15);
    for (let i = 0; i < 24; i++) { const x = ((i * 53 - cx * 0.08) % 300 + 300) % 300; if (x < W) r(c, Math.round(x), 150 + (i * 7) % 18, 1, 1, '#f0d060'); }
    // tren lejano
    const off = cx * 0.3 + t * 0.6;
    for (let i = 0; i < 8; i++) {
      const x = Math.round(((i * 46 - off) % 368 + 368) % 368 - 46);
      r(c, x, 146, 42, 24, '#0a0a1a'); r(c, x, 144, 42, 3, '#10102a');
      for (let k = 0; k < 4; k++) if ((i + k) % 3) r(c, x + 4 + k * 10, 152, 5, 6, '#c8b050');
      r(c, x + 4, 168, 6, 3, '#050510'); r(c, x + 30, 168, 6, 3, '#050510');
    }
    r(c, 0, 172, W, 2, '#2a2a44');
    // postes de telegrafo
    const o2 = cx * 0.5;
    const first = Math.floor(o2 / 72) - 1;
    let prev = null;
    for (let i = first; i <= first + 5; i++) {
      const x = Math.round(i * 72 - o2);
      r(c, x, 108, 2, 68, '#1c1c2e'); r(c, x - 6, 112, 14, 2, '#1c1c2e');
      if (prev !== null) {
        for (let dx = 0; dx <= 72; dx += 2) { r(c, prev + 1 + dx, 113 + Math.round(Math.sin(Math.PI * dx / 72) * 7), 2, 1, '#2a2a44'); }
      }
      prev = x;
    }
    r(c, 0, 158, W, 18, 'rgba(120,120,190,0.14)');
  }

  function bgCastle(c, cx, t) {
    r(c, 0, 0, W, 224, '#1c1c28');
    const off = cx * 0.5;
    for (let row = 0; row < 19; row++) {
      const y = row * 12;
      r(c, 0, y, W, 1, '#14141e');
      const m = ((off + (row % 2) * 16) % 32 + 32) % 32;
      for (let x = -m; x < W; x += 32) r(c, Math.round(x), y, 1, 12, '#14141e');
    }
    for (let i = Math.floor(off / 96) - 1; i <= Math.floor((off + W) / 96) + 1; i++) {
      const x = Math.round(i * 96 + 40 - off);
      r(c, x, 36, 22, 52, '#0a0a14'); r(c, x + 2, 32, 18, 4, '#0a0a14'); r(c, x + 5, 30, 12, 3, '#0a0a14');
      r(c, x + 3, 38, 16, 48, '#26305e'); r(c, x + 10, 38, 2, 48, '#0a0a14'); r(c, x + 3, 58, 16, 2, '#0a0a14');
      const tx = Math.round(i * 96 + 88 - off);
      const f = Math.floor(2 + 2 * Math.sin(t * 0.3 + i));
      r(c, tx, 100, 4, 10, '#5a4a2a'); r(c, tx - 1, 98, 6, 2, '#7a6a3a');
      r(c, tx, 90 - f, 4, 8 + f, '#f08020'); r(c, tx + 1, 94 - f, 2, 4 + f, '#ffe060');
      c.globalAlpha = 0.1; disc(c, tx + 2, 94, 26, '#f8a040'); c.globalAlpha = 1;
    }
    for (let j = Math.floor(off / 192) - 1; j <= Math.floor((off + W) / 192) + 1; j++) {
      const bx = Math.round(j * 192 + 136 - off);
      r(c, bx, 12, 16, 46, '#8a1c1c'); r(c, bx, 12, 16, 2, '#c8a020'); r(c, bx + 6, 24, 4, 12, '#c8a020');
      r(c, bx, 58, 6, 4, '#8a1c1c'); r(c, bx + 10, 58, 6, 4, '#8a1c1c');
    }
    r(c, 0, 150, W, 26, 'rgba(0,0,0,0.25)');
  }

  PT.drawBG = function (c, theme, cx, t) {
    if (theme === 1) bgNight(c, cx, t);
    else if (theme === 2) bgCastle(c, cx, t);
    else bgToscana(c, cx, t);
  };
})();
