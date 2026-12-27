// বাঁচলে বাপের নাম! — লেভেল ১ লজিক (level1.js)
const LEVEL_NUM = 1;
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
  x: 55, y: 310, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

// লেভেল ১-এর ম্যাপ ও ফাঁদ
let platforms = [];
let spike = {};
let door = {};
let fakeFloor = {};

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;
  player.x = 55;
  player.y = 310;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  platforms = [
    { x: 0, y: 370, w: 290, h: 80, solid: true },
    { x: 400, y: 370, w: 400, h: 80, solid: true },
    { x: 290, y: 310, w: 110, h: 18, solid: true }
  ];

  // ফাঁদ ১: পা দিলেই ধসে যাওয়া ভুয়া মেঝে
  fakeFloor = { x: 290, y: 370, w: 110, h: 80, triggered: false, fallY: 0 };

  // ফাঁদ ২: কাছে গেলেই হঠাৎ উঠে আসা কাঁটা
  spike = { x: 480, y: 370, w: 42, h: 34, rise: 0, triggered: false };

  // ফাঁদ ৩: কাছে গেলেই এক ধাপ পালিয়ে যাওয়া দরজা
  door = { x: 650, y: 306, w: 44, h: 64, fled: false, targetX: 650 };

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
    deadTimer = 999; // অ্যাড দেখে লাইফ না নেওয়া পর্যন্ত আটকে থাকবে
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

  // ইনস্ট্যান্ট মুভমেন্ট (মাটিতে ও শূন্যে একই রকম ফাস্ট রেসপন্স)
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const maxSpeed = 430;

  if (moveDir !== 0) {
    player.facing = moveDir;
    // দিক বদলালে বা শূন্যে থাকলে সঙ্গে সঙ্গে স্পিড ধরবে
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
    player.vy = -570;
    player.onGround = false;
    jumpBuffer = 0;
    coyoteTime = 0;
    GameCommon.playSfx('jump');
  }

  player.vy += 1450 * dt;
  if (player.vy > 800) player.vy = 800;

  // X মুভমেন্ট
  player.x += player.vx * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > W) { player.x = W - player.w; player.vx = 0; }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;

  for (const p of platforms) {
    if (!p.solid) continue;
    if (rectHit(player, p)) {
      if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 14) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
      } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // ফাঁদ ১: ভুয়া মেঝে ধসে পড়া
  if (!fakeFloor.triggered && player.x + player.w > fakeFloor.x + 18 && player.y + player.h > fakeFloor.y - 4) {
    fakeFloor.triggered = true;
  }
  if (fakeFloor.triggered) {
    fakeFloor.fallY += 500 * dt;
  }

  // ফাঁদ ২: কাঁটা হঠাৎ উঠে আসা
  if (!spike.triggered && player.x + player.w > spike.x - 58) {
    spike.triggered = true;
  }
  if (spike.triggered && spike.rise < spike.h) {
    spike.rise = Math.min(spike.h, spike.rise + 300 * dt);
  }

  const activeSpikeBox = {
    x: spike.x + 5,
    y: spike.y - spike.rise + 6,
    w: spike.w - 10,
    h: Math.max(0, spike.rise - 6)
  };
  if (spike.rise > 8 && rectHit(player, activeSpikeBox)) {
    killPlayer();
    return;
  }

  // ফাঁদ ৩: দরজা পালানো
  if (!door.fled && Math.abs(player.x - door.x) < 68 && player.y > 260) {
    door.fled = true;
    door.targetX = 725;
    GameCommon.showSpeechBubble('হাহা! এত সহজে ধরবি?', 1400);
  }
  if (door.x < door.targetX) {
    door.x = Math.min(door.targetX, door.x + 400 * dt);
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

// আপডেটেড কার্টুন ক্যারেক্টার ড্রয়িং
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

  // নির্দেশনা টেক্সট
  ctx.fillStyle = 'rgba(255, 208, 0, 0.78)';
  ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('সাবধান! সব মেঝে কিন্তু আসল না 👀', W / 2, 42);

  // আসল প্ল্যাটফর্ম
  for (const p of platforms) {
    ctx.fillStyle = '#2d3348';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffd000';
    ctx.fillRect(p.x, p.y, p.w, 6);
  }

  // ভুয়া মেঝে
  ctx.save();
  ctx.translate(0, fakeFloor.fallY);
  ctx.fillStyle = '#2d3348';
  ctx.fillRect(fakeFloor.x, fakeFloor.y, fakeFloor.w, fakeFloor.h);
  ctx.fillStyle = '#e6b800';
  ctx.fillRect(fakeFloor.x, fakeFloor.y, fakeFloor.w, 6);
  ctx.restore();

  // কাঁটা (Spikes)
  if (spike.rise > 1) {
    const count = 3;
    const sw = spike.w / count;
    ctx.fillStyle = '#ff3b47';
    for (let i = 0; i < count; i++) {
      const sx = spike.x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, spike.y);
      ctx.lineTo(sx + sw / 2, spike.y - spike.rise);
      ctx.lineTo(sx + sw, spike.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // দরজা
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 3;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // আপডেটেড ক্যারেক্টার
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

// রক-সলিড মাল্টি-টাচ কন্ট্রোল (লাফ + বামে/ডানে একসাথে ইনস্ট্যান্ট কাজ করবে)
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

// ডেস্কটপ মাউস সাপোর্ট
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

// ট্যাব বা স্ক্রিন পরিবর্তন হলে ইনপুট ক্লিয়ার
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
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(2));

resetLevel();
requestAnimationFrame(loop);
