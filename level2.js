// বাঁচলে বাপের নাম! — লেভেল ২ লজিক (level2.js)
const LEVEL_NUM = 2;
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
let realDoorVisible = false;

// প্লেয়ার
const player = {
  x: 40, y: 310, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let fakeCheckpoint = {};
let dropBlock = {};
let movePlatform = {};
let fakeDoor = {};
let fakeDoorSpike = {};
let realDoor = {};

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;
  realDoorVisible = false;

  player.x = 40;
  player.y = 310;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // আসল প্ল্যাটফর্মগুলো
  platforms = [
    { x: 0, y: 370, w: 185, h: 80, solid: true },
    { x: 250, y: 370, w: 155, h: 80, solid: true },
    { x: 560, y: 370, w: 240, h: 80, solid: true },
    // আসল দরজায় ওঠার ওপরের ধাপ
    { x: 590, y: 265, w: 72, h: 16, solid: true },
    { x: 690, y: 195, w: 110, h: 18, solid: true }
  ];

  // ফাঁদ ১: ভুয়া চেকপয়েন্ট + ওপর থেকে পড়া ভারী ব্লক (ধপাস!)
  fakeCheckpoint = { x: 318, y: 312, w: 26, h: 58, triggered: false, delay: 0 };
  dropBlock = { x: 298, y: -60, w: 66, h: 48, active: false, vy: 0 };

  // ফাঁদ ২: পা দিলেই নিচে নেমে যাওয়া প্ল্যাটফর্ম
  movePlatform = { x: 432, y: 345, w: 96, h: 18, startY: 345, triggered: false, falling: false, wait: 0.22 };

  // ফাঁদ ৩: নকল দরজা (নিচে সহজ জায়গায়) + কাঁটা
  fakeDoor = { x: 708, y: 306, w: 44, h: 64, sprung: false };
  fakeDoorSpike = { x: 690, y: 370, w: 78, h: 34, rise: 0 };

  // আসল দরজা (ওপরে ডানদিকে — শুরুতে হাইড থাকবে)
  realDoor = { x: 724, y: 131, w: 44, h: 64 };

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

  // ইনস্ট্যান্ট মুভমেন্ট (এখন আর উল্টো হবে না)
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

  const allSolids = [...platforms, movePlatform];
  for (const p of allSolids) {
    if (p === movePlatform && movePlatform.y > H + 20) continue;
    if (rectHit(player, p)) {
      if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 16) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;

        if (p === movePlatform && !movePlatform.triggered) {
          movePlatform.triggered = true;
        }
      } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // ফাঁদ ২: নড়ন্ত প্ল্যাটফর্ম ধসে পড়া
  if (movePlatform.triggered) {
    movePlatform.wait -= dt;
    if (movePlatform.wait <= 0) {
      movePlatform.falling = true;
      movePlatform.y += 280 * dt;
    }
  }

  // ফাঁদ ১: ভুয়া চেকপয়েন্ট ছুঁলেই ওপর থেকে ব্লক পড়া
  if (!fakeCheckpoint.triggered && rectHit(player, fakeCheckpoint)) {
    fakeCheckpoint.triggered = true;
    fakeCheckpoint.delay = 0.28;
  }
  if (fakeCheckpoint.triggered && !dropBlock.active) {
    fakeCheckpoint.delay -= dt;
    if (fakeCheckpoint.delay <= 0) {
      dropBlock.active = true;
    }
  }
  if (dropBlock.active) {
    dropBlock.vy += 1700 * dt;
    dropBlock.y += dropBlock.vy * dt;
    if (dropBlock.y + dropBlock.h > 370) {
      dropBlock.y = 370 - dropBlock.h;
      dropBlock.vy = 0;
    }
    if (rectHit(player, dropBlock)) {
      killPlayer();
      return;
    }
  }

  // ফাঁদ ৩: নকল দরজার কাছে ঝাঁপ দিলেই কাঁটা বের হবে + হাইড থাকা আসল দরজা শো করবে
  const nearFakeDoor = Math.abs((player.x + player.w / 2) - (fakeDoor.x + fakeDoor.w / 2)) < 115 && player.y > 200;
  const isJumping = !player.onGround || player.vy < 0 || input.jump;
  if (!fakeDoor.sprung && nearFakeDoor && isJumping) {
    fakeDoor.sprung = true;
    realDoorVisible = true;
  }

  if (fakeDoor.sprung && fakeDoorSpike.rise < fakeDoorSpike.h) {
    fakeDoorSpike.rise = Math.min(fakeDoorSpike.h, fakeDoorSpike.rise + 380 * dt);
  }
  const activeFakeSpike = {
    x: fakeDoorSpike.x + 6,
    y: fakeDoorSpike.y - fakeDoorSpike.rise + 6,
    w: fakeDoorSpike.w - 12,
    h: Math.max(0, fakeDoorSpike.rise - 6)
  };
  if (fakeDoorSpike.rise > 8 && rectHit(player, activeFakeSpike)) {
    killPlayer();
    return;
  }

  // আসল দরজা শো হলে ওটায় পৌঁছালে জয়
  if (realDoorVisible && rectHit(player, realDoor)) {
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

  // আসল প্ল্যাটফর্ম
  for (const p of platforms) {
    ctx.fillStyle = '#2d3348';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffd000';
    ctx.fillRect(p.x, p.y, p.w, 6);
  }

  // ধসে যাওয়া প্ল্যাটফর্ম
  ctx.fillStyle = movePlatform.triggered ? '#b45309' : '#3b425c';
  ctx.fillRect(movePlatform.x, movePlatform.y, movePlatform.w, movePlatform.h);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(movePlatform.x, movePlatform.y, movePlatform.w, 5);


  // ওপর থেকে পড়া ভারী ব্লক (ধপাস!)
  if (dropBlock.active || dropBlock.y > -50) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(dropBlock.x, dropBlock.y, dropBlock.w, dropBlock.h);
    ctx.strokeStyle = '#ff3b47';
    ctx.lineWidth = 3;
    ctx.strokeRect(dropBlock.x, dropBlock.y, dropBlock.w, dropBlock.h);
    ctx.fillStyle = '#ff3b47';
    ctx.font = 'bold 20px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ধপাস!', dropBlock.x + dropBlock.w / 2, dropBlock.y + 30);
  }

  // নকল দরজা
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(fakeDoor.x, fakeDoor.y, fakeDoor.w, fakeDoor.h);
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 3;
  ctx.strokeRect(fakeDoor.x, fakeDoor.y, fakeDoor.w, fakeDoor.h);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(fakeDoor.x + fakeDoor.w - 10, fakeDoor.y + fakeDoor.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // নকল দরজার কাঁটা
  if (fakeDoorSpike.rise > 1) {
    const count = 4;
    const sw = fakeDoorSpike.w / count;
    ctx.fillStyle = '#ff3b47';
    for (let i = 0; i < count; i++) {
      const sx = fakeDoorSpike.x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, fakeDoorSpike.y);
      ctx.lineTo(sx + sw / 2, fakeDoorSpike.y - fakeDoorSpike.rise);
      ctx.lineTo(sx + sw, fakeDoorSpike.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // আসল দরজা (ঝাঁপ দিয়ে ট্র্যাপ ট্রিগার করলে তবেই শো করবে)
  if (realDoorVisible) {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(realDoor.x, realDoor.y, realDoor.w, realDoor.h);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.strokeRect(realDoor.x, realDoor.y, realDoor.w, realDoor.h);
    ctx.fillStyle = '#181920';
    ctx.beginPath();
    ctx.arc(realDoor.x + realDoor.w - 10, realDoor.y + realDoor.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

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
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(3));

resetLevel();
requestAnimationFrame(loop);
