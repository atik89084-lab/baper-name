// বাঁচলে বাপের নাম! — লেভেল ১০ লজিক (ফাইনাল: ফাঁদের রাজ্য)
const LEVEL_NUM = 10;
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const WORLD_W = 2000; // বিশাল ফাইনাল ম্যাপ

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
let impactTexts = [];

const player = {
  x: 68, y: 315, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let crushers = [];
let popupSpikes = [];
let lasers = [];
let rushSaws = [];
let ghostBridge = {};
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
  impactTexts = [];
  GameCommon.clearParticles();

  player.x = 68;
  player.y = 315;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // প্ল্যাটফর্মগুলো
  platforms = [
    { x: 0, y: 375, w: 460, h: 75 },
    { x: 520, y: 375, w: 390, h: 75 },
    { x: 965, y: 375, w: 410, h: 75 },
    { x: 1555, y: 375, w: 445, h: 75 } // ফাইনাল অ্যারেনা
  ];

  // ওপর থেকে ক্রাশার ব্লক
  crushers = [
    { x: 255, y: 80, w: 68, h: 52, startY: 80, maxY: 323, state: 'wait', timer: 0.45, speedDown: 560, speedUp: 165 },
    { x: 735, y: 80, w: 68, h: 52, startY: 80, maxY: 323, state: 'wait', timer: 0.85, speedDown: 600, speedUp: 175 },
    { x: 1170, y: 80, w: 72, h: 52, startY: 80, maxY: 323, state: 'wait', timer: 0.35, speedDown: 620, speedUp: 185 }
  ];

  // নিচ থেকে হঠাৎ উঠে আসা পপ-আপ কাঁটা
  popupSpikes = [
    { x: 180, w: 42, h: 0, maxH: 30, triggerX: 140, active: false },
    { x: 645, w: 48, h: 0, maxH: 32, triggerX: 595, active: false },
    { x: 1080, w: 48, h: 0, maxH: 32, triggerX: 1025, active: false },
    { x: 1720, w: 42, h: 0, maxH: 30, triggerX: 1665, active: false }
  ];

  // সাইড/ওপর-নিচ জ্বলা-নেভা লেজার
  lasers = [
    { x: 405, y: 120, w: 12, h: 255, active: true, timer: 0, onTime: 1.35, offTime: 1.15 },
    { x: 865, y: 120, w: 12, h: 255, active: false, timer: 0.4, onTime: 1.25, offTime: 1.15 },
    { x: 1315, y: 120, w: 12, h: 255, active: true, timer: 0.2, onTime: 1.2, offTime: 1.15 }
  ];

  // পেছন ও সামনের দিক থেকে ছুটে আসা চাকা!
  rushSaws = [
    // পেছন দিক থেকে ছুটে আসবে (প্লেয়ার এগোলেই!)
    { x: -35, y: 355, r: 19, vx: 0, targetVx: 245, triggerX: 120, active: false, angle: 0, dir: 1 },
    // সামনে থেকে ছুটে আসবে
    { x: 930, y: 355, r: 19, vx: 0, targetVx: -275, triggerX: 540, active: false, angle: 0, dir: -1 },
    // মাঝের অংশে পেছন থেকে হঠাৎ ধাওয়া
    { x: 940, y: 355, r: 19, vx: 0, targetVx: 270, triggerX: 1050, active: false, angle: 0, dir: 1 },
    // ফাইনাল অ্যারেনা: সামনে থেকে ছুটে আসা চাকা
    { x: 2040, y: 355, r: 21, vx: 0, targetVx: -310, triggerX: 1610, active: false, angle: 0, dir: -1 },
    // ফাইনাল অ্যারেনা: পেছন থেকে ছুটে আসা চাকা
    { x: 1510, y: 355, r: 21, vx: 0, targetVx: 275, triggerX: 1680, active: false, angle: 0, dir: 1 }
  ];

  // অদৃশ্য সেতু (ফাইনাল অ্যারেনার আগে)
  ghostBridge = { x: 1418, y: 348, w: 105, h: 16, alpha: 0.08 };

  // ফাইনাল দরজা (কাছে গেলে একবার সরে যাবে!)
  door = { x: 1912, y: 311, w: 46, h: 64, jumped: false };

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

  const winLine = 'অবিশ্বাস্য ভাই! ফাঁদের রাজ্যও তোমার কাছে হার মানল!';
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

  // "ধপাস!" লেখা অ্যানিমেশন
  for (let i = impactTexts.length - 1; i >= 0; i--) {
    const it = impactTexts[i];
    it.life -= dt;
    it.y -= 44 * dt;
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

  // ক্রাশার চলাচল
  for (const c of crushers) {
    if (c.state === 'wait') {
      c.timer -= dt;
      if (c.timer <= 0) c.state = 'down';
    } else if (c.state === 'down') {
      c.y += c.speedDown * dt;
      if (c.y >= c.maxY) {
        c.y = c.maxY;
        c.state = 'hold';
        c.timer = 0.26;
        spawnImpactText('ধপাস!', c.x + c.w / 2, c.y + c.h - 14, '#ffd000');
        if (c.x + c.w > camX && c.x < camX + W && !isDead) {
          triggerShake();
        }
      }
    } else if (c.state === 'hold') {
      c.timer -= dt;
      if (c.timer <= 0) c.state = 'up';
    } else if (c.state === 'up') {
      c.y -= c.speedUp * dt;
      if (c.y <= c.startY) {
        c.y = c.startY;
        c.state = 'wait';
        c.timer = 0.72;
      }
    }
  }

  if (isDead) {
    deadTimer -= dt;
    if (deadTimer <= 0 && lives > 0) resetLevel();
    return;
  }

  // মুভমেন্ট
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const maxSpeed = 435;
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
    player.vy = -580;
    player.onGround = false;
    jumpBuffer = 0;
    coyoteTime = 0;
    GameCommon.playSfx('jump');
  }

  player.vy += 1450 * dt;
  if (player.vy > 820) player.vy = 820;

  // X মুভমেন্ট
  player.x += player.vx * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > WORLD_W) { player.x = WORLD_W - player.w; player.vx = 0; }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;

  const allSolids = [...platforms, ghostBridge];
  for (const p of allSolids) {
    if (rectHit(player, p)) {
      if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 16) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
      } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // ক্যামেরা অনুসরণ
  const targetCamX = Math.max(0, Math.min(WORLD_W - W, player.x - W * 0.35));
  camX += (targetCamX - camX) * Math.min(1, dt * 8);

  // অদৃশ্য সেতু কাছে এলে ভেসে উঠবে
  const distBridge = Math.abs((player.x + player.w / 2) - (ghostBridge.x + ghostBridge.w / 2));
  const targetAlpha = distBridge < 145 ? 0.92 : 0.08;
  ghostBridge.alpha += (targetAlpha - ghostBridge.alpha) * Math.min(1, dt * 6);

  // পেছন ও সামনে থেকে ছুটে আসা চাকা
  for (const s of rushSaws) {
    if (!s.active && player.x >= s.triggerX) {
      s.active = true;
      s.vx = s.targetVx;
      const alertText = s.dir === 1 ? 'পেছনে দেখ!' : 'সামনে থেকে আসছে!';
      spawnImpactText(alertText, player.x + 15, player.y - 24, '#ff5c66');
    }
    if (s.active) {
      s.x += s.vx * dt;
      s.angle += dt * 18 * s.dir;
      if (circleRectHit(s.x, s.y, s.r - 3, player)) {
        killPlayer('চাকা ছুটে এসে কেটে দিল!', true);
        return;
      }
    }
  }

  // নিচ থেকে পপ-আপ কাঁটা
  for (const sp of popupSpikes) {
    if (!sp.active && player.x >= sp.triggerX) {
      sp.active = true;
    }
    if (sp.active && sp.h < sp.maxH) {
      sp.h = Math.min(sp.maxH, sp.h + 260 * dt);
    }
    if (sp.h > 8) {
      const spBox = { x: sp.x + 4, y: 375 - sp.h + 4, w: sp.w - 8, h: sp.h - 4 };
      if (rectHit(player, spBox)) {
        killPlayer(null, true);
        return;
      }
    }
  }

  // ক্রাশারে লাগলে মৃত্যু
  for (const c of crushers) {
    if (rectHit(player, c)) {
      spawnImpactText('ধপাস!', c.x + c.w / 2, player.y - 8, '#ff5c66');
      killPlayer(null, true);
      return;
    }
  }

  // লেজারে লাগলে মৃত্যু
  for (const lz of lasers) {
    if (lz.active && rectHit(player, lz)) {
      killPlayer(null, true);
      return;
    }
  }

  // ফাইনাল দরজা কাছে এলে একবার সরে যাবে!
  const distDoor = Math.abs((player.x + player.w / 2) - (door.x + door.w / 2));
  if (!door.jumped && distDoor < 82) {
    door.jumped = true;
    door.x = 1805;
    GameCommon.showSpeechBubble('হাহা! শেষ দরজাও পালায়!', 1500);
  }

  // দরজায় পৌঁছালে চূড়ান্ত জয়!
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

function drawSaw(s) {
  if (!s.active) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);

  const teeth = 10;
  ctx.fillStyle = '#fca5a5';
  ctx.strokeStyle = '#ff3b47';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const outerR = s.r + 5;
    const innerR = s.r - 4;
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
    ctx.font = 'bold 24px "Hind Siliguri", sans-serif';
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
  ctx.strokeStyle = 'rgba(255, 59, 71, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x < WORLD_W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); ctx.stroke();
  }

  // প্ল্যাটফর্মগুলো
  for (const p of platforms) {
    ctx.fillStyle = '#2d293e';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffd000';
    ctx.fillRect(p.x, p.y, p.w, 6);
  }

  // অদৃশ্য সেতু
  ctx.save();
  ctx.globalAlpha = ghostBridge.alpha;
  ctx.fillStyle = '#0e7490';
  ctx.fillRect(ghostBridge.x, ghostBridge.y, ghostBridge.w, ghostBridge.h);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(ghostBridge.x, ghostBridge.y, ghostBridge.w, 5);
  ctx.restore();

  // নিচ থেকে উঠে আসা পপ-আপ কাঁটা
  for (const sp of popupSpikes) {
    if (sp.h > 1) {
      const count = 3;
      const sw = sp.w / count;
      ctx.fillStyle = '#ff3b47';
      for (let i = 0; i < count; i++) {
        const sx = sp.x + i * sw;
        ctx.beginPath();
        ctx.moveTo(sx, 375);
        ctx.lineTo(sx + sw / 2, 375 - sp.h);
        ctx.lineTo(sx + sw, 375);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // ওপর থেকে ক্রাশার ব্লক
  for (const c of crushers) {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(c.x + c.w / 2, 0);
    ctx.lineTo(c.x + c.w / 2, c.y);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = '#ff3b47';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(c.x, c.y, c.w, c.h);

    const teeth = 4;
    const tw = c.w / teeth;
    ctx.fillStyle = '#ff3b47';
    for (let i = 0; i < teeth; i++) {
      const tx = c.x + i * tw;
      ctx.beginPath();
      ctx.moveTo(tx, c.y + c.h);
      ctx.lineTo(tx + tw / 2, c.y + c.h + 10);
      ctx.lineTo(tx + tw, c.y + c.h);
      ctx.closePath();
      ctx.fill();
    }
  }

  // লেজার বিম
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

  // পেছন ও সামনে থেকে ছুটে আসা চাকা
  for (const s of rushSaws) {
    drawSaw(s);
  }

  // ফাইনাল সোনালি দরজা
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#ffd000';
  ctx.lineWidth = 4;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👑', door.x + door.w / 2, door.y - 8);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // প্লেয়ার, পার্টিকেল ও "ধপাস!"/"পেছনে দেখ!" টেক্সট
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

resetLevel();
requestAnimationFrame(loop);
