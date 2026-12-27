// বাঁচলে বাপের নাম! — লেভেল ৬ লজিক (level6.js)
const LEVEL_NUM = 6;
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
let playerShattered = false;

// প্লেয়ার
const player = {
  x: 34, y: 315, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let fakeFloor = {};
let reverseZone = {};
let sawWheel = {};
let upperDomino = [];
let upperWindZone = {};
let windLines = [];
let door = {};

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;
  playerShattered = false;
  GameCommon.clearParticles();

  player.x = 34;
  player.y = 315;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // ২-তলা প্ল্যাটফর্ম ডিজাইন
  platforms = [
    // নিচতলা
    { x: 0, y: 375, w: 155, h: 75 },
    { x: 245, y: 375, w: 235, h: 75 },
    { x: 525, y: 375, w: 275, h: 75 },
    // ওপরতলায় ওঠার ধাপ (ডানদিক)
    { x: 705, y: 302, w: 80, h: 16 },
    { x: 615, y: 232, w: 82, h: 16 },
    // ওপরতলা (ডান থেকে বামে ফেরার পথ)
    { x: 515, y: 170, w: 110, h: 18 },
    { x: 0, y: 170, w: 175, h: 18 }
  ];

  // ফাঁদ ১: নিচতলার নকল সবুজ ফ্লোর (পা দিলেই ফাঁকা হয়ে যাবে)
  fakeFloor = { x: 155, y: 375, w: 90, h: 75, fallen: false, alpha: 1 };

  // ফাঁদ ২: উল্টো কন্ট্রোল জোন (প্রথমবার! ঢুকলেই বাম ↔ ডান উল্টে যাবে)
  reverseZone = { x: 270, y: 255, w: 185, h: 120 };

  // ফাঁদ ৩: নিচতলার ডানদিকে ঘূর্ণায়মান করাত চাকা
  sawWheel = {
    x: 605, y: 360, r: 18,
    minX: 548, maxX: 695,
    vx: 108, angle: 0
  };

  // ফাঁদ ৪: ওপরতলার ডমিনো সেতু (বামদিকে ফেরার সময় দাঁড়ালেই ঝরে পড়বে)
  upperDomino = [
    { x: 460, y: 170, w: 50, h: 16, triggered: false, wait: 0.25, vy: 0 },
    { x: 404, y: 170, w: 50, h: 16, triggered: false, wait: 0.25, vy: 0 },
    { x: 348, y: 170, w: 50, h: 16, triggered: false, wait: 0.25, vy: 0 },
    { x: 292, y: 170, w: 50, h: 16, triggered: false, wait: 0.25, vy: 0 },
    { x: 236, y: 170, w: 50, h: 16, triggered: false, wait: 0.25, vy: 0 },
    { x: 180, y: 170, w: 50, h: 16, triggered: false, wait: 0.25, vy: 0 }
  ];

  // ফাঁদ ৫: ওপরতলায় বাম থেকে ডানে উল্টো বাতাস (ফেরার পথে বাধা দেবে)
  upperWindZone = { x: 175, y: 40, w: 345, h: 130, pushX: 90 };
  windLines = [];
  for (let i = 0; i < 7; i++) {
    windLines.push({
      x: upperWindZone.x + Math.random() * upperWindZone.w,
      y: upperWindZone.y + 18 + Math.random() * (upperWindZone.h - 30),
      len: 22 + Math.random() * 24,
      speed: 220 + Math.random() * 120
    });
  }

  // আসল দরজা (ওপরতলার বাম কোণে)
  door = { x: 38, y: 106, w: 44, h: 64 };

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

function killPlayer(reasonText, shatter = false) {
  if (isDead || isWon) return;
  isDead = true;
  levelDeaths += 1;
  lives = Math.max(0, lives - 1);

  if (shatter) {
    playerShattered = true;
    GameCommon.spawnShatter(player.x + player.w / 2, player.y + player.h / 2);
  }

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
    }, 850);
  } else {
    deadTimer = shatter ? 1.15 : 1.05;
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

function circleRectHit(cx, cy, r, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) < (r * r);
}

function update(dt) {
  if (isWon) return;
  animTime += dt;

  // ওপরতলার বাতাসের রেখা ও চাকার ঘূর্ণন
  for (const wl of windLines) {
    wl.x += wl.speed * dt;
    if (wl.x > upperWindZone.x + upperWindZone.w) {
      wl.x = upperWindZone.x - wl.len;
      wl.y = upperWindZone.y + 18 + Math.random() * (upperWindZone.h - 30);
    }
  }
  sawWheel.angle += dt * 10;

  if (isDead) {
    deadTimer -= dt;
    if (deadTimer <= 0 && lives > 0) resetLevel();
    return;
  }

  // ঘূর্ণায়মান চাকা চলাচল
  sawWheel.x += sawWheel.vx * dt;
  if (sawWheel.x <= sawWheel.minX) {
    sawWheel.x = sawWheel.minX;
    sawWheel.vx = Math.abs(sawWheel.vx);
  } else if (sawWheel.x >= sawWheel.maxX) {
    sawWheel.x = sawWheel.maxX;
    sawWheel.vx = -Math.abs(sawWheel.vx);
  }

  // উল্টো কন্ট্রোল জোন চেক
  const inReverse = rectHit(player, reverseZone);
  let moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (inReverse) moveDir = -moveDir;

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
  if (player.vy > 820) player.vy = 820;

  // ওপরতলার উল্টো বাতাসের ধাক্কা
  const windPush = rectHit(player, upperWindZone) ? upperWindZone.pushX : 0;

  // X মুভমেন্ট
  player.x += (player.vx + windPush) * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > W) { player.x = W - player.w; player.vx = 0; }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;

  const allSolids = [...platforms, ...upperDomino];
  for (const p of allSolids) {
    if (p.y > H + 40) continue;
    if (rectHit(player, p)) {
      if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 16) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;

        if (upperDomino.includes(p) && !p.triggered) {
          p.triggered = true;
        }
      } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // ফাঁদ ১: নকল সবুজ ফ্লোরে পা দিলেই ভ্যানিশ হয়ে যাবে
  if (!fakeFloor.fallen && rectHit(player, fakeFloor)) {
    fakeFloor.fallen = true;
  }
  if (fakeFloor.fallen && fakeFloor.alpha > 0) {
    fakeFloor.alpha = Math.max(0, fakeFloor.alpha - dt * 5);
  }

  // ফাঁদ ৩: ঘূর্ণায়মান চাকায় লাগলেই দেহ ছিন্নবিচ্ছিন্ন!
  if (circleRectHit(sawWheel.x, sawWheel.y, sawWheel.r - 3, player)) {
    killPlayer(null, true);
    return;
  }

  // ফাঁদ ৪: ওপরতলার ডমিনো সেতু একে একে নিচে পড়া
  for (const tile of upperDomino) {
    if (tile.triggered) {
      tile.wait -= dt;
      if (tile.wait <= 0) {
        tile.vy += 1200 * dt;
        tile.y += tile.vy * dt;
      }
    }
  }

  // আসল দরজায় পৌঁছালে জয়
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
  if (playerShattered) return;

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

function drawSawWheel() {
  ctx.save();
  ctx.translate(sawWheel.x, sawWheel.y);
  ctx.rotate(sawWheel.angle);

  const teeth = 10;
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const outerR = sawWheel.r + 5;
    const innerR = sawWheel.r - 4;
    if (i === 0) ctx.moveTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    else ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * innerR, Math.sin(a2) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff3b47';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function draw(dt) {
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

  // উল্টো কন্ট্রোল জোন (লাল ড্যাশ বর্ডার)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 59, 71, 0.12)';
  ctx.fillRect(reverseZone.x, reverseZone.y, reverseZone.w, reverseZone.h);
  ctx.strokeStyle = 'rgba(255, 59, 71, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(reverseZone.x, reverseZone.y, reverseZone.w, reverseZone.h);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 122, 130, 0.85)';
  ctx.font = 'bold 16px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⇄', reverseZone.x + reverseZone.w / 2, reverseZone.y + 24);
  ctx.restore();

  // ওপরতলার উল্টো বাতাসের রেখা
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.38)';
  ctx.lineWidth = 2;
  for (const wl of windLines) {
    ctx.beginPath();
    ctx.moveTo(wl.x, wl.y);
    ctx.lineTo(wl.x + wl.len, wl.y);
    ctx.stroke();
  }

  // আসল প্ল্যাটফর্ম
  for (const p of platforms) {
    ctx.fillStyle = '#2d3348';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffd000';
    ctx.fillRect(p.x, p.y, p.w, 6);
  }

  // নকল সবুজ ফ্লোর
  if (fakeFloor.alpha > 0) {
    ctx.save();
    ctx.globalAlpha = fakeFloor.alpha;
    ctx.fillStyle = '#14532d';
    ctx.fillRect(fakeFloor.x, fakeFloor.y, fakeFloor.w, fakeFloor.h);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(fakeFloor.x, fakeFloor.y, fakeFloor.w, 6);
    ctx.restore();
  }

  // ওপরতলার ডমিনো সেতু
  for (const tile of upperDomino) {
    if (tile.y > H + 40) continue;
    ctx.fillStyle = tile.triggered ? '#b45309' : '#2d3348';
    ctx.fillRect(tile.x, tile.y, tile.w, tile.h);
    ctx.fillStyle = tile.triggered ? '#f59e0b' : '#ffd000';
    ctx.fillRect(tile.x, tile.y, tile.w, 5);
  }

  // ঘূর্ণায়মান চাকা
  drawSawWheel();

  // আসল দরজা (ওপরতলার বাম কোণে)
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // প্লেয়ার ও কমন ছিন্নবিচ্ছিন্ন পার্টিকেল
  drawPlayer();
  GameCommon.updateAndDrawParticles(ctx, dt);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw(dt);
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
  if (lives <= 0) {
    openRefillModal();
  } else {
    resetLevel();
  }
});
document.getElementById('replayBtn').addEventListener('click', () => {
  document.getElementById('winModal').classList.remove('show');
  lives = GameCommon.MAX_LIVES;
  resetLevel();
});
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(7));

resetLevel();
requestAnimationFrame(loop);
