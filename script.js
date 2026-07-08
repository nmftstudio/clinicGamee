// =====================================================================
// NAV
// =====================================================================
const navToggle = document.getElementById('navToggle');
const mainNav = document.getElementById('mainNav');
navToggle?.addEventListener('click', () => {
  const open = mainNav.classList.toggle('is-open');
  navToggle.setAttribute('aria-expanded', String(open));
});
mainNav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  mainNav.classList.remove('is-open');
}));

// =====================================================================
// FAKE TURNO FORM
// =====================================================================
const turnoForm = document.getElementById('turnoForm');
const formNote = document.getElementById('formNote');
turnoForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nombre = document.getElementById('f-nombre').value.trim() || 'paciente';
  formNote.textContent = `¡Listo, ${nombre.split(' ')[0]}! Te confirmamos el turno por mensaje.`;
  turnoForm.reset();
});

// =====================================================================
// ARCADE TABS
// =====================================================================
const arcadeTabs = document.querySelectorAll('.arcade-tab');
const arcadePanels = {
  runner: document.getElementById('panel-runner'),
  gameboy: document.getElementById('panel-gameboy'),
};
arcadeTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    arcadeTabs.forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-selected', 'false'); });
    tab.classList.add('is-active');
    tab.setAttribute('aria-selected', 'true');
    Object.values(arcadePanels).forEach(p => p.classList.remove('is-active'));
    arcadePanels[tab.dataset.target].classList.add('is-active');
    if (tab.dataset.target === 'gameboy') ensureWasmBoyLoaded();
  });
});

// =====================================================================
// RUNNER GAME
// =====================================================================
(function runnerGame() {
  const canvas = document.getElementById('runnerCanvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('runnerScore');
  const bestEl = document.getElementById('runnerBest');
  const overlay = document.getElementById('runnerOverlay');
  const overlayText = document.getElementById('runnerOverlayText');
  const startBtn = document.getElementById('runnerStartBtn');

  const W = canvas.width, H = canvas.height;
  const GROUND_Y = H - 46;

  let best = Number(localStorage.getItem('cg_runner_best') || 0);
  bestEl.textContent = 'MEJOR ' + String(best).padStart(5, '0');

  let running = false;
  let raf = null;
  let speed = 6;
  let elapsed = 0;
  let score = 0;
  let obstacles = [];
  let particles = [];
  let spawnTimer = 0;

  const player = { x: 90, y: GROUND_Y, vy: 0, w: 28, h: 34, ducking: false, grounded: true };
  const GRAVITY = 0.85;
  const JUMP_V = -14.5;

  function resetGame() {
    speed = 6; elapsed = 0; score = 0; obstacles = []; particles = [];
    spawnTimer = 60;
    player.y = GROUND_Y; player.vy = 0; player.ducking = false; player.grounded = true;
  }

  function jump() {
    if (!running) return;
    if (player.grounded) {
      player.vy = JUMP_V;
      player.grounded = false;
      for (let i = 0; i < 6; i++) {
        particles.push({ x: player.x + player.w / 2, y: GROUND_Y + player.h, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, life: 20 });
      }
    }
  }
  function setDuck(v) { player.ducking = v && player.grounded; }

  function spawnObstacle() {
    const flying = Math.random() < 0.28 && score > 300;
    if (flying) {
      obstacles.push({ x: W + 20, y: GROUND_Y - 46, w: 26, h: 20, type: 'fly' });
    } else {
      const tall = Math.random() < 0.35;
      obstacles.push({ x: W + 20, y: GROUND_Y + player.h - (tall ? 40 : 24), w: tall ? 18 : 22, h: tall ? 40 : 24, type: 'cactus' });
    }
  }

  function update() {
    elapsed++;
    speed = 6 + Math.min(elapsed / 500, 6);
    score += Math.floor(speed / 2);

    player.vy += GRAVITY;
    player.y += player.vy;
    if (player.y > GROUND_Y) { player.y = GROUND_Y; player.vy = 0; player.grounded = true; }

    spawnTimer -= 1;
    if (spawnTimer <= 0) {
      spawnObstacle();
      spawnTimer = Math.max(38, 78 - elapsed / 20) + Math.random() * 40;
    }

    for (const o of obstacles) o.x -= speed;
    obstacles = obstacles.filter(o => o.x > -40);

    for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--; }
    particles = particles.filter(p => p.life > 0);

    const pw = player.w, ph = player.ducking ? player.h * 0.55 : player.h;
    const px = player.x, py = player.y + (player.h - ph);
    for (const o of obstacles) {
      const oy = o.type === 'fly' ? o.y : GROUND_Y + player.h - o.h;
      if (px < o.x + o.w && px + pw > o.x && py < oy + o.h && py + ph > oy) {
        return gameOver();
      }
    }
  }

  function gameOver() {
    running = false;
    cancelAnimationFrame(raf);
    if (score > best) { best = score; localStorage.setItem('cg_runner_best', String(best)); }
    bestEl.textContent = 'MEJOR ' + String(best).padStart(5, '0');
    overlayText.textContent = `Game over — puntaje ${score}. ¿Otra vez?`;
    startBtn.textContent = 'Jugar de nuevo';
    overlay.style.display = 'flex';
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // sky gradient handled by CSS bg; draw parallax stars
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 22; i++) {
      const sx = (i * 97 - (elapsed * 0.4) % W + W) % W;
      const sy = 20 + (i * 53) % 90;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // ground
    ctx.strokeStyle = '#35F0C6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + player.h + 2);
    ctx.lineTo(W, GROUND_Y + player.h + 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(53,240,198,0.15)';
    for (let i = 0; i < 40; i++) {
      const gx = (i * 40 - (elapsed * speed) % 40 + W) % W;
      ctx.fillRect(gx, GROUND_Y + player.h + 6, 18, 2);
    }

    // particles
    ctx.fillStyle = 'rgba(255,122,193,0.8)';
    for (const p of particles) ctx.fillRect(p.x, p.y, 3, 3);

    // obstacles
    for (const o of obstacles) {
      if (o.type === 'fly') {
        ctx.fillStyle = '#FF3EA5';
        ctx.fillRect(o.x, o.y, o.w, o.h * 0.5);
        ctx.fillRect(o.x + 6, o.y - 6, o.w - 12, 6);
      } else {
        const oy = GROUND_Y + player.h - o.h;
        ctx.fillStyle = '#2BD9F0';
        ctx.fillRect(o.x, oy, o.w, o.h);
      }
    }

    // player
    const ph = player.ducking ? player.h * 0.55 : player.h;
    const py = player.y + (player.h - ph);
    ctx.fillStyle = '#F2FAF7';
    ctx.fillRect(player.x, py, player.w, ph);
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(player.x + player.w - 9, py + 6, 4, 4);

    scoreEl.textContent = String(score).padStart(5, '0');
  }

  function loop() {
    if (!running) return;
    update();
    draw();
    raf = requestAnimationFrame(loop);
  }

  function startGame() {
    resetGame();
    running = true;
    overlay.style.display = 'none';
    loop();
  }

  startBtn.addEventListener('click', startGame);

  window.addEventListener('keydown', (e) => {
    if (!arcadePanels.runner.classList.contains('is-active')) return;
    if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); running ? jump() : startBtn.click(); }
    if (e.code === 'ArrowDown') setDuck(true);
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'ArrowDown') setDuck(false); });

  canvas.addEventListener('pointerdown', () => { running ? jump() : startBtn.click(); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) gameOver();
  });

  draw();
})();

// =====================================================================
// GAMEBOY EMULATOR (WasmBoy, loaded lazily, ROMs supplied by the user)
// =====================================================================
const GB_KEYMAP = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  a: 'KeyX', b: 'KeyZ', start: 'Enter', select: 'ShiftLeft',
};
const gbStatus = document.getElementById('gbStatus');
const gbFilename = document.getElementById('gbFilename');
const gbPlayPause = document.getElementById('gbPlayPause');
const gbReset = document.getElementById('gbReset');
const gbScreenMsg = document.getElementById('gbScreenMsg');
const gbLed = document.getElementById('gbLed');
const gbRomInput = document.getElementById('gbRomInput');

let wasmBoyReady = false;
let wasmBoyLoading = false;

function ensureWasmBoyLoaded() {
  if (wasmBoyReady || wasmBoyLoading) return;
  wasmBoyLoading = true;
  gbStatus.textContent = 'Cargando emulador…';
  const script = document.createElement('script');
  script.src = 'https://unpkg.com/wasmboy@0.7.1/dist/wasmboy.wasm.iife.js';
  script.onload = () => {
    if (window.WasmBoy) {
      wasmBoyReady = true;
      gbStatus.textContent = 'Emulador listo. Elegí un archivo .gb o .gbc.';
    } else {
      gbStatus.textContent = 'No se pudo iniciar el emulador.';
    }
    wasmBoyLoading = false;
  };
  script.onerror = () => {
    gbStatus.textContent = 'No se pudo cargar el emulador (revisá tu conexión a internet).';
    wasmBoyLoading = false;
  };
  document.head.appendChild(script);
}

gbRomInput.addEventListener('change', async () => {
  const file = gbRomInput.files?.[0];
  if (!file) return;
  if (!wasmBoyReady) {
    gbStatus.textContent = 'El emulador todavía está cargando, esperá un segundo e intentá de nuevo.';
    return;
  }
  gbFilename.textContent = file.name;
  gbStatus.textContent = 'Cargando ROM…';
  try {
    const canvas = document.getElementById('gbCanvas');
    await window.WasmBoy.config({ headless: false, isGbcEnabled: true, gameboyFrameRate: 60 }, canvas);
    await window.WasmBoy.loadROM(file);
    await window.WasmBoy.play();
    gbScreenMsg.style.display = 'none';
    gbLed.classList.add('on');
    gbPlayPause.disabled = false;
    gbReset.disabled = false;
    gbStatus.textContent = `Jugando ${file.name}`;
  } catch (err) {
    gbStatus.textContent = 'La ROM no pudo cargarse. Probá con otro archivo .gb/.gbc.';
    console.error(err);
  }
});

gbPlayPause.addEventListener('click', async () => {
  if (!wasmBoyReady || !window.WasmBoy) return;
  if (window.WasmBoy.isPlaying()) {
    await window.WasmBoy.pause();
    gbStatus.textContent = 'Pausado.';
  } else {
    await window.WasmBoy.play();
    gbStatus.textContent = 'Jugando.';
  }
});

gbReset.addEventListener('click', async () => {
  if (!wasmBoyReady || !window.WasmBoy) return;
  await window.WasmBoy.reset();
  await window.WasmBoy.play();
  gbStatus.textContent = 'Reiniciado.';
});

// on-screen buttons -> synthetic keyboard events (WasmBoy binds to the keyboard)
function dispatchGbKey(key, type) {
  const code = GB_KEYMAP[key];
  if (!code) return;
  window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
}
document.querySelectorAll('.gb-dpad button, .gb-round, .gb-pill').forEach(btn => {
  const key = btn.dataset.key;
  if (!key) return;
  const press = (e) => { e.preventDefault(); dispatchGbKey(key, 'keydown'); btn.setAttribute('data-pressed', '1'); };
  const release = (e) => { e.preventDefault(); dispatchGbKey(key, 'keyup'); btn.removeAttribute('data-pressed'); };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// =====================================================================
// ARCADE REVEAL (subtle glitch on the wordmark once you scroll that far)
// =====================================================================
const arcadeSection = document.getElementById('arcade');
if ('IntersectionObserver' in window && arcadeSection) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        document.body.classList.add('arcade-seen');
      }
    });
  }, { threshold: 0.15 });
  io.observe(arcadeSection);
}
