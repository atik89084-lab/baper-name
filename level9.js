// বাঁচলে বাপের নাম! — লেভেল ৯ লজিক (level9.js)
const LEVEL_NUM = 9;
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const WORLD_W = 1800; // আরও বড় স্ক্রলিং ম্যাপ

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
let camX = 0;
let onIce = false;
let impactTexts = [];

// প্লেয়ার
const player = {
  x: 34, y: 315, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let reverseZone = {};
let lasers = [];
let fakeFlag = {};
let flagSpikes = {};
let redButton = {};
let blueButton = {};
let blueTrapCrusher = {};
let ironGate = {};
let ghostBridge = {};
let endSaw = {};
let door = {};

function spawnImpactText(text, x, y, color = '#ffd000') {
  impactTexts.push({
    text, x, y, color,
    life: 0.72, maxLife: 0.72, scale: 1.35
  });
}

function triggerShake() {
  canvas.classList.remove('shake');
  void canvas.offsetWidth;
  canvas.classList.add('shake');
}

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;
  playerShattered = false;
  camX = 0;
  onIce = false;
  impactTexts = [];
  GameCommon.clearParticles();

  player.x = 34;
  player.y = 315;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // লম্বা প্ল্যাটফর্মগুলো
  platforms = [
    { x: 0, y: 375, w: 280, h: 75, ice: false },
    { x: 325, y: 375, w: 320, h: 75, ice: true },  // পিচ্ছিল বরফের মেঝে
    { x: 695, y: 375, w: 260, h: 75, ice: false },
    { x: 1005, y: 375, w: 360, h: 75, ice: false }, // লাল-নীল বাটন ও লোহার গেট এরিয়া
    { x: 1525, y: 375, w: 275, h: 75, ice: false }  // শেষ দরজার প্ল্যাটফর্ম
  ];

  // ফাঁদ ১: বরফের ওপর জ্বলা-নেভা লেজার
  lasers = [
    { x: 475, y: 120, w: 12, h: 255, active: true, timer: 0, onTime: 1.3, offTime: 1.25 },
    { x: 825, y: 120, w: 12, h: 255, active: false, timer: 0.4, onTime: 1.2, offTime: 1.2 }
  ];

  // ফাঁদ ২: উল্টো কন্ট্রোল জোন + লেজার কম্বো
  reverseZone = { x: 715, y: 215, w: 220, h: 160 };

  // ফাঁদ ৩: ভুয়া সবুজ চেকপয়েন্ট পতাকা (ছুঁলেই পাশে কাঁটা বের হবে!)
  fakeFlag = { x: 615, y: 315, w: 10, h: 60, triggered: false };
  flagSpikes = { x: 595, y: 347, w: 48, h: 28, active: false };

  // ফাঁদ ৪ (আসল চালাকি!): লাল বাটন চাপলে গেট খুলবে, নীল বাটন চাপলে মাথার ওপর ক্রাশার পড়বে!
  redButton = { x: 1065, y: 363, w: 42, h: 12, pressed: false };
  blueButton = { x: 1155, y: 363, w: 42, h: 12, pressed: false };

  blueTrapCrusher = {
    x: 1138, y: 80, w: 76, h: 56,
    startY: 80, maxY: 319,
    triggered: false, dropped: false, speedDown: 620
  };

  ironGate = {
    x: 1295, y: 215, w: 26, h: 160,
    open: false, baseY: 215
  };

  // ফাঁদ ৫: অদৃশ্য সেতু (কাছে এলেই হালকা ঝিলিক দিয়ে ভেসে উঠবে)
  ghostBridge = { x: 1395, y: 350, w: 105, h: 16, alpha: 0.08 };

  // শেষ প্ল্যাটফর্মে দ্রুত ঘূর্ণায়মান চাকা
  endSaw = {
    x: 1620, y: 357, r: 19,
    minX: 1550, maxX: 1700,
    vx: 190, angle: 0
  };

  // আসল দরজা
  door = { x: 1726, y: 311, w: 44, h: 64 };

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

  triggerShake();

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
  endSaw.angle += dt * 16;

  // "ধপাস!" লেখা অ্যানিমেশন
  for (let i = impactTexts.length - 1; i >= 0; i--) {
    const it = impactTexts[i];
    it.life -= dt;
    it.y -= 42 * dt;
    it.scale = Math.max(1.0, it.scale - dt * 1.4);
    if (it.life <= 0) impactTexts.splice(i, 1);
  }

  // লেজার টাইমার
  for (const lz of lasers) {
    lz.timer += dt;
    const limit = lz.active ? lz.onTime : lz.offTime;
    if (lz.timer >= limit) {
      lz.timer = 0;
      lz.active = !lz.active;
    }
  }

  // নীল বাটনের ক্রাশার চলাচল
  if (blueTrapCrusher.triggered && !blueTrapCrusher.dropped) {
    blueTrapCrusher.y += blueTrapCrusher.speedDown * dt;
    if (blueTrapCrusher.y >= blueTrapCrusher.maxY) {
      blueTrapCrusher.y = blueTrapCrusher.maxY;
      blueTrapCrusher.dropped = true;
      spawnImpactText('ধপাস!', blueTrapCrusher.x + blueTrapCrusher.w / 2, blueTrapCrusher.y + blueTrapCrusher.h - 16, '#ffd000');
      triggerShake();
    }
  }

  // লাল বাটন চাপলে লোহার গেট ওপরে উঠে খুলবে
  if (ironGate.open && ironGate.y > ironGate.baseY - 145) {
    ironGate.y = Math.max(ironGate.baseY - 145, ironGate.y - 260 * dt);
  }

  if (isDead) {
    deadTimer -= dt;
    if (deadTimer <= 0 && lives > 0) resetLevel();
    return;
  }

  // শেষ চাকা চলাচল
  endSaw.x += endSaw.vx * dt;
  if (endSaw.x <= endSaw.minX) {
    endSaw.x = endSaw.minX;
    endSaw.vx = Math.abs(endSaw.vx);
  } else if (endSaw.x >= endSaw.maxX) {
    endSaw.x = endSaw.maxX;
    endSaw.vx = -Math.abs(endSaw.vx);
  }

  // উল্টো কন্ট্রোল জোন চেক
  const inReverse = rectHit(player, reverseZone);
  let moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (inReverse) moveDir = -moveDir;

  const maxSpeed = 430;
  if (onIce) {
    const iceAccel = 1100;
    if (moveDir !== 0) {
      player.facing = moveDir;
      player.vx += moveDir * iceAccel * dt;
      if (Math.abs(player.vx) > maxSpeed) player.vx = Math.sign(player.vx) * maxSpeed;
    } else {
      const iceFriction = 260;
      if (Math.abs(player.vx) <= iceFriction * dt) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * iceFriction * dt;
    }
  } else {
    if (moveDir !== 0) {
      player.facing = moveDir;
      player.vx = moveDir * maxSpeed;
    } else {
      const friction = player.onGround ? 4200 : 2200;
      if (Math.abs(player.vx) <= friction * dt) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * friction * dt;
    }
  }

  if (input.jump) jumpBuffer = Math.max(jumpBuffer, 0.16);
  else jumpBuffer = Math.max(0, jumpBuffer - dt);

  if (player.onGround) coyoteTime = 0.14;
  else coyoteTime = Math.max(0, coyoteTime - dt);

  if (jumpBuffer > 0 && coyoteTime > 0) {
    player.vy = -575;
    player.onGround = false;
    onIce = false;
    jumpBuffer = 0;
    coyoteTime = 0;
    GameCommon.playSfx('jump');
  }

  player.vy += 1450 * dt;
  if (player.vy > 820) player.vy = 820;

  // X মুভমেন্ট + লোহার গেটে আটকে যাওয়া
  player.x += player.vx * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > WORLD_W) { player.x = WORLD_W - player.w; player.vx = 0; }

  if (rectHit(player, ironGate)) {
    if (player.vx > 0) player.x = ironGate.x - player.w;
    else if (player.vx < 0) player.x = ironGate.x + ironGate.w;
    player.vx = 0;
  }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;
  onIce = false;

  const allSolids = [...platforms, ghostBridge];
  for (const p of allSolids) {
    if (rectHit(player, p)) {
      if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 16) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
        onIce = !!p.ice;
      } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // ক্যামেরা প্লেয়ারকে অনুসরণ করবে
  const targetCamX = Math.max(0, Math.min(WORLD_W - W, player.x - W * 0.35));
  camX += (targetCamX - camX) * Math.min(1, dt * 8);

  // অদৃশ্য সেতু কাছে এলে হালকা ভেসে উঠবে
  const distBridge = Math.abs((player.x + player.w / 2) - (ghostBridge.x + ghostBridge.w / 2));
  const targetAlpha = distBridge < 145 ? 0.92 : 0.08;
  ghostBridge.alpha += (targetAlpha - ghostBridge.alpha) * Math.min(1, dt * 6);

  // ভুয়া চেকপয়েন্ট পতাকা ছুঁলে কাঁটা বের হবে
  if (!fakeFlag.triggered && rectHit(player, fakeFlag)) {
    fakeFlag.triggered = true;
    flagSpikes.active = true;
    GameCommon.showSpeechBubble('হাহা! ওটা চেকপয়েন্ট না ভাই!', 1400);
  }
  if (flagSpikes.active && rectHit(player, flagSpikes)) {
    killPlayer(null, true);
    return;
  }

  // লাল বাটন: চাপলেই গেট খুলবে!
  if (!redButton.pressed && rectHit(player, redButton)) {
    redButton.pressed = true;
    ironGate.open = true;
    GameCommon.playSfx('win');
    GameCommon.showSpeechBubble('সাব্বাস! লাল বাটনেই গেট খুলেছে!', 1600);
  }

  // নীল বাটন: চাপলেই ক্রাশার ধপাস!
  if (!blueButton.pressed && rectHit(player, blueButton)) {
    blueButton.pressed = true;
    blueTrapCrusher.triggered = true;
    GameCommon.showSpeechBubble('ওহ! নীল বাটন তো ফাঁদ ছিল!', 1400);
  }

  if (blueTrapCrusher.triggered && rectHit(player, blueTrapCrusher)) {
    spawnImpactText('ধপাস!', blueTrapCrusher.x + blueTrapCrusher.w / 2, player.y - 8, '#ff5c66');
    killPlayer(null, true);
    return;
  }

  // লেজারে লাগলেই ছিন্নবিচ্ছিন্ন!
  for (const lz of lasers) {
    if (lz.active && rectHit(player, lz)) {
      killPlayer(null, true);
      return;
    }
  }

  // শেষ চাকায় লাগলেই দেহ ছিন্নবিচ্ছিন্ন!
  if (circleRectHit(endSaw.x, endSaw.y, endSaw.r - 3, player)) {
    killPlayer(null, true);
    return;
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

function drawSaw() {
  ctx.save();
  ctx.translate(endSaw.x, endSaw.y);
  ctx.rotate(endSaw.angle);

  const teeth = 10;
  ctx.fillStyle = '#fca5a5';
  ctx.strokeStyle = '#ff3b47';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const outerR = endSaw.r + 5;
    const innerR = endSaw.r - 4;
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

function drawImpactTexts() {
  for (const it of impactTexts) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.scale(it.scale, it.scale);
    ctx.globalAlpha = Math.max(0, it.life / it.maxLife);
    ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#181920';
    ctx.strokeText(it.text, 0, 0);
    ctx.fillStyle = it.color;
    ctx.fillText(it.text, 0, 0);
    ctx.restore();
  }
}

function draw(dt) {
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.translate(-camX, 0);

  // ব্যাকগ্রাউন্ড গ্রিড
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < WORLD_W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke();
  }

  // উল্টো কন্ট্রোল জোন
  ctx.save();
  ctx.fillStyle = 'rgba(255, 59, 71, 0.12)';
  ctx.fillRect(reverseZone.x, reverseZone.y, reverseZone.w, reverseZone.h);
  ctx.strokeStyle = 'rgba(255, 59, 71, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(reverseZone.x, reverseZone.y, reverseZone.w, reverseZone.h);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 122, 130, 0.9)';
  ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⇄', reverseZone.x + reverseZone.w / 2, reverseZone.y + 24);
  ctx.restore();

  // প্ল্যাটফর্মগুলো (বরফসহ)
  for (const p of platforms) {
    if (p.ice) {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.fillRect(p.x + 24, p.y + 16, 48, 4);
      ctx.fillRect(p.x + 150, p.y + 24, 62, 4);
      ctx.fillRect(p.x + 250, p.y + 14, 42, 4);
    } else {
      ctx.fillStyle = '#2d3348';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#ffd000';
      ctx.fillRect(p.x, p.y, p.w, 6);
    }
  }

  // অদৃশ্য সেতু
  ctx.save();
  ctx.globalAlpha = ghostBridge.alpha;
  ctx.fillStyle = '#0e7490';
  ctx.fillRect(ghostBridge.x, ghostBridge.y, ghostBridge.w, ghostBridge.h);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(ghostBridge.x, ghostBridge.y, ghostBridge.w, 5);
  ctx.restore();

  // ভুয়া চেকপয়েন্ট পতাকা ও কাঁটা
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(fakeFlag.x, fakeFlag.y, 4, fakeFlag.h);
  ctx.fillStyle = fakeFlag.triggered ? '#ff3b47' : '#22c55e';
  ctx.beginPath();
  ctx.moveTo(fakeFlag.x + 4, fakeFlag.y);
  ctx.lineTo(fakeFlag.x + 30, fakeFlag.y + 12);
  ctx.lineTo(fakeFlag.x + 4, fakeFlag.y + 24);
  ctx.closePath();
  ctx.fill();

  if (flagSpikes.active) {
    const count = 4;
    const sw = flagSpikes.w / count;
    ctx.fillStyle = '#ff3b47';
    for (let i = 0; i < count; i++) {
      const sx = flagSpikes.x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, 375);
      ctx.lineTo(sx + sw / 2, 345);
      ctx.lineTo(sx + sw, 375);
      ctx.closePath();
      ctx.fill();
    }
  }

  // লাল বাটন (আসল — গেট খুলবে)
  const rH = redButton.pressed ? 5 : redButton.h;
  ctx.fillStyle = '#ff3b47';
  ctx.fillRect(redButton.x, 375 - rH, redButton.w, rH);
  ctx.strokeStyle = '#fecaca';
  ctx.lineWidth = 2;
  ctx.strokeRect(redButton.x, 375 - rH, redButton.w, rH);

  // নীল বাটন (ফাঁদ — ক্রাশার পড়বে!)
  const bH = blueButton.pressed ? 5 : blueButton.h;
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(blueButton.x, 375 - bH, blueButton.w, bH);
  ctx.strokeStyle = '#bfdbfe';
  ctx.lineWidth = 2;
  ctx.strokeRect(blueButton.x, 375 - bH, blueButton.w, bH);

  // নীল বাটনের ক্রাশার
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(blueTrapCrusher.x + blueTrapCrusher.w / 2, 0);
  ctx.lineTo(blueTrapCrusher.x + blueTrapCrusher.w / 2, blueTrapCrusher.y);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.fillRect(blueTrapCrusher.x, blueTrapCrusher.y, blueTrapCrusher.w, blueTrapCrusher.h);
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(blueTrapCrusher.x, blueTrapCrusher.y, blueTrapCrusher.w, blueTrapCrusher.h);

  const cTeeth = 4;
  const ctw = blueTrapCrusher.w / cTeeth;
  ctx.fillStyle = '#ff3b47';
  for (let i = 0; i < cTeeth; i++) {
    const tx = blueTrapCrusher.x + i * ctw;
    ctx.beginPath();
    ctx.moveTo(tx, blueTrapCrusher.y + blueTrapCrusher.h);
    ctx.lineTo(tx + ctw / 2, blueTrapCrusher.y + blueTrapCrusher.h + 10);
    ctx.lineTo(tx + ctw, blueTrapCrusher.y + blueTrapCrusher.h);
    ctx.closePath();
    ctx.fill();
  }

  // লোহার গেট
  ctx.fillStyle = '#475569';
  ctx.fillRect(ironGate.x, ironGate.y, ironGate.w, ironGate.h);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(ironGate.x, ironGate.y, ironGate.w, ironGate.h);
  ctx.fillStyle = '#1e293b';
  for (let gy = ironGate.y + 18; gy < ironGate.y + ironGate.h - 10; gy += 22) {
    ctx.fillRect(ironGate.x + 5, gy, ironGate.w - 10, 6);
  }

  // জ্বলা-নেভা লেজার বিম
  for (const lz of lasers) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(lz.x - 6, lz.y - 10, lz.w + 12, 12);
    ctx.fillRect(lz.x - 6, lz.y + lz.h - 2, lz.w + 12, 12);

    if (lz.active) {
      ctx.fillStyle = 'rgba(255, 59, 71, 0.35)';
      ctx.fillRect(lz.x - 4, lz.y, lz.w + 8, lz.h);
      ctx.fillStyle = '#ff3b47';
      ctx.fillRect(lz.x + 2, lz.y, lz.w - 4, lz.h);
    } else {
      ctx.strokeStyle = 'rgba(255, 59, 71, 0.25)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(lz.x + lz.w / 2, lz.y);
      ctx.lineTo(lz.x + lz.w / 2, lz.y + lz.h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // শেষ চাকা ও দরজা
  drawSaw();

  ctx.fillStyle = '#22c55e';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // প্লেয়ার, কমন পার্টিকেল ও "ধপাস!"
  drawPlayer();
  GameCommon.updateAndDrawParticles(ctx, dt);
  drawImpactTexts();

  ctx.restore();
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
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(10));

resetLevel();
requestAnimationFrame(loop);
