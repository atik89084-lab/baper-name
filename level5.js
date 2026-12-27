// বাঁচলে বাপের নাম! — লেভেল ৫ লজিক (level5.js)
const LEVEL_NUM = 5;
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
let onIce = false;
let playerShattered = false;

// প্লেয়ার
const player = {
  x: 75, y: 310, w: 30, h: 36,
  vx: 0, vy: 0,
  onGround: false,
  facing: 1
};

let platforms = [];
let windZone = {};
let windLines = [];
let chasingWall = {};
let ghostWall = {};
let hiddenTopSpike = {};
let sawWheel = {};
let particles = [];
let door = {};

function resetLevel() {
  isDead = false;
  isWon = false;
  deadTimer = 0;
  jumpBuffer = 0;
  coyoteTime = 0;
  onIce = false;
  playerShattered = false;
  particles = [];

  player.x = 75;
  player.y = 310;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.facing = 1;

  // আসল প্ল্যাটফর্মগুলো (মাঝেরটা পিচ্ছিল বরফ)
  platforms = [
    { x: 0, y: 370, w: 180, h: 80, ice: false },
    { x: 235, y: 370, w: 280, h: 80, ice: true },
    { x: 560, y: 370, w: 240, h: 80, ice: false }
  ];

  // ফাঁদ ১: উল্টো বাতাসের ধাক্কা
  windZone = { x: 235, y: 120, w: 280, h: 250, pushX: -115 };
  windLines = [];
  for (let i = 0; i < 8; i++) {
    windLines.push({
      x: windZone.x + Math.random() * windZone.w,
      y: windZone.y + 30 + Math.random() * (windZone.h - 60),
      len: 24 + Math.random() * 28,
      speed: 260 + Math.random() * 140
    });
  }

  // ফাঁদ ২: তাড়া করা কাঁটার দেয়াল
  chasingWall = {
    x: -56, y: 0, w: 46, h: H,
    active: false, speed: 88
  };

  // ফাঁদ ৩: ঘূর্ণায়মান চাকা (করাত) — বরফের ওপর সামনে-পিছে ঘুরবে
  sawWheel = {
    x: 370, y: 356, r: 19,
    minX: 270, maxX: 485,
    vx: 110, angle: 0
  };

  // ফাঁদ ৪: স্পষ্ট নকল দেয়াল (হেঁটে গেলে ভেদ করে যাবে, লাফ দিলে অদৃশ্য কাঁটা!)
  ghostWall = { x: 632, y: 264, w: 36, h: 106 };
  hiddenTopSpike = { x: 626, y: 210, w: 48, h: 28, revealed: false };

  // ফাঁদ ৫: ছোট-বড় হওয়া দরজা
  door = {
    x: 730, y: 306, w: 44, h: 64,
    baseY: 306, baseH: 64,
    shrunk: false
  };

  updateDeathUI();
}

function spawnShatterEffect(cx, cy) {
  playerShattered = true;
  const pieceSpecs = [
    { color: '#fbc9a3', w: 12, h: 10 }, // মাথা
    { color: '#1e1b24', w: 10, h: 5 },  // চুল
    { color: '#ff3b47', w: 10, h: 8 },  // লাল টি-শার্ট
    { color: '#ff3b47', w: 8, h: 7 },
    { color: '#2563eb', w: 10, h: 6 },  // নীল শর্টস
    { color: '#1f2937', w: 7, h: 6 },   // জুতা
    { color: '#1f2937', w: 7, h: 6 },
    { color: '#fbc9a3', w: 6, h: 5 }    // হাত
  ];

  for (const spec of pieceSpecs) {
    particles.push({
      x: cx,
      y: cy,
      vx: (Math.random() - 0.5) * 440,
      vy: -180 - Math.random() * 280,
      w: spec.w,
      h: spec.h,
      color: spec.color,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 18,
      life: 1.2
    });
  }

  // লাল ছিটা পার্টিকেল
  for (let i = 0; i < 16; i++) {
    particles.push({
      x: cx,
      y: cy,
      vx: (Math.random() - 0.5) * 520,
      vy: -220 - Math.random() * 320,
      w: 3 + Math.random() * 4,
      h: 3 + Math.random() * 4,
      color: Math.random() > 0.3 ? '#ff1e2d' : '#b91c1c',
      rot: 0,
      vrot: 0,
      life: 0.9 + Math.random() * 0.4
    });
  }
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
    spawnShatterEffect(player.x + player.w / 2, player.y + player.h / 2);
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

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.vy += 1100 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }
}

function update(dt) {
  if (isWon) return;
  animTime += dt;

  // বাতাসের রেখা ও চাকার ঘূর্ণন সবসময় চলবে
  for (const wl of windLines) {
    wl.x -= wl.speed * dt;
    if (wl.x + wl.len < windZone.x) {
      wl.x = windZone.x + windZone.w;
      wl.y = windZone.y + 30 + Math.random() * (windZone.h - 60);
    }
  }
  sawWheel.angle += dt * 10;

  // ছিন্নবিচ্ছিন্ন পার্টিকেল আপডেট
  if (particles.length > 0) updateParticles(dt);

  if (isDead) {
    deadTimer -= dt;
    if (deadTimer <= 0 && lives > 0) resetLevel();
    return;
  }

  // ঘূর্ণায়মান চাকা সামনে-পিছে চলাচল
  sawWheel.x += sawWheel.vx * dt;
  if (sawWheel.x <= sawWheel.minX) {
    sawWheel.x = sawWheel.minX;
    sawWheel.vx = Math.abs(sawWheel.vx);
  } else if (sawWheel.x >= sawWheel.maxX) {
    sawWheel.x = sawWheel.maxX;
    sawWheel.vx = -Math.abs(sawWheel.vx);
  }

  // মুভমেন্ট (বরফের ওপর স্লাইড করবে)
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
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
  if (player.vy > 800) player.vy = 800;

  // উল্টো বাতাসের ধাক্কা
  const windPush = rectHit(player, windZone) ? windZone.pushX : 0;

  // X মুভমেন্ট
  player.x += (player.vx + windPush) * dt;
  if (player.x < 0) { player.x = 0; player.vx = 0; }
  if (player.x + player.w > W) { player.x = W - player.w; player.vx = 0; }

  // Y মুভমেন্ট ও কলিশন
  player.y += player.vy * dt;
  player.onGround = false;
  onIce = false;

  for (const p of platforms) {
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

  // ফাঁদ ২: তাড়া করা কাঁটার দেয়াল
  if (!chasingWall.active && player.x > 130) {
    chasingWall.active = true;
  }
  if (chasingWall.active) {
    chasingWall.x += chasingWall.speed * dt;
    const wallHitbox = {
      x: chasingWall.x,
      y: chasingWall.y,
      w: chasingWall.w + 14,
      h: chasingWall.h
    };
    if (rectHit(player, wallHitbox)) {
      killPlayer(null, true);
      return;
    }
  }

  // ফাঁদ ৩: ঘূর্ণায়মান চাকায় লাগলেই দেহ ছিন্নবিচ্ছিন্ন!
  if (circleRectHit(sawWheel.x, sawWheel.y, sawWheel.r - 3, player)) {
    killPlayer(null, true);
    return;
  }

  // ফাঁদ ৪: নকল দেয়ালের ওপর দিয়ে লাফ দিলেই অদৃশ্য কাঁটা শো করবে
  const nearWall = Math.abs((player.x + player.w / 2) - (ghostWall.x + ghostWall.w / 2)) < 62;
  if (!hiddenTopSpike.revealed && nearWall && player.y < 292) {
    hiddenTopSpike.revealed = true;
  }
  if (hiddenTopSpike.revealed) {
    const spikeBox = {
      x: hiddenTopSpike.x + 5,
      y: hiddenTopSpike.y + 4,
      w: hiddenTopSpike.w - 10,
      h: hiddenTopSpike.h - 4
    };
    if (rectHit(player, spikeBox)) {
      killPlayer(null, true);
      return;
    }
  }

  // ফাঁদ ৫: কাছে গেলেই দরজা ছোট হয়ে যাবে
  const distToDoor = Math.abs((player.x + player.w / 2) - (door.x + door.w / 2));
  if (distToDoor < 120) {
    door.shrunk = true;
  }
  const targetH = door.shrunk ? 34 : door.baseH;
  door.h += (targetH - door.h) * Math.min(1, dt * 10);
  door.y = 370 - door.h;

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

  // দাঁতওয়ালা করাত চাকা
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

  // মাঝের লাল কেন্দ্র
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

function drawSolidLookingGhostWall() {
  const gx = ghostWall.x;
  const gy = ghostWall.y;
  const gw = ghostWall.w;
  const gh = ghostWall.h;

  // স্পষ্ট ইটের দেয়াল
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(gx, gy, gw, gh);

  const rowH = 18;
  for (let row = 0; row * rowH < gh; row++) {
    const ry = gy + row * rowH;
    const brickH = Math.min(rowH - 2, gy + gh - ry - 1);
    ctx.fillStyle = row % 2 === 0 ? '#b45309' : '#c2410c';
    ctx.fillRect(gx + 2, ry + 1, gw - 4, brickH);
  }

  // সিমেন্টের স্পষ্ট বর্ডার ও ওপরের ক্যাপ
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.fillStyle = '#ffd000';
  ctx.fillRect(gx - 2, gy - 4, gw + 4, 6);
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

  // বাতাসের হালকা রেখা
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.lineWidth = 2;
  for (const wl of windLines) {
    ctx.beginPath();
    ctx.moveTo(wl.x, wl.y);
    ctx.lineTo(wl.x + wl.len, wl.y);
    ctx.stroke();
  }

  // প্ল্যাটফর্মগুলো
  for (const p of platforms) {
    if (p.ice) {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.fillRect(p.x + 20, p.y + 16, 48, 4);
      ctx.fillRect(p.x + 120, p.y + 24, 64, 4);
      ctx.fillRect(p.x + 210, p.y + 14, 42, 4);
    } else {
      ctx.fillStyle = '#2d3348';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#ffd000';
      ctx.fillRect(p.x, p.y, p.w, 6);
    }
  }

  // ঘূর্ণায়মান চাকা
  drawSawWheel();

  // স্পষ্ট নকল দেয়াল (দেখতে ১০০% সলিড, কিন্তু হেঁটে ভেদ করা যাবে)
  drawSolidLookingGhostWall();

  // নকল দেয়ালের ওপরের লুকানো কাঁটা (লাফ দিলেই শো করবে)
  if (hiddenTopSpike.revealed) {
    const count = 4;
    const sw = hiddenTopSpike.w / count;
    ctx.fillStyle = '#ff3b47';
    for (let i = 0; i < count; i++) {
      const sx = hiddenTopSpike.x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, hiddenTopSpike.y + hiddenTopSpike.h);
      ctx.lineTo(sx + sw / 2, hiddenTopSpike.y);
      ctx.lineTo(sx + sw, hiddenTopSpike.y + hiddenTopSpike.h);
      ctx.closePath();
      ctx.fill();
    }
  }

  // দরজা (ছোট-বড় হওয়া)
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(door.x + door.w - 10, door.y + door.h / 2, Math.min(4, door.h / 8), 0, Math.PI * 2);
  ctx.fill();

  // প্লেয়ার
  drawPlayer();

  // ছিন্নবিচ্ছিন্ন পার্টিকেল
  for (const pt of particles) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.w / 2, -pt.h / 2, pt.w, pt.h);
    ctx.restore();
  }

  // তাড়া করা কাঁটার দেয়াল
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(chasingWall.x, chasingWall.y, chasingWall.w, chasingWall.h);
  ctx.fillStyle = '#ff3b47';
  const teeth = 15;
  const th = chasingWall.h / teeth;
  for (let i = 0; i < teeth; i++) {
    const ty = i * th;
    ctx.beginPath();
    ctx.moveTo(chasingWall.x + chasingWall.w, ty);
    ctx.lineTo(chasingWall.x + chasingWall.w + 18, ty + th / 2);
    ctx.lineTo(chasingWall.x + chasingWall.w, ty + th);
    ctx.closePath();
    ctx.fill();
  }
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
document.getElementById('nextBtn').addEventListener('click', () => GameCommon.goToLevel(6));

resetLevel();
requestAnimationFrame(loop);
