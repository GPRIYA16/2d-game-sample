// Lightweight Web Audio API sound effects & ambient background music
const SoundFX = (() => {
  let ctx = null;
  let muted = false;
  let musicMuted = false;
  let musicTimer = null;
  let musicStep = 0;

  const SCALE = [261.63, 329.63, 392.0, 493.88, 523.25, 392.0, 329.63, 293.66];

  function ensureContext() {
    if (!ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.12, slideTo = null) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  function playMusicNote() {
    if (musicMuted) return;
    const ac = ensureContext();
    if (!ac || ac.state !== "running") return;

    const freq = SCALE[musicStep % SCALE.length];
    musicStep++;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 0.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + 1.15);
  }

  function startMusicLoop() {
    if (musicTimer) return;
    musicTimer = setInterval(playMusicNote, 650);
  }

  return {
    initOnGesture() {
      ensureContext();
      startMusicLoop();
    },
    setMuted(val) {
      muted = Boolean(val);
    },
    isMuted() {
      return muted;
    },
    setMusicMuted(val) {
      musicMuted = Boolean(val);
      if (!musicMuted) {
        ensureContext();
        startMusicLoop();
      }
    },
    isMusicMuted() {
      return musicMuted;
    },
    click() {
      playTone(520, 0.05, "sine", 0.07, 620);
    },
    pluck(freq = 330) {
      playTone(freq, 0.28, "triangle", 0.11, freq * 0.88);
    },
    bounce(speed = 200) {
      const vol = Math.min(0.16, Math.max(0.03, speed / 2500));
      playTone(240 + Math.min(200, speed * 0.3), 0.08, "triangle", vol, 140);
    },
    bumper() {
      playTone(420, 0.14, "sine", 0.15, 680);
    },
    boost() {
      playTone(300, 0.18, "sawtooth", 0.08, 760);
    },
    star() {
      playTone(587.33, 0.1, "sine", 0.13);
      setTimeout(() => playTone(880, 0.16, "sine", 0.13), 70);
    },
    shatter() {
      playTone(180, 0.22, "sawtooth", 0.14, 55);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => playTone(n, 0.2, "triangle", 0.13), i * 85);
      });
    },
  };
})();
