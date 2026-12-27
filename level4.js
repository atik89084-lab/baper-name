// বাঁচলে বাপের নাম! — লেভেল ৪ লজিক (level4.js)
const LEVEL_NUM = 4;
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const input = { left: false, right: false, jump: false };
let jumpBuffer = 0;
let coyoteTime = 0;
let isDead = false;
let isWon = false;
let deadTimer = 0;
let levelDeaths = 0;
let lives = GameCommon.MAX_LIVES;
let animTime = 0;

// প্লেয়ার
const player = {
  x: 35, y: 310, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let headBlock = {};
let dominoTiles = [];
let mimicSpike = {};
let springPad = {};
let ceilingBeam = {};
let ceilingSpikes = {};
let door = {};

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;

  player.x = 35;
  player.y = 310;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // আসল প্ল্যাটফর্মগুলো
  platforms = [
    { x: 0, y: 370, w: 145, h: 80, solid: true },
    { x: 415, y: 370, w: 385, h: 80, solid: true }
  ];

  // ফাঁদ ১: অদৃশ্য মাথা-ঠোক্কর ব্লক (মাথা লাগলে ভেসে উঠবে)
  headBlock = {
    x: 146, y: 266, w: 42, h: 24,
    revealed: false
  };

  // ফাঁদ ২: ডমিনো সেতু (পা দিলে একটু পরেই একে একে নিচে ঝরে পড়বে)
  dominoTiles = [
    { x: 215, y: 370, w: 38, h: 18, triggered: false, wait: 0.22, vy: 0 },
    { x: 255, y: 370, w: 38, h: 18, triggered: false, wait: 0.22, vy: 0 },
    { x: 295, y: 370, w: 38, h: 18, triggered: false, wait: 0.22, vy: 0 },
    { x: 335, y: 370, w: 38, h: 18, triggered: false, wait: 0.22, vy: 0 },
    { x: 375, y: 370, w: 38, h: 18, triggered: false, wait: 0.22, vy: 0 }
  ];

  // ফাঁদ ৩: কপি-ক্যাট কাঁটা (প্লেয়ার লাফ দিলেই একই সাথে লাফ দেয়)
  mimicSpike = {
    x: 495, y: 340, w: 36, h: 30,
    groundY: 340, vy: 0, onGround: true
  };

  // ফাঁদ ৪: অতিরিক্ত বাউন্স ফাঁদ (Crazy Spring) ও ওপরের লুকানো ছাদের কাঁটা
  springPad = {
    x: 615, y: 358, w: 46, h: 12,
    bounceTimer: 0
  };
  ceilingBeam = { x: 590, y: 85, w: 96, h: 24, solid: true };
  ceilingSpikes = { x: 598, y: 109, w: 80, h: 28, revealed: false };

  // আসল দরজা
  door = { x: 724, y: 306, w: 44, h: 64 };

  updateDeathUI();
}

function updateDeathUI() {
  const state = GameCommon.loadGameState();
  document.getElementById('deathBadge').textContent = `💀 ${GameCommon.toBnNum(state.totalDeaths)}`;
  document.getElementById('livesBadge').textContent = GameCommon.renderHearts(lives);
}

function openRefillModal() {
  GameCommon.showOutOfLivesModal(() => {
    lives = GameCommon.MAX_LIVES;
    resetLevel();
  });
}

function killPlayer(reasonText) {
  if (isDead || isWon) return;
  isDead = true;
  levelDeaths += 1;
  lives = Math.max(0, lives - 1);

  GameCommon.addDeath();
  updateDeathUI();
  GameCommon.playSfx('die');

  const line = reasonText || GameCommon.getRandomDeathLine();
  GameCommon.showSpeechBubble(line, 2100);
  GameCommon.speakBangla(line, true);

  canvas.classList.remove('shake');
  void canvas.offsetWidth;
  canvas.classList.add('shake');

  if (lives <= 0) {
    deadTimer = 999;
    setTimeout(() => {
      openRefillModal();
    }, 750);
  } else {
    deadTimer = 1.05;
  }
}

function winLevel() {
  if (isWon || isDead) return;
  isWon = true;
  GameCommon.markLevelComplete(LEVEL_NUM);
  GameCommon.playSfx('win');

  const winLine = GameCommon.getRandomWinLine();
  document.getElementById('winMsg').textContent = winLine;
  GameCommon.speakBangla(winLine, false);
  document.getElementById('winModal').classList.add('show');
}

function rectHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function update(dt) {
  if (isWon) return;
  animTime += dt;

  if (isDead) {
    deadTimer -= dt;
    if (deadTimer <= 0 && lives > 0) resetLevel();
    return;
  }

  // ইনস্ট্যান্ট মুভমেন্ট
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const maxSpeed = 430;
  if (moveDir !== 0) {
    player.facing = moveDir;
    player.vx = moveDir * maxSpeed;
  } else {
    const friction = player.onGround ? 4200 : 2200;
    if (Math.abs(player.vx) <= friction * dt) player.vx = 0;
    else player.vx -= Math.sign(player.vx) * friction * dt;
  }

  if (input.jump) jumpBuffer = Math.max(jumpBuffer, 0.16);
  else jumpBuffer = Math.max(0, jumpBuffer - dt);

  if (player.onGround) coyoteTime = 0.14;
  else coyoteTime = Math.max(0, coyoteTime - dt);

  if (jumpBuffer > 0 && coyoteTime > 0) {
    player.vy = -575;
    player.onGround = false;
    jumpBuffer = 0;
    coyoteTime = 0;
    GameCommon.playSfx('jump');

    // ফাঁদ ৩: প্লেয়ার কাছাকাছি থেকে লাফ দিলে কপি-ক্যাট কাঁটাও লাফ দেবে
    const distToMimic = Math.abs((player.x + player.w / 2) - (mimicSpike.x + mimicSpike.w / 2));
    if (distToMimic < 115 && mimicSpike.onGround) {
      mimicSpike.vy = -610;
      mimicSpike.onGround = false;
    }
  }

  player.vy += 1450 * dt;
  if (player.vy > 820) player.vy = 820;

  // X মুভমেন্ট
  player.x += player.vx * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > W) { player.x = W - player.w; player.vx = 0; }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;

  // আসল প্ল্যাটফর্ম, ডমিনো সেতু ও (শো হলে) ছাদের বিমের কলিশন
  const allSolids = ceilingSpikes.revealed
    ? [...platforms, ceilingBeam, ...dominoTiles]
    : [...platforms, ...dominoTiles];

  for (const p of allSolids) {
    if (p.y > H + 40) continue;
    if (rectHit(player, p)) {
      if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 16) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;

        // ডমিনো টুকরোতে পা দিলেই কাউন্টডাউন শুরু
        if (dominoTiles.includes(p) && !p.triggered) {
          p.triggered = true;
        }
      } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // ফাঁদ ১: অদৃশ্য মাথা-ঠোক্কর ব্লক কলিশন
  if (rectHit(player, headBlock)) {
    if (player.vy < 0 && player.y - player.vy * dt >= headBlock.y + headBlock.h - 14) {
      player.y = headBlock.y + headBlock.h;
      player.vy = 180; // ধাক্কা খেয়ে নিচে পড়ে যাবে
      if (!headBlock.revealed) {
        headBlock.revealed = true;
        GameCommon.playSfx('die');
      }
    } else if (headBlock.revealed && player.vy >= 0 && player.y + player.h - player.vy * dt <= headBlock.y + 12) {
      player.y = headBlock.y - player.h;
      player.vy = 0;
      player.onGround = true;
    }
  }

  // ফাঁদ ২: ডমিনো সেতু একে একে নিচে পড়া
  for (const tile of dominoTiles) {
    if (tile.triggered) {
      tile.wait -= dt;
      if (tile.wait <= 0) {
        tile.vy += 1200 * dt;
        tile.y += tile.vy * dt;
      }
    }
  }

  // ফাঁদ ৩: কপি-ক্যাট কাঁটার ফিজিক্স
  if (!mimicSpike.onGround) {
    mimicSpike.vy += 1250 * dt;
    mimicSpike.y += mimicSpike.vy * dt;
    if (mimicSpike.y >= mimicSpike.groundY) {
      mimicSpike.y = mimicSpike.groundY;
      mimicSpike.vy = 0;
      mimicSpike.onGround = true;
    }
  }

  const mimicHitbox = {
    x: mimicSpike.x + 6,
    y: mimicSpike.y + 6,
    w: mimicSpike.w - 12,
    h: mimicSpike.h - 6
  };
  if (rectHit(player, mimicHitbox)) {
    killPlayer();
    return;
  }

  // ফাঁদ ৪: স্প্রিং প্যাডে পা দিলেই ওপরে ছুড়ে মারা + লুকানো কাঁটা শো হওয়া
  if (springPad.bounceTimer > 0) springPad.bounceTimer -= dt;
  if (player.vy >= 0 && rectHit(player, springPad)) {
    player.vy = -820;
    player.onGround = false;
    springPad.bounceTimer = 0.25;
    ceilingSpikes.revealed = true;
    GameCommon.playSfx('jump');
  }

  // ছাদের কাঁটায় লাগলে মৃত্যু (শো হওয়ার পর)
  const ceilSpikeBox = {
    x: ceilingSpikes.x + 5,
    y: ceilingSpikes.y,
    w: ceilingSpikes.w - 10,
    h: ceilingSpikes.h - 4
  };
  if (ceilingSpikes.revealed && rectHit(player, ceilSpikeBox)) {
    killPlayer();
    return;
  }

  // দরজায় পৌঁছালে জয়
  if (rectHit(player, door)) {
    winLevel();
    return;
  }

  // নিচে পড়ে গেলে মৃত্যু
  if (player.y > H + 40) {
    killPlayer();
  }
}

// কার্টুন ক্যারেক্টার ড্রয়িং
function drawPlayer() {
  const cx = player.x + player.w / 2;
  const bottom = player.y + player.h;
  const isMoving = Math.abs(player.vx) > 25 && player.onGround && !isDead;
  const swing = isMoving ? Math.sin(animTime * 20) * 5.5 : 0;

  ctx.save();
  ctx.translate(cx, bottom);
  ctx.scale(player.facing, 1);

  if (isDead) {
    ctx.globalAlpha = 0.72;
    ctx.rotate(-0.2);
  } else if (!player.onGround) {
    ctx.scale(0.92, 1.07);
  }

  // পা ও জুতা
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-10 - swing * 0.6, -7, 8, 7);
  ctx.fillRect(2 + swing * 0.6, -7, 8, 7);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-9 - swing * 0.6, -2, 8, 2);
  ctx.fillRect(3 + swing * 0.6, -2, 8, 2);

  // নীল শর্টস
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(-10, -13, 20, 7);

  // লাল টি-শার্ট
  ctx.fillStyle = isDead ? '#991b1b' : '#ff3b47';
  ctx.fillRect(-11, -24, 22, 12);
  ctx.fillStyle = '#ffd000';
  ctx.fillRect(-3, -21, 6, 4);

  // হাত
  ctx.fillStyle = '#fbc9a3';
  ctx.fillRect(-14, -22 - swing * 0.5, 4, 8);
  ctx.fillRect(10, -22 + swing * 0.5, 4, 8);

  // মাথা
  ctx.fillStyle = '#fbc9a3';
  ctx.beginPath();
  ctx.roundRect(-11, -39, 22, 17, 6);
  ctx.fill();
  ctx.strokeStyle = '#181920';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // কালো চুল
  ctx.fillStyle = '#1e1b24';
  ctx.beginPath();
  ctx.moveTo(-12, -33);
  ctx.quadraticCurveTo(-11, -43, 0, -42);
  ctx.quadraticCurveTo(11, -43, 12, -33);
  ctx.lineTo(10, -35);
  ctx.lineTo(4, -37);
  ctx.lineTo(-2, -35);
  ctx.lineTo(-8, -37);
  ctx.closePath();
  ctx.fill();

  // চোখ ও মুখ
  if (isDead) {
    ctx.strokeStyle = '#181920';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -33); ctx.lineTo(-1, -29);
    ctx.moveTo(-1, -33); ctx.lineTo(-5, -29);
    ctx.moveTo(3, -33); ctx.lineTo(7, -29);
    ctx.moveTo(7, -33); ctx.lineTo(3, -29);
    ctx.stroke();
    ctx.fillStyle = '#181920';
    ctx.fillRect(-2, -27, 6, 3);
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(-4, -33, 6, 6);
    ctx.fillRect(4, -33, 6, 6);
    ctx.fillStyle = '#181920';
    ctx.fillRect(-1, -32, 3, 4);
    ctx.fillRect(7, -32, 3, 4);
    ctx.fillRect(-4, -35, 6, 1.5);
    ctx.fillRect(4, -35, 6, 1.5);
    ctx.fillStyle = '#181920';
    ctx.fillRect(1, -26, 5, player.onGround ? 1.8 : 3);
  }

  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  // ব্যাকগ্রাউন্ড গ্রিড
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // আসল প্ল্যাটফর্ম
  for (const p of platforms) {
    ctx.fillStyle = '#2d3348';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffd000';
    ctx.fillRect(p.x, p.y, p.w, 6);
  }

  // ফাঁদ ১: অদৃশ্য ব্লক (মাথায় ঠোক্কর লাগলে তবেই দেখা যাবে)
  if (headBlock.revealed) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(headBlock.x, headBlock.y, headBlock.w, headBlock.h);
    ctx.strokeStyle = '#ff3b47';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(headBlock.x, headBlock.y, headBlock.w, headBlock.h);
    ctx.fillStyle = '#ffd000';
    ctx.font = 'bold 14px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', headBlock.x + headBlock.w / 2, headBlock.y + 17);
  }

  // ফাঁদ ২: ডমিনো সেতু
  for (const tile of dominoTiles) {
    if (tile.y > H + 40) continue;
    ctx.fillStyle = tile.triggered ? '#b45309' : '#2d3348';
    ctx.fillRect(tile.x, tile.y, tile.w, tile.h);
    ctx.fillStyle = tile.triggered ? '#f59e0b' : '#ffd000';
    ctx.fillRect(tile.x, tile.y, tile.w, 5);
  }

  // ফাঁদ ৩: কপি-ক্যাট কাঁটা
  const mCount = 3;
  const msw = mimicSpike.w / mCount;
  ctx.fillStyle = '#ff3b47';
  for (let i = 0; i < mCount; i++) {
    const sx = mimicSpike.x + i * msw;
    ctx.beginPath();
    ctx.moveTo(sx, mimicSpike.y + mimicSpike.h);
    ctx.lineTo(sx + msw / 2, mimicSpike.y);
    ctx.lineTo(sx + msw, mimicSpike.y + mimicSpike.h);
    ctx.closePath();
    ctx.fill();
  }

  // ফাঁদ ৪: স্প্রিং প্যাড
  const springOffset = springPad.bounceTimer > 0 ? -6 : 0;
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(springPad.x + 8, springPad.y + 5 + springOffset, springPad.w - 16, 7 - springOffset);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(springPad.x, springPad.y + springOffset, springPad.w, 7);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(springPad.x + 4, springPad.y + springOffset, springPad.w - 8, 2.5);

  // ছাদের বিম ও নিচের দিকে মুখ করা কাঁটা (লাফ দিলেই শো করবে)
  if (ceilingSpikes.revealed) {
    ctx.fillStyle = '#2d3348';
    ctx.fillRect(ceilingBeam.x, ceilingBeam.y, ceilingBeam.w, ceilingBeam.h);
    ctx.fillStyle = '#ff3b47';
    const cCount = 5;
    const csw = ceilingSpikes.w / cCount;
    for (let i = 0; i < cCount; i++) {
      const sx = ceilingSpikes.x + i * csw;
      ctx.beginPath();
      ctx.moveTo(sx, ceilingSpikes.y);
      ctx.lineTo(sx + csw / 2, ceilingSpikes.y + ceilingSpikes.h);
      ctx.lineTo(sx + csw, ceilingSpikes.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // দরজা
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // প্লেয়ার
  drawPlayer();
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// কীবোর্ড কন্ট্রোল
window.addEventListener('keydown', e => {
  if (['ArrowLeft', 'KeyA'].includes(e.code)) input.left = true;
  if (['ArrowRight', 'KeyD'].includes(e.code)) input.right = true;
  if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) {
    input.jump = true;
    jumpBuffer = 0.16;
    e.preventDefault();
  }
  if (e.code === 'KeyR' && lives > 0) resetLevel();
});
window.addEventListener('keyup', e => {
  if (['ArrowLeft', 'KeyA'].includes(e.code)) input.left = false;
  if (['ArrowRight', 'KeyD'].includes(e.code)) input.right = false;
  if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) input.jump = false;
});

// রক-সলিড মাল্টি-টাচ কন্ট্রোল
const btnMap = {
  left: document.getElementById('btnLeft'),
  right: document.getElementById('btnRight'),
  jump: document.getElementById('btnJump')
};

const controlsArea = document.querySelector('.controls');
const touchInputState = { left: false, right: false, jump: false };
const mouseInputState = { left: false, right: false, jump: false };

function syncTouchControls() {
  input.left = touchInputState.left || mouseInputState.left;
  input.right = touchInputState.right || mouseInputState.right;
  const wasJump = input.jump;
  input.jump = touchInputState.jump || mouseInputState.jump;

  if (input.jump && !wasJump) jumpBuffer = 0.16;

  btnMap.left.classList.toggle('active', input.left);
  btnMap.right.classList.toggle('active', input.right);
  btnMap.jump.classList.toggle('active', input.jump);
}

function handleTouches(e) {
  if (e.cancelable) e.preventDefault();

  touchInputState.left = false;
  touchInputState.right = false;
  touchInputState.jump = false;

  const touches = e.touches;
  for (let i = 0; i < touches.length; i++) {
    const t = touches[i];
    const el = document.elementFromPoint(t.clientX, t.clientY);
    if (!el) continue;

    if (el === btnMap.left || btnMap.left.contains(el)) {
      touchInputState.left = true;
    } else if (el === btnMap.right || btnMap.right.contains(el)) {
      touchInputState.right = true;
    } else if (el === btnMap.jump || btnMap.jump.contains(el)) {
      touchInputState.jump = true;
    }
  }
  syncTouchControls();
}

controlsArea.addEventListener('touchstart', handleTouches, { passive: false });
controlsArea.addEventListener('touchmove', handleTouches, { passive: false });
controlsArea.addEventListener('touchend', handleTouches, { passive: false });
controlsArea.addEventListener('touchcancel', handleTouches, { passive: false });

function bindMouse(el, key) {
  el.addEventListener('mousedown', (e) => {
    e.preventDefault();
    mouseInputState[key] = true;
    syncTouchControls();
  });
  window.addEventListener('mouseup', () => {
    if (mouseInputState[key]) {
      mouseInputState[key] = false;
      syncTouchControls();
    }
  });
}

bindMouse(btnMap.left, 'left');
bindMouse(btnMap.right, 'right');
bindMouse(btnMap.jump, 'jump');

window.addEventListener('blur', () => {
  touchInputState.left = touchInputState.right = touchInputState.jump = false;
  mouseInputState.left = mouseInputState.right = mouseInputState.jump = false;
  syncTouchControls();
});

// বাটন ইভেন্ট
document.getElementById('homeBtn').addEventListener('click', () => GameCommon.goHome());
document.getElementById('winHomeBtn').addEventListener('click', () => GameCommon.goHome());
document.getElementById('restartBtn').addEventListener('click', () => {
  GameCommon.playSfx('click');
  if (lives <= 0) {
    openRefillModal();
  } else {
    resetLevel();
  }
});
document.getElementById('replayBtn').addEventListener('click', () => {
  GameCommon.playSfx('click');
  document.getElementById('winModal').classList.remove('show');
  lives = GameCommon.MAX_LIVES;
  resetLevel();
});
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(5));

resetLevel();
requestAnimationFrame(loop);
