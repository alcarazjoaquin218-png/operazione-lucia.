/* Definicion de niveles. Tiles: 0 vacio, 1 suelo, 2 ladrillo, 3 pinchos, 4 caja, 5 tablon (se atraviesa desde abajo) */
(function () {
  'use strict';
  const PT = window.PT = window.PT || {};
  const T = 16;

  function Lvl(o) {
    const L = {
      name: o.name, sub: o.sub, theme: o.theme, w: o.w, music: o.music, num: o.num,
      g: [], spawns: [], items: [], checks: [], plats: [],
      start: { x: 3, y: 11 }, goal: null, boss: null, arenaX: 0
    };
    for (let y = 0; y < 14; y++) L.g.push(new Uint8Array(L.w));
    L.set = (x, y, t) => { if (x >= 0 && x < L.w && y >= 0 && y < 14) L.g[y][x] = t; };
    L.rect = (x, y, w, h, t) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) L.set(x + i, y + j, t); };
    L.ground = (a, b, top) => { const tp = top == null ? 11 : top; L.rect(a, tp, b - a + 1, 14 - tp, 1); };
    L.plank = (x, y, n) => L.rect(x, y, n, 1, 5);
    L.spikes = (x, y, n) => L.rect(x, y, n, 1, 3);
    L.coins = (x, y, n) => { for (let i = 0; i < n; i++) L.items.push({ t: 'coin', x: x + i, y: y }); };
    L.item = (t, x, y) => L.items.push({ t: t, x: x, y: y });
    L.enemy = (t, x, y) => L.spawns.push({ t: t, x: x, y: y });
    L.check = (x, y) => L.checks.push({ x: x, y: y });
    // plataforma movil horizontal: x inicial (tiles), fila, recorrido (tiles), velocidad
    L.mplat = (x, y, range, sp) => L.plats.push({ ax: 'x', x: x * T, y: y * T, w: 32, h: 8, min: x * T, max: (x + range) * T, sp: sp, dir: 1, dx: 0, dy: 0 });
    // ascensor: x (tiles), y minimo y maximo (tiles), velocidad
    L.lift = (x, y0, y1, sp) => L.plats.push({ ax: 'y', x: x * T, y: y1 * T, w: 32, h: 8, min: y0 * T, max: y1 * T, sp: sp, dir: -1, dx: 0, dy: 0 });
    return L;
  }

  /* ---------------------------------------------------------- NIVEL 1 */
  function level1() {
    const L = Lvl({ num: 1, name: 'IL VILLAGGIO', sub: 'TOSCANA, SEPTIEMBRE DE 1943', theme: 0, w: 152, music: 'village' });
    L.start = { x: 3, y: 11 };
    L.ground(0, 29);
    L.rect(12, 10, 1, 1, 4);
    L.coins(16, 9, 4);
    L.enemy('soldier', 22, 11);
    L.plank(25, 9, 4); L.coins(25, 8, 4);
    // foso 30-31
    L.ground(32, 62);
    L.enemy('dog', 40, 11);
    L.rect(46, 10, 1, 1, 2); L.rect(47, 9, 1, 2, 2); L.rect(48, 8, 1, 3, 2);
    L.plank(49, 8, 6); L.coins(49, 7, 6);
    L.item('ammo', 52, 6);
    L.enemy('crow', 55, 5);
    L.check(58, 11);
    // foso 63-65
    L.plank(64, 10, 1);
    L.ground(66, 104);
    L.enemy('soldier', 70, 11);
    L.spikes(78, 10, 3); L.plank(77, 8, 5); L.coins(77, 7, 5);
    L.enemy('soldier', 86, 11);
    L.rect(90, 9, 6, 2, 2);
    L.enemy('rifleman', 93, 9);
    L.item('wine', 91, 8);
    L.coins(90, 7, 3);
    L.enemy('dog', 99, 11);
    L.check(102, 11);
    // foso 105-107
    L.plank(106, 10, 1);
    L.ground(108, 151);
    L.enemy('soldier', 114, 11); L.enemy('soldier', 118, 11);
    // edificio para escalar
    L.rect(121, 10, 1, 1, 2); L.rect(122, 9, 1, 2, 2); L.rect(123, 8, 1, 3, 2);
    L.rect(124, 8, 7, 3, 2);
    L.rect(131, 9, 1, 2, 2); L.rect(132, 10, 1, 1, 2);
    L.coins(124, 7, 7);
    L.item('ammo', 128, 6);
    L.enemy('crow', 127, 4);
    L.enemy('dog', 138, 11);
    L.enemy('soldier', 143, 11);
    L.goal = { x: 147, y: 11 };
    return L;
  }

  /* ---------------------------------------------------------- NIVEL 2 */
  function level2() {
    const L = Lvl({ num: 2, name: 'LA STAZIONE', sub: 'TREN BLINDADO DE MEDIANOCHE', theme: 1, w: 176, music: 'night' });
    L.start = { x: 3, y: 11 };
    L.ground(0, 30);
    L.enemy('soldier', 14, 11); L.enemy('dog', 22, 11);
    L.coins(8, 9, 3);
    // foso 31-32
    L.ground(33, 60);
    L.rect(36, 10, 1, 1, 4); L.rect(37, 9, 1, 2, 4); L.rect(38, 8, 8, 3, 2);
    L.enemy('rifleman', 42, 8);
    L.coins(38, 7, 4);
    L.enemy('crow', 50, 6);
    L.spikes(52, 10, 2);
    L.enemy('soldier', 56, 11);
    L.check(58, 11);
    // foso 61-64 con plataforma movil
    L.mplat(61, 10, 2, 0.6);
    L.ground(65, 104);
    L.enemy('dog', 68, 11);
    L.rect(69, 10, 1, 1, 4); L.rect(70, 8, 6, 3, 2);
    L.coins(70, 7, 6);
    L.rect(78, 10, 1, 1, 4); L.rect(79, 8, 1, 3, 4); L.rect(80, 7, 6, 4, 2);
    L.enemy('rifleman', 83, 7);
    L.item('ammo', 81, 6);
    L.enemy('crow', 87, 5);
    L.enemy('soldier', 90, 11); L.enemy('soldier', 94, 11);
    L.item('wine', 97, 10);
    L.check(100, 11);
    // foso 105-110 con plataforma movil larga
    L.mplat(105, 10, 4, 0.7);
    L.enemy('crow', 107, 5);
    L.ground(111, 149);
    L.enemy('soldier', 116, 11);
    L.spikes(120, 10, 3);
    L.plank(119, 8, 5); L.coins(119, 7, 5);
    L.enemy('dog', 125, 11);
    L.rect(128, 9, 3, 2, 2); L.enemy('rifleman', 129, 9);
    L.item('ammo', 133, 10);
    L.enemy('soldier', 136, 11); L.enemy('soldier', 140, 11);
    L.check(144, 11);
    // foso 150-153
    L.mplat(150, 10, 2, 0.7);
    L.ground(154, 175);
    L.enemy('soldier', 158, 11); L.enemy('dog', 162, 11);
    L.enemy('crow', 166, 5);
    L.goal = { x: 171, y: 11 };
    return L;
  }

  /* ---------------------------------------------------------- NIVEL 3 */
  function level3() {
    const L = Lvl({ num: 3, name: 'CASTELLO DI FERRO', sub: 'LA FORTALEZA DEL CORONEL', theme: 2, w: 180, music: 'castle' });
    L.start = { x: 3, y: 11 };
    L.rect(0, 0, 180, 1, 2);            // techo
    L.ground(0, 26);
    L.enemy('soldier', 12, 11); L.coins(8, 9, 4);
    L.spikes(20, 10, 3); L.plank(19, 9, 5); L.coins(19, 8, 5);
    L.enemy('crow', 13, 4);
    // foso 27-28
    L.ground(29, 58);
    L.enemy('dog', 34, 11); L.enemy('soldier', 40, 11);
    L.rect(42, 10, 1, 1, 2); L.rect(43, 9, 1, 2, 2); L.rect(44, 8, 5, 3, 2);
    L.enemy('rifleman', 46, 8);
    L.item('ammo', 45, 7);
    L.enemy('soldier', 52, 11);
    L.item('wine', 55, 10);
    L.check(57, 11);
    // foso 59-64 con plataforma movil
    L.mplat(59, 10, 4, 0.7);
    L.enemy('crow', 62, 5);
    L.ground(65, 100);
    L.enemy('soldier', 70, 11); L.enemy('dog', 76, 11);
    L.spikes(80, 10, 2);
    L.rect(84, 9, 3, 2, 2); L.enemy('rifleman', 85, 9);
    L.coins(84, 8, 3);
    L.enemy('soldier', 92, 11); L.enemy('dog', 96, 11);
    L.check(99, 11);
    // ascensor hacia el piso superior
    L.lift(101, 6, 11, 0.5);
    L.ground(103, 121, 7);
    L.enemy('soldier', 108, 7);
    L.spikes(111, 6, 2);
    L.coins(106, 5, 6);
    L.item('ammo', 114, 6);
    L.enemy('rifleman', 117, 7);
    L.enemy('dog', 119, 7);
    // baja al piso inferior
    L.ground(122, 140);
    L.enemy('crow', 130, 5);
    L.enemy('soldier', 128, 11); L.enemy('soldier', 134, 11); L.enemy('dog', 138, 11);
    // foso 141-143
    L.plank(142, 10, 1);
    L.ground(144, 179);
    L.enemy('soldier', 148, 11); L.enemy('soldier', 152, 11);
    L.rect(154, 9, 3, 2, 2); L.enemy('rifleman', 155, 9);
    L.check(158, 11);
    L.item('wine', 160, 10); L.item('ammo', 161, 10); L.item('ammo', 162, 10);
    // arena del jefe: columnas 164-179
    L.arenaX = 164;
    L.boss = { x: 174, y: 11 };
    L.plank(166, 8, 3); L.plank(172, 8, 3);
    L.item('ammo', 167, 10); L.item('wine', 169, 10); L.item('ammo', 171, 10);
    return L;
  }

  PT.levels = [level1, level2, level3];
})();
