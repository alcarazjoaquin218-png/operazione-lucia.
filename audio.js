/* Audio chiptune con WebAudio: efectos + musica por tema (ondas cuadradas/triangulo) */
(function () {
  'use strict';
  const PT = window.PT = window.PT || {};

  let ac = null, master = null, muted = false;
  let theme = null, step = 0, nextTime = 0, timer = null;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const hold = (n, len) => [n].concat(new Array(len - 1).fill(0));
  const cat = (...a) => [].concat(...a);
  const bar = (r, f) => [r, 0, 0, f, 0, 0];

  const THEMES = {
    // menu / intro: arpegios lentos en La menor
    title: {
      dur: 0.2, wave: 'triangle', mv: 0.1,
      mel: [69,72,76,0,72,76,81,0, 67,71,74,0,71,74,79,0, 65,69,72,0,69,72,77,0, 64,68,71,0,68,71,76,0],
      bass: cat(hold(45,8), hold(43,8), hold(41,8), hold(40,8))
    },
    // nivel 1: tarantela en La menor (6/8)
    village: {
      dur: 0.11, wave: 'square', mv: 0.05, drum: 3,
      mel: cat(
        [69,72,76,81,76,72], [67,71,74,79,74,71], [65,69,72,77,72,69], [64,68,71,76,71,68],
        [69,72,76,81,76,72], [67,71,74,79,74,71], [65,69,72,77,76,74], [76,0,71,0,68,0]),
      bass: cat(bar(45,52), bar(43,50), bar(41,48), bar(40,47), bar(45,52), bar(43,50), bar(41,48), bar(40,47))
    },
    // nivel 2: estacion de noche, Re menor
    night: {
      dur: 0.15, wave: 'square', mv: 0.045, drum: 4,
      mel: cat([62,65,69,74,69,65,62,0], [58,62,65,70,65,62,58,0], [57,61,64,69,64,61,57,0], [62,65,69,74,73,69,65,0]),
      bass: cat([38,0,38,0,45,0,38,0], [34,0,34,0,41,0,34,0], [33,0,33,0,40,0,33,0], [38,0,38,0,45,0,38,0])
    },
    // nivel 3: castillo, Mi menor
    castle: {
      dur: 0.13, wave: 'square', mv: 0.045, drum: 2,
      mel: cat([64,67,71,76,71,67,64,0], [60,64,67,72,67,64,60,0], [59,63,66,71,66,63,59,0], [64,67,71,76,75,71,67,0]),
      bass: cat([40,0,40,0,47,0,40,0], [36,0,36,0,43,0,36,0], [35,0,35,0,42,0,35,0], [40,0,40,0,47,0,40,0])
    },
    // jefe final
    boss: {
      dur: 0.09, wave: 'square', mv: 0.05, drum: 2,
      mel: cat([69,72,76,72,69,72,76,81], [68,71,76,71,68,71,76,80], [69,72,76,72,69,72,76,81], [68,71,76,71,68,71,76,0]),
      bass: cat([45,45,0,45,45,0,45,0], [40,40,0,40,40,0,40,0], [45,45,0,45,45,0,45,0], [40,40,0,40,40,0,40,0])
    },
    // final feliz, Do mayor
    ending: {
      dur: 0.13, wave: 'triangle', mv: 0.11,
      mel: cat([72,76,79,84,79,76,79,84], [77,81,84,89,84,81,84,89], [79,83,86,91,86,83,86,91], [84,0,79,0,76,0,72,0]),
      bass: cat(hold(48,8), hold(53,8), hold(55,8), hold(48,8))
    }
  };

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ac.destination);
      if (theme) { step = 0; nextTime = ac.currentTime + 0.1; }
      timer = setInterval(schedule, 40);
    } catch (e) { ac = null; }
  }

  function tone(freq, dur, type, vol, slide, when) {
    if (!ac) return;
    const t = when || ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, when) {
    if (!ac) return;
    const n = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource();
    s.buffer = buf;
    const g = ac.createGain();
    g.gain.value = vol;
    s.connect(g); g.connect(master);
    s.start(when || ac.currentTime);
  }

  function schedule() {
    if (!ac || !theme || muted) { if (ac && theme) nextTime = Math.max(nextTime, ac.currentTime); return; }
    const th = THEMES[theme];
    if (!th) return;
    while (nextTime < ac.currentTime + 0.25) {
      const m = th.mel[step % th.mel.length];
      if (m) tone(mtof(m), th.dur * 0.92, th.wave, th.mv, 0, nextTime);
      const b = th.bass[step % th.bass.length];
      if (b) tone(mtof(b), th.dur * 1.5, 'triangle', 0.12, 0, nextTime);
      if (th.drum && step % th.drum === 0) noise(0.04, 0.035, nextTime);
      step++;
      nextTime += th.dur;
    }
  }

  function seq(notes, dur, type, vol, gap) {
    if (!ac) return;
    const t0 = ac.currentTime + 0.02;
    notes.forEach((n, i) => { if (n) tone(n, dur * 1.1, type || 'square', vol || 0.12, 0, t0 + i * (gap || dur)); });
  }

  const SFX = {
    jump:   () => tone(300, 0.16, 'square', 0.1, 420),
    coin:   () => { tone(988, 0.07, 'square', 0.09); tone(1319, 0.14, 'square', 0.09, 0, ac.currentTime + 0.06); },
    shoot:  () => { tone(900, 0.1, 'sawtooth', 0.09, -700); noise(0.06, 0.08); },
    empty:  () => tone(150, 0.06, 'square', 0.07),
    stomp:  () => { tone(220, 0.12, 'square', 0.12, -120); noise(0.05, 0.06); },
    hurt:   () => { tone(260, 0.3, 'sawtooth', 0.13, -200); },
    die:    () => seq([392, 330, 262, 196, 131], 0.13, 'square', 0.12),
    bark:   () => { tone(180, 0.08, 'square', 0.1, -60); tone(160, 0.08, 'square', 0.1, -60, ac.currentTime + 0.1); },
    rifle:  () => { noise(0.15, 0.14); tone(120, 0.12, 'sawtooth', 0.08, -60); },
    pickup: () => seq([523, 659, 784], 0.07, 'square', 0.1),
    boom:   () => { noise(0.4, 0.2); tone(90, 0.35, 'sawtooth', 0.12, -50); },
    check:  () => seq([523, 659, 784, 1047], 0.08, 'square', 0.1),
    select: () => seq([660, 880], 0.06, 'square', 0.09),
    blip:   () => tone(880, 0.025, 'square', 0.025),
    life:   () => seq([523, 659, 784, 1047, 1319], 0.07, 'square', 0.1),
    hit:    () => { tone(500, 0.06, 'square', 0.09, -250); }
  };

  const JINGLES = {
    clear:    () => seq([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 'square', 0.11),
    gameover: () => seq([392, 370, 349, 330, 262, 196], 0.22, 'triangle', 0.16),
    victory:  () => seq([523, 523, 523, 659, 784, 659, 784, 1047], 0.13, 'square', 0.11)
  };

  PT.audio = {
    init: init,
    play: function (name) { theme = name; step = 0; if (ac) nextTime = ac.currentTime + 0.08; },
    stop: function () { theme = null; },
    sfx: function (n) { if (ac && !muted && SFX[n]) { try { SFX[n](); } catch (e) {} } },
    jingle: function (n) { if (ac && !muted && JINGLES[n]) { try { JINGLES[n](); } catch (e) {} } },
    toggleMute: function () { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.55; return muted; },
    isMuted: function () { return muted; }
  };
})();
