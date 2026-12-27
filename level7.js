// বাঁচলে বাপের নাম! — লেভেল ৭ লজিক (level7.js)
const LEVEL_NUM = 7;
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
let gravityDir = 1; // 1 = নিচে, -1 = ওপরে (উল্টো গ্র্যাভিটি)
let hasKey = false;

// প্লেয়ার
const player = {
  x: 24, y: 339, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let fakeDoor = {};
let blinkPlatform = {};
let gravityZone = {};
let ceilSaw = {};
let floorSaw = {};
let keyObj = {};
let door = {};

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;
  playerShattered = false;
  gravityDir = 1;
  hasKey = false;
  GameCommon.clearParticles();

  player.x = 24;
  player.y = 339;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // প্ল্যাটফর্মগুলো
  platforms = [
    // শুরুর বাম প্ল্যাটফর্ম
    { x: 0, y: 375, w: 175, h: 75 },
    // উল্টো গ্র্যাভিটি জোনের ছাদ
    { x: 295, y: 20, w: 265, h: 32 },
    // ডানদিকের শেষ প্ল্যাটফর্ম
    { x: 565, y: 375, w: 235, h: 75 },
    // পালানো চাবি ধরার ওপরের ধাপ
    { x: 645, y: 295, w: 110, h: 16 }
  ];

  // ফাঁদ ১: শুরুর ভুয়া তালাবদ্ধ দরজা (দেখতে তালাবদ্ধ, কাছে গেলেই কাঁটায় বদলে যাবে!)
  fakeDoor = {
    x: 112, y: 311, w: 36, h: 64,
    isSpike: false
  };

  // ফাঁদ ২: ব্লিঙ্কিং সেতু (দৃশ্যমান ও অদৃশ্য হবে)
  blinkPlatform = {
    x: 205, y: 345, w: 80, h: 16,
    visible: true,
    timer: 0,
    onTime: 2.0,
    offTime: 0.85
  };

  // ফাঁদ ৩: উল্টো গ্র্যাভিটি জোন (বেগুনি এলাকা)
  gravityZone = { x: 310, y: 35, w: 230, h: 350 };

  // ফাঁদ ৪ক: ছাদের ঘূর্ণায়মান করাত চাকা
  ceilSaw = {
    x: 425, y: 68, r: 15,
    minX: 355, maxX: 505,
    vx: 100, angle: 0
  };

  // ফাঁদ ৪খ: নিচের ডানদিকের ডাবল-ক্রস চাকা (কাছে এলেই গতি বাড়াবে!)
  floorSaw = {
    x: 640, y: 357, r: 17,
    minX: 585, maxX: 710,
    baseSpeed: 105,
    boostSpeed: 215,
    dir: 1,
    angle: 0,
    boosted: false
  };

  // ফাঁদ ৫: পালানো সোনালি চাবি (কাছে গেলেই ডানদিকের ধাপে সরে যাবে)
  keyObj = {
    x: 492, y: 92, w: 24, h: 24,
    targetX: 688, targetY: 248,
    fled: false, moving: false, collected: false
  };

  // আসল তালাবদ্ধ দরজা (শুরুতে হাইড থাকবে, চাবি পেলেই দেখা যাবে ও খুলবে)
  door = { x: 736, y: 311, w: 44, h: 64, revealed: false };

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

  // চাকাগুলোর ঘূর্ণন সবসময় চলবে
  ceilSaw.angle += dt * 10;
  floorSaw.angle -= dt * (floorSaw.boosted ? 18 : 10);

  // ব্লিঙ্কিং সেতু টাইমার
  blinkPlatform.timer += dt;
  const limit = blinkPlatform.visible ? blinkPlatform.onTime : blinkPlatform.offTime;
  if (blinkPlatform.timer >= limit) {
    blinkPlatform.timer = 0;
    blinkPlatform.visible = !blinkPlatform.visible;
  }

  if (isDead) {
    deadTimer -= dt;
    if (deadTimer <= 0 && lives > 0) resetLevel();
    return;
  }

  // ছাদের চাকা চলাচল
  ceilSaw.x += ceilSaw.vx * dt;
  if (ceilSaw.x <= ceilSaw.minX) {
    ceilSaw.x = ceilSaw.minX;
    ceilSaw.vx = Math.abs(ceilSaw.vx);
  } else if (ceilSaw.x >= ceilSaw.maxX) {
    ceilSaw.x = ceilSaw.maxX;
    ceilSaw.vx = -Math.abs(ceilSaw.vx);
  }

  // ডানদিকের ডাবল-ক্রস চাকা (কাছে এলেই গতি বাড়াবে!)
  floorSaw.boosted = player.x > 545 && player.y > 260;
  const fSpeed = floorSaw.boosted ? floorSaw.boostSpeed : floorSaw.baseSpeed;
  floorSaw.x += floorSaw.dir * fSpeed * dt;
  if (floorSaw.x <= floorSaw.minX) {
    floorSaw.x = floorSaw.minX;
    floorSaw.dir = 1;
  } else if (floorSaw.x >= floorSaw.maxX) {
    floorSaw.x = floorSaw.maxX;
    floorSaw.dir = -1;
  }

  // উল্টো গ্র্যাভিটি জোন চেক
  const inGravityZone = rectHit(player, gravityZone);
  const nextGravity = inGravityZone ? -1 : 1;
  if (nextGravity !== gravityDir) {
    gravityDir = nextGravity;
    player.onGround = false;
  }

  // মুভমেন্ট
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
    player.vy = -575 * gravityDir;
    player.onGround = false;
    jumpBuffer = 0;
    coyoteTime = 0;
    GameCommon.playSfx('jump');
  }

  player.vy += 1450 * gravityDir * dt;
  if (player.vy > 820) player.vy = 820;
  if (player.vy < -820) player.vy = -820;

  // X মুভমেন্ট
  player.x += player.vx * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > W) { player.x = W - player.w; player.vx = 0; }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;

  const allSolids = blinkPlatform.visible ? [...platforms, blinkPlatform] : platforms;
  for (const p of allSolids) {
    if (rectHit(player, p)) {
      if (gravityDir === 1) {
        if (player.vy >= 0 && player.y + player.h - player.vy * dt <= p.y + 16) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.onGround = true;
        } else if (player.vy < 0 && player.y - player.vy * dt >= p.y + p.h - 10) {
          player.y = p.y + p.h;
          player.vy = 0;
        }
      } else {
        // উল্টো গ্র্যাভিটি: ছাদে পা লাগালে onGround = true
        if (player.vy <= 0 && player.y - player.vy * dt >= p.y + p.h - 16) {
          player.y = p.y + p.h;
          player.vy = 0;
          player.onGround = true;
        } else if (player.vy > 0 && player.y + player.h - player.vy * dt <= p.y + 10) {
          player.y = p.y - player.h;
          player.vy = 0;
        }
      }
    }
  }

  // ফাঁদ ১: শুরুর ভুয়া তালাবদ্ধ দরজা কাছে এলেই কাঁটায় বদলে যাবে
  const distFakeDoor = Math.abs((player.x + player.w / 2) - (fakeDoor.x + fakeDoor.w / 2));
  if (!fakeDoor.isSpike && distFakeDoor < 54 && player.y > 290) {
    fakeDoor.isSpike = true;
  }
  if (fakeDoor.isSpike) {
    const spikeBox = { x: fakeDoor.x + 4, y: 345, w: fakeDoor.w - 8, h: 30 };
    if (rectHit(player, spikeBox)) {
      killPlayer(null, true);
      return;
    }
  }

  // ফাঁদ ৪: ঘূর্ণায়মান চাকায় লাগলেই দেহ ছিন্নবিচ্ছিন্ন!
  if (circleRectHit(ceilSaw.x, ceilSaw.y, ceilSaw.r - 2, player)) {
    killPlayer(null, true);
    return;
  }
  if (circleRectHit(floorSaw.x, floorSaw.y, floorSaw.r - 2, player)) {
    killPlayer(null, true);
    return;
  }

  // ফাঁদ ৫: পালানো চাবি (চাবি পেলেই হাইড থাকা আসল দরজা ভেসে উঠবে)
  if (!keyObj.collected) {
    const kx = keyObj.x + keyObj.w / 2;
    const ky = keyObj.y + keyObj.h / 2;
    const distKey = Math.hypot((player.x + player.w / 2) - kx, (player.y + player.h / 2) - ky);

    if (!keyObj.fled && distKey < 72) {
      keyObj.fled = true;
      keyObj.moving = true;
      GameCommon.showSpeechBubble('আগে চাবি ধর ভাই!', 1400);
    }

    if (keyObj.moving) {
      const dx = keyObj.targetX - keyObj.x;
      const dy = keyObj.targetY - keyObj.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) {
        keyObj.x = keyObj.targetX;
        keyObj.y = keyObj.targetY;
        keyObj.moving = false;
      } else {
        keyObj.x += (dx / d) * 460 * dt;
        keyObj.y += (dy / d) * 460 * dt;
      }
    }

    if (!keyObj.moving && rectHit(player, keyObj)) {
      keyObj.collected = true;
      hasKey = true;
      door.revealed = true;
      GameCommon.playSfx('win');
      GameCommon.showSpeechBubble('চাবি পেয়ে গেছিস! আসল দরজা খুলে গেছে!', 1600);
    }
  }

  // আসল দরজা (শুধু চাবি থাকলে ও শো হলে জয়)
  if (door.revealed && hasKey && rectHit(player, door)) {
    winLevel();
    return;
  }

  // ওপরে বা নিচে পড়ে গেলে মৃত্যু
  if (player.y > H + 40 || player.y < -60) {
    killPlayer();
  }
}
function drawPlayer() {
  if (playerShattered) return;

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const isMoving = Math.abs(player.vx) > 25 && player.onGround && !isDead;
  const swing = isMoving ? Math.sin(animTime * 20) * 5.5 : 0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(player.facing, gravityDir);
  ctx.translate(0, player.h / 2);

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

function drawSaw(saw, hot = false) {
  ctx.save();
  ctx.translate(saw.x, saw.y);
  ctx.rotate(saw.angle);

  const teeth = 10;
  ctx.fillStyle = hot ? '#fca5a5' : '#cbd5e1';
  ctx.strokeStyle = hot ? '#ff3b47' : '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a1 = (i / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const outerR = saw.r + 5;
    const innerR = saw.r - 4;
    if (i === 0) ctx.moveTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    else ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * innerR, Math.sin(a2) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff3b47';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawKey() {
  if (keyObj.collected) return;
  const kx = keyObj.x + keyObj.w / 2;
  const ky = keyObj.y + keyObj.h / 2 + Math.sin(animTime * 6) * 4;

  ctx.save();
  ctx.translate(kx, ky);
  // চাবির রিং
  ctx.strokeStyle = '#ffd000';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-6, 0, 6, 0, Math.PI * 2);
  ctx.stroke();
  // চাবির দণ্ড ও দাঁত
  ctx.fillStyle = '#ffd000';
  ctx.fillRect(0, -2, 13, 4);
  ctx.fillRect(6, 2, 3, 5);
  ctx.fillRect(10, 2, 3, 4);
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

  // উল্টো গ্র্যাভিটি জোন (বেগুনি এলাকা)
  ctx.save();
  ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
  ctx.fillRect(gravityZone.x, gravityZone.y, gravityZone.w, gravityZone.h);
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(gravityZone.x, gravityZone.y, gravityZone.w, gravityZone.h);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(216, 180, 254, 0.85)';
  ctx.font = 'bold 20px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲', gravityZone.x + gravityZone.w / 2, gravityZone.y + 190);
  ctx.restore();

  // আসল প্ল্যাটফর্ম
  for (const p of platforms) {
    ctx.fillStyle = '#2d3348';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#ffd000';
    // ছাদের প্ল্যাটফর্ম হলে নিচের প্রান্তে হলুদ বর্ডার
    if (p.y < 100) {
      ctx.fillRect(p.x, p.y + p.h - 6, p.w, 6);
    } else {
      ctx.fillRect(p.x, p.y, p.w, 6);
    }
  }

  // ব্লিঙ্কিং সেতু
  if (blinkPlatform.visible) {
    const remaining = blinkPlatform.onTime - blinkPlatform.timer;
    ctx.save();
    if (remaining < 0.45 && Math.floor(remaining * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(blinkPlatform.x, blinkPlatform.y, blinkPlatform.w, blinkPlatform.h);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(blinkPlatform.x, blinkPlatform.y, blinkPlatform.w, 5);
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(blinkPlatform.x, blinkPlatform.y, blinkPlatform.w, blinkPlatform.h);
    ctx.restore();
  }

  // শুরুর ভুয়া তালাবদ্ধ দরজা অথবা কাঁটার ফাঁদ
  if (!fakeDoor.isSpike) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(fakeDoor.x, fakeDoor.y, fakeDoor.w, fakeDoor.h);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(fakeDoor.x, fakeDoor.y, fakeDoor.w, fakeDoor.h);
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔒', fakeDoor.x + fakeDoor.w / 2, fakeDoor.y + fakeDoor.h / 2 + 6);
  } else {
    const count = 3;
    const sw = fakeDoor.w / count;
    ctx.fillStyle = '#ff3b47';
    for (let i = 0; i < count; i++) {
      const sx = fakeDoor.x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, 375);
      ctx.lineTo(sx + sw / 2, 342);
      ctx.lineTo(sx + sw, 375);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ঘূর্ণায়মান চাকাগুলো
  drawSaw(ceilSaw, false);
  drawSaw(floorSaw, floorSaw.boosted);

  // পালানো চাবি
  drawKey();

  // আসল দরজা (শুরুতে হাইড থাকবে, চাবি পেলেই দেখা যাবে)
  if (door.revealed) {
    ctx.fillStyle = hasKey ? '#22c55e' : '#475569';
    ctx.fillRect(door.x, door.y, door.w, door.h);
    ctx.strokeStyle = hasKey ? '#fde047' : '#94a3b8';
    ctx.lineWidth = 3;
    ctx.strokeRect(door.x, door.y, door.w, door.h);
    if (hasKey) {
      ctx.fillStyle = '#181920';
      ctx.beginPath();
      ctx.arc(door.x + door.w - 10, door.y + door.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒', door.x + door.w / 2, door.y + door.h / 2 + 7);
    }
  }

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
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(8));

resetLevel();
requestAnimationFrame(loop);
