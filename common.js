// বাঁচলে বাপের নাম! — সব লেভেলের কমন ব্রেইন (common.js)
const TOTAL_LEVELS = 10;
const STORAGE_KEY = 'bachle_baper_nam_save_v1';
const MAX_LIVES = 5;        // প্রতি লেভেলে সর্বোচ্চ লাইফ
const AD_WAIT_SECONDS = 10; // রিওয়ার্ডেড অ্যাড টাইমার (সেকেন্ড)

// true করলে নিজের রেকর্ড করা MP3 বাজবে, না পেলে চুপ থাকবে (রোবটিক TTS বাজবে না)
// false করলে ফোনের বিল্ট-ইন TTS ভয়েস বাজবে
const USE_CUSTOM_VOICE_ONLY = true;

const DEFAULT_STATE = {
  unlockedLevel: 1,
  completedLevels: [],
  totalDeaths: 0,
  voiceEnabled: true,
  soundEnabled: true
};

// মারা গেলে বলার ১০টি বাছাই করা ডায়ালগ ও matching MP3 ফাইল
const DEATH_CLIPS = [
  { text: 'আবার মরলি ভাই? একটু চোখ খুলে হাঁট!', audio: 'audio/dead1.mp3' },
  { text: 'যা, আগে এক কাপ চা খেয়ে আয়, তারপর খেল!', audio: 'audio/dead2.mp3' },
  { text: 'তোর দ্বারা হবে না ভাই, ছেড়ে দে!', audio: 'audio/dead3.mp3' },
  { text: 'ফাঁদটা কিন্তু তোরে ডাকেনি, তুই নিজেই পা দিলি!', audio: 'audio/dead4.mp3' },
  { text: 'বাঁচলে বাপের নাম, আর মরলে এই অবস্থা!', audio: 'audio/dead5.mp3' },
  { text: 'তোর আঙুলে কি নেটওয়ার্ক সমস্যা ভাই?', audio: 'audio/dead6.mp3' },
  { text: 'লাফ দিতে বলছিলাম, সুইসাইড করতে না!', audio: 'audio/dead7.mp3' },
  { text: 'তোর চেয়ে তো আমার দাদিও ভালো খেলত!', audio: 'audio/dead8.mp3' },
  { text: 'তুই তো ফাঁদ খোঁজার মেশিন ভাই—যেখানেই ফাঁদ, সেখানেই তুই!', audio: 'audio/dead9.mp3' },
  { text: 'এই মৃত্যুর জন্য তোকে ১০-এ ১০!', audio: 'audio/dead10.mp3' }
];

// লেভেল জিতলে বলার ৬টি ডায়ালগ ও matching MP3 ফাইল
const WIN_CLIPS = [
  { text: 'ওরে সাব্বাস! বেঁচে গেলি তো!', audio: 'audio/win1.mp3' },
  { text: 'দারুণ ভাই! বাপের নাম রেখে দিয়েছিস!', audio: 'audio/win2.mp3' },
  { text: 'যাক বাবা! অবশেষে পারলি!', audio: 'audio/win3.mp3' },
  { text: 'কপাল ভালো ছিল ভাই, পরের লেভেলে দেখা হবে!', audio: 'audio/win4.mp3' },
  { text: 'ওরে বাপরে! তুই তো প্রো প্লেয়ার হয়ে গেলি!', audio: 'audio/win5.mp3' },
  { text: 'বেঁচে ফিরলি তো? পরের ফাঁদটা আরও ভয়ংকর!', audio: 'audio/win6.mp3' }
];

// ফাঁদ, লাইফ শেষ ও রিফিলের ভয়েস ক্লিপ
const EVENT_CLIPS = {
  door_run: { text: 'হাহা! এত সহজে ধরবি?', audio: 'audio/door_run.mp3' },
  no_life: { text: 'লাইফ শেষ ভাই! অ্যাড দেখে আবার পাঁচটা লাইফ নাও!', audio: 'audio/no_life.mp3' },
  refill: { text: '🎉 ৫টি নতুন লাইফ পেয়ে গেছো! আবার খেলো!', audio: 'audio/refill.mp3' }
};

// ১. সেভ ডেটা লোড ও সেভ
function loadGameState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.min(Math.max(1, Number(parsed.unlockedLevel) || 1), TOTAL_LEVELS),
      completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      totalDeaths: Number(parsed.totalDeaths) || 0,
      voiceEnabled: parsed.voiceEnabled !== false,
      soundEnabled: parsed.soundEnabled !== false
    };
  } catch (e) {
    return { ...DEFAULT_STATE };
  }
}

function saveGameState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function addDeath() {
  const state = loadGameState();
  state.totalDeaths += 1;
  saveGameState(state);
  return state.totalDeaths;
}

function markLevelComplete(levelNum) {
  const state = loadGameState();
  if (!state.completedLevels.includes(levelNum)) {
    state.completedLevels.push(levelNum);
  }
  if (levelNum >= state.unlockedLevel && levelNum < TOTAL_LEVELS) {
    state.unlockedLevel = levelNum + 1;
  }
  saveGameState(state);
  return state;
}

// ২. ইংরেজি সংখ্যা → বাংলা সংখ্যা
function toBnNum(num) {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/\d/g, d => bn[d]);
}

// ৩. ওয়েব অডিও সাউন্ড ইফেক্টস (একটাই শেয়ার্ড AudioContext)
let audioCtx = null;
let lastClickSfxTime = 0;

function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// করাত দিয়ে কাটার মতো সাউন্ড (শুধু মরার সময় বাজবে)
function playSawDieSfx(ctx, now) {
  const duration = 0.34;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const chop = Math.sin(i / 48) > -0.2 ? 1 : 0.25;
    data[i] = (Math.random() * 2 - 1) * chop;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, now);
  filter.frequency.exponentialRampToValueAtTime(420, now + duration);
  filter.Q.setValueAtTime(2.2, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.24, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + duration);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(62, now + 0.3);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

// বাটন চাপার মিষ্টি "পুত" সাউন্ড
function playPutButtonSfx(ctx, now) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

function playSfx(type) {
  const state = loadGameState();
  if (!state.soundEnabled) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'click') {
      const tMs = performance.now();
      if (tMs - lastClickSfxTime < 65) return;
      lastClickSfxTime = tMs;
      playPutButtonSfx(ctx, now);
      return;
    }

    if (type === 'die') {
      playSawDieSfx(ctx, now);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.09);
      osc.frequency.setValueAtTime(659, now + 0.18);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  } catch (e) {}
}

// যেকোনো বাটন চাপলেই অটো "পুত" শব্দ হবে
document.addEventListener('pointerdown', (e) => {
  const btn = e.target && e.target.closest
    ? e.target.closest('button, .ctrl-btn, .icon-btn, .m-btn, .level-card, a')
    : null;
  if (btn && !btn.disabled) {
    playSfx('click');
  }
}, true);

// কমন ছিন্নবিচ্ছিন্ন ইফেক্ট (সব লেভেলে ব্যবহার করা যাবে)
let commonParticles = [];
function clearParticles() {
  commonParticles = [];
}

function spawnShatter(cx, cy) {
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
    commonParticles.push({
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

  for (let i = 0; i < 16; i++) {
    commonParticles.push({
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
function updateAndDrawParticles(ctx, dt) {
  for (let i = commonParticles.length - 1; i >= 0; i--) {
    const pt = commonParticles[i];
    pt.vy += 1100 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
    pt.life -= dt;
    if (pt.life <= 0) {
      commonParticles.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.w / 2, -pt.h / 2, pt.w, pt.h);
    ctx.restore();
  }
}

// ৪. সিঙ্ক করা অডিও প্লেয়ার
let currentVoiceAudio = null;
let lastDeathIndex = -1;

function playAudioFile(src, fallbackText) {
  if (currentVoiceAudio) {
    currentVoiceAudio.pause();
    currentVoiceAudio.currentTime = 0;
  }

  if (!src) {
    if (!USE_CUSTOM_VOICE_ONLY) speakTTS(fallbackText);
    return;
  }

  const audio = new Audio(src);
  currentVoiceAudio = audio;
  audio.play().catch(() => {
    if (!USE_CUSTOM_VOICE_ONLY) speakTTS(fallbackText);
  });
}

function speakTTS(text) {
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'bn-BD';
      utter.rate = 1.05;
      utter.pitch = 1.05;
      const voices = window.speechSynthesis.getVoices();
      const bnVoice = voices.find(v => v.lang && v.lang.startsWith('bn'));
      if (bnVoice) utter.voice = bnVoice;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }
}

function playEventVoice(eventKey) {
  const state = loadGameState();
  if (!state.voiceEnabled) return;
  const clip = EVENT_CLIPS[eventKey];
  if (clip) {
    playAudioFile(clip.audio, clip.text);
  }
}

function speakBangla(text, isDeath = false) {
  const state = loadGameState();
  if (!state.voiceEnabled) return;

  const list = isDeath ? DEATH_CLIPS : WIN_CLIPS;
  const matched = list.find(item => item.text === text);
  if (matched) {
    playAudioFile(matched.audio, text);
    return;
  }

  const matchedEvent = Object.values(EVENT_CLIPS).find(item => item.text === text);
  if (matchedEvent) {
    playAudioFile(matchedEvent.audio, text);
    return;
  }

  if (!USE_CUSTOM_VOICE_ONLY) {
    speakTTS(text);
  }
}

function getRandomDeathLine() {
  let idx;
  do {
    idx = Math.floor(Math.random() * DEATH_CLIPS.length);
  } while (DEATH_CLIPS.length > 1 && idx === lastDeathIndex);
  lastDeathIndex = idx;
  return DEATH_CLIPS[idx].text;
}

function getRandomWinLine() {
  const idx = Math.floor(Math.random() * WIN_CLIPS.length);
  return WIN_CLIPS[idx].text;
}

// ৫. স্পিচ বাবল
let bubbleTimer = null;
function showSpeechBubble(text, duration = 2200) {
  let bubble = document.getElementById('gameSpeechBubble');
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.id = 'gameSpeechBubble';
    bubble.style.cssText = `
      position: fixed;
      top: 76px;
      left: 50%;
      transform: translateX(-50%) scale(0.9);
      background: #ffd000;
      color: #181920;
      border: 3px solid #181920;
      box-shadow: 0 6px 0 rgba(0,0,0,0.45);
      padding: 10px 16px;
      border-radius: 16px;
      font-family: 'Hind Siliguri', sans-serif;
      font-size: 15px;
      font-weight: 700;
      text-align: center;
      max-width: 90%;
      z-index: 999;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.15s ease, transform 0.15s ease;
    `;
    document.body.appendChild(bubble);
  }
  bubble.textContent = text;
  bubble.style.opacity = '1';
  bubble.style.transform = 'translateX(-50%) scale(1)';
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    bubble.style.opacity = '0';
    bubble.style.transform = 'translateX(-50%) scale(0.9)';
  }, duration);

  if (text === EVENT_CLIPS.door_run.text) {
    playEventVoice('door_run');
  }
}

// ৬. লাইফ হার্ট আইকন তৈরি
function renderHearts(lives, maxLives = MAX_LIVES) {
  let html = '';
  for (let i = 0; i < maxLives; i++) {
    html += i < lives ? '❤️' : '🖤';
  }
  return html;
}

// ৭. রিওয়ার্ডেড অ্যাড ফাংশন
function showRewardedAd(onRewardEarned) {
  let adOverlay = document.getElementById('rewardAdOverlay');
  if (!adOverlay) {
    adOverlay = document.createElement('div');
    adOverlay.id = 'rewardAdOverlay';
    adOverlay.style.cssText = `
      position: fixed; inset: 0; background: rgba(0,0,0,0.92);
      display: flex; align-items: center; justify-content: center;
      padding: 18px; z-index: 1200; font-family: 'Hind Siliguri', sans-serif;
    `;
    document.body.appendChild(adOverlay);
  }
  let timeLeft = AD_WAIT_SECONDS;
  adOverlay.style.display = 'flex';
  adOverlay.innerHTML = `
    <div style="width:100%; max-width:340px; background:#1b1e2b; border:3px solid #ffd000; border-radius:20px; padding:22px 18px; text-align:center; color:#f8fafc;">
      <div style="font-size:40px; margin-bottom:6px;">📺</div>
      <h3 style="color:#ffd000; font-size:21px; margin-bottom:6px;">রিওয়ার্ডেড অ্যাড চলছে…</h3>
      <p style="font-size:14px; color:#cbd5e1; margin-bottom:14px;">অ্যাড শেষ হলেই পাবে ৫টি নতুন লাইফ! ❤️</p>
      <div style="font-size:32px; font-weight:700; color:#22c55e; margin-bottom:14px;" id="adCountdown">${toBnNum(timeLeft)} সেকেন্ড</div>
      <div style="width:100%; height:10px; background:#2d3348; border-radius:99px; overflow:hidden;">
        <div id="adProgressBar" style="width:0%; height:100%; background:#ffd000; transition:width 1s linear;"></div>
      </div>
    </div>
  `;

  const timer = setInterval(() => {
    timeLeft -= 1;
    const countEl = document.getElementById('adCountdown');
    const barEl = document.getElementById('adProgressBar');
    if (barEl) {
      barEl.style.width = `${((AD_WAIT_SECONDS - timeLeft) / AD_WAIT_SECONDS) * 100}%`;
    }
    if (timeLeft > 0) {
      if (countEl) countEl.textContent = `${toBnNum(timeLeft)} সেকেন্ড`;
    } else {
      clearInterval(timer);
      adOverlay.style.display = 'none';
      playSfx('win');
      showSpeechBubble(EVENT_CLIPS.refill.text, 2200);
      playEventVoice('refill');
      if (typeof onRewardEarned === 'function') onRewardEarned();
    }
  }, 1000);
}

// ৮. "লাইফ শেষ!" পপ-আপ
function showOutOfLivesModal(onRefill) {
  let modal = document.getElementById('outOfLivesModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'outOfLivesModal';
    modal.style.cssText = `
      position: fixed; inset: 0; background: rgba(0,0,0,0.84);
      backdrop-filter: blur(4px); display: flex; align-items: center;
      justify-content: center; padding: 16px; z-index: 1000;
      font-family: 'Hind Siliguri', sans-serif;
    `;
    modal.innerHTML = `
      <div style="width:100%; max-width:350px; background:#1b1e2b; border:3px solid #ff3b47; border-radius:20px; padding:22px 18px; text-align:center; color:#f8fafc; box-shadow:0 20px 50px rgba(0,0,0,0.75);">
        <div style="font-size:44px; margin-bottom:4px;">💔</div>
        <h2 style="font-size:25px; color:#ff5c66; margin-bottom:6px;">লাইফ শেষ ভাই!</h2>
        <p style="font-size:15px; color:#cbd5e1; margin-bottom:16px;">৫টা লাইফই শেষ! আবার ৫টা লাইফ নিতে একটা ছোট্ট অ্যাড দেখো।</p>
        <div style="display:flex; flex-direction:column; gap:10px;">
          <button id="watchAdRefillBtn" style="border:none; border-radius:12px; padding:13px; font-family:inherit; font-size:16px; font-weight:700; cursor:pointer; background:linear-gradient(180deg, #ffe033, #f5b700); color:#181920; box-shadow:0 4px 0 #9c6f00;">
            📺 অ্যাড দেখে ৫টি লাইফ নাও
          </button>
          <button id="outLivesHomeBtn" style="border:1px solid #3c4159; border-radius:12px; padding:11px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; background:#252838; color:#fff;">
            🏠 হোম পেজ
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  modal.style.display = 'flex';
  playEventVoice('no_life');
  document.getElementById('watchAdRefillBtn').onclick = () => {
    playSfx('click');
    modal.style.display = 'none';
    showRewardedAd(() => {
      if (typeof onRefill === 'function') onRefill();
    });
  };
  document.getElementById('outLivesHomeBtn').onclick = () => goHome();
}

// ৯. নেভিগেশন
function goHome() {
  playSfx('click');
  window.location.href = 'index.html';
}

function goToLevel(num) {
  playSfx('click');
  if (num > TOTAL_LEVELS) {
    window.location.href = 'index.html';
    return;
  }
  window.location.href = `level${num}.html`;
}

window.GameCommon = {
  TOTAL_LEVELS,
  MAX_LIVES,
  AD_WAIT_SECONDS,
  DEATH_CLIPS,
  WIN_CLIPS,
  EVENT_CLIPS,
  loadGameState,
  saveGameState,
  addDeath,
  markLevelComplete,
  toBnNum,
  playSfx,
  playEventVoice,
  speakBangla,
  getRandomDeathLine,
  getRandomWinLine,
  showSpeechBubble,
  renderHearts,
  showRewardedAd,
  showOutOfLivesModal,
  spawnShatter,
  updateAndDrawParticles,
  clearParticles,
  goHome,
  goToLevel
};
// =========================================================
// অটো লেভেল ইন্ট্রো অ্যানিমেশন + লেখার ওপরে বিয়ের মতো আতশবাজি
// =========================================================
(function () {
  const match = window.location.pathname.match(/level(\d+)\.html/i);
  if (!match) return;
  const lvlNum = parseInt(match[1], 10);
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const toBn = (n) => String(n).replace(/\d/g, (d) => bnDigits[d]);

  const style = document.createElement('style');
  style.textContent = `
    #lvlIntroOverlay {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: rgba(12, 13, 20, 0.88);
      backdrop-filter: blur(4px);
      z-index: 9999;
      pointer-events: none;
      opacity: 1;
      transition: opacity 0.45s ease;
    }
    #lvlIntroOverlay.hide {
      opacity: 0;
    }
    #lvlIntroOverlay .intro-num {
      font-family: 'Hind Siliguri', sans-serif;
      font-size: clamp(46px, 12vw, 76px);
      font-weight: 700;
      color: #ffd000;
      text-shadow: 0 0 24px rgba(255, 208, 0, 0.75), 0 6px 0 #8a5e00;
      animation: introPop 0.65s cubic-bezier(0.22, 1.4, 0.36, 1) forwards;
    }
    #lvlIntroOverlay .intro-sub {
      font-family: 'Hind Siliguri', sans-serif;
      font-size: clamp(18px, 5vw, 24px);
      font-weight: 600;
      color: #f8fafc;
      margin-top: 6px;
      letter-spacing: 0.5px;
      opacity: 0;
      animation: introFadeUp 0.45s ease 0.25s forwards;
    }
    @keyframes introPop {
      0% { transform: scale(0.25) rotate(-8deg); opacity: 0; }
      65% { transform: scale(1.12) rotate(2deg); opacity: 1; }
      100% { transform: scale(1) rotate(0deg); opacity: 1; }
    }
    @keyframes introFadeUp {
      0% { transform: translateY(14px); opacity: 0; }
      100% { transform: translateY(0); opacity: 1; }
    }
    /* স্বচ্ছ ব্যাকগ্রাউন্ডে লেখার ওপরে আতশবাজি, বাটন ক্লিক করতে কোনো বাধা দেবে না */
    #fireworksCanvas {
      position: fixed;
      inset: 0;
      width: 100% !important;
      height: 100% !important;
      max-height: none !important;
      aspect-ratio: auto !important;
      background: transparent !important;
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      pointer-events: none;
      z-index: 1200;
    }
  `;
  document.head.appendChild(style);

  function showLevelIntro() {
    const overlay = document.createElement('div');
    overlay.id = 'lvlIntroOverlay';
    const subText = lvlNum === 10 ? '👑' : 'তৈরি হও!';
    overlay.innerHTML = `
      <div class="intro-num">লেভেল ${toBn(lvlNum)}</div>
      <div class="intro-sub">${subText}</div>
    `;
    document.body.appendChild(overlay);

    setTimeout(() => {
      overlay.classList.add('hide');
      setTimeout(() => overlay.remove(), 480);
    }, 1500);
  }

  let fwCanvas = null;
  let fwCtx = null;
  let fwRunning = false;
  let rockets = [];
  let sparks = [];
  let fwLaunchTimer = 0;

  // শেয়ার্ড AudioContext ব্যবহার করে এরর-ফ্রি ফাটার শব্দ
  function playPopSound() {
    const state = loadGameState();
    if (!state.soundEnabled) return;
    try {
      const ac = getAudioCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch (e) {}
  }

  function resizeFwCanvas() {
    if (!fwCanvas) return;
    fwCanvas.width = window.innerWidth;
    fwCanvas.height = window.innerHeight;
  }

  function spawnRocket() {
    if (!fwCanvas) return;
    const colors = ['#ffd000', '#ff3b47', '#22c55e', '#38bdf8', '#e879f9', '#fb923c', '#ffffff'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    rockets.push({
      x: fwCanvas.width * (0.12 + Math.random() * 0.76),
      y: fwCanvas.height + 10,
      vy: -(9 + Math.random() * 5),
      targetY: fwCanvas.height * (0.14 + Math.random() * 0.34),
      color
    });
  }

  function explode(x, y, baseColor) {
    playPopSound();
    const count = 48 + Math.floor(Math.random() * 28);
    const secondColor = Math.random() > 0.45 ? '#ffd000' : '#ffffff';
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.15;
      const speed = 1.8 + Math.random() * 5.2;
      sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.014 + Math.random() * 0.015,
        size: 2 + Math.random() * 2.5,
        color: i % 4 === 0 ? secondColor : baseColor
      });
    }
  }

  function fwLoop() {
    if (!fwRunning || !fwCanvas || !fwCtx) return;
    fwCtx.clearRect(0, 0, fwCanvas.width, fwCanvas.height);

    fwLaunchTimer -= 1;
    if (fwLaunchTimer <= 0) {
      spawnRocket();
      if (Math.random() > 0.5) spawnRocket();
      fwLaunchTimer = 26 + Math.floor(Math.random() * 24);
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy;
      fwCtx.fillStyle = '#fff3a1';
      fwCtx.beginPath();
      fwCtx.arc(r.x, r.y, 3, 0, Math.PI * 2);
      fwCtx.fill();

      if (r.y <= r.targetY) {
        explode(r.x, r.y, r.color);
        rockets.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.09;
      s.vx *= 0.985;
      s.life -= s.decay;

      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      fwCtx.save();
      fwCtx.globalAlpha = s.life;
      fwCtx.fillStyle = s.color;
      fwCtx.beginPath();
      fwCtx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      fwCtx.fill();
      fwCtx.restore();
    }

    requestAnimationFrame(fwLoop);
  }

  function startFireworks() {
    if (fwRunning) return;
    fwCanvas = document.createElement('canvas');
    fwCanvas.id = 'fireworksCanvas';
    fwCanvas.width = window.innerWidth;
    fwCanvas.height = window.innerHeight;
    document.body.appendChild(fwCanvas);
    fwCtx = fwCanvas.getContext('2d');
    fwRunning = true;
    rockets = [];
    sparks = [];
    fwLaunchTimer = 5;
    window.addEventListener('resize', resizeFwCanvas);
    spawnRocket();
    spawnRocket();
    fwLoop();
  }

  function stopFireworks() {
    fwRunning = false;
    window.removeEventListener('resize', resizeFwCanvas);
    if (fwCanvas) {
      fwCanvas.remove();
      fwCanvas = null;
      fwCtx = null;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    showLevelIntro();

    const winModal = document.getElementById('winModal');
    if (winModal) {
      const observer = new MutationObserver(() => {
        if (winModal.classList.contains('show')) {
          startFireworks();
        } else {
          stopFireworks();
        }
      });
      observer.observe(winModal, { attributes: true, attributeFilter: ['class'] });
    }
  });
})();

// =========================================================
// বেসিক সিকিউরিটি ও অ্যান্টি-চিট মডিউল (common.js)
// =========================================================
(function () {
  // ১. রাইট-ক্লিক, টেক্সট সিলেক্ট ও DevTools শর্টকাট ব্লক
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('selectstart', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    const key = e.key ? e.key.toLowerCase() : '';
    const isBlocked =
      e.key === 'F12' ||
      (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
      (e.ctrlKey && ['u', 's'].includes(key));
    if (isBlocked) {
      e.preventDefault();
      return false;
    }
  });

  // ২. ডোমেইন লক (Vercel ও লোকাল হোস্ট অনুমোদিত)
  const ALLOWED_HOSTS = ['baper-name.vercel.app', 'localhost', '127.0.0.1', ''];
  const currentHost = window.location.hostname;
  const isAllowedHost = ALLOWED_HOSTS.some(
    (h) => h === '' ? currentHost === '' : currentHost === h || currentHost.endsWith('.' + h)
  );
  if (!isAllowedHost) {
    document.body.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:center;height:100vh;background:#12131a;color:#ff3b47;font-family:sans-serif;text-align:center;padding:20px;">' +
      '<h2>⛔ অনুমোদিত সাইট ছাড়া এই গেম চালানো যাবে না!</h2></div>';
    throw new Error('Unauthorized domain');
  }

  // ৩. সরাসরি URL দিয়ে লক করা লেভেল বাইপাস ব্লক
  const match = window.location.pathname.match(/level(\d+)\.html/i);
  if (match && typeof GameCommon !== 'undefined' && typeof GameCommon.loadGameState === 'function') {
    const requestedLevel = parseInt(match[1], 10);
    const state = GameCommon.loadGameState();
    const maxUnlocked = Number(state.unlockedLevel || 1);
    if (requestedLevel > maxUnlocked && requestedLevel > 1) {
      alert(`আগে লেভেল ${maxUnlocked} পার করো!`);
      if (typeof GameCommon.goToLevel === 'function') {
        GameCommon.goToLevel(maxUnlocked);
      } else {
        window.location.replace(`level${maxUnlocked}.html`);
      }
      return;
    }
  }

  // ৪. LocalStorage চেকসাম / টেম্পার চেক
  const SIG_KEY = '__game_sec_sig_v1';
  const SECRET_SALT = 'bbn_2026_atik_guard';

  function makeHash(str) {
    let h = 2166136261;
    const input = str + '|' + SECRET_SALT;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function snapshotStorage() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k !== SIG_KEY) keys.push(`${k}=${localStorage.getItem(k)}`);
    }
    keys.sort();
    return keys.join('&');
  }

  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;
  const origClear = Storage.prototype.clear;

  Storage.prototype.setItem = function (k, v) {
    origSetItem.call(this, k, v);
    if (this === localStorage && k !== SIG_KEY) {
      origSetItem.call(this, SIG_KEY, makeHash(snapshotStorage()));
    }
  };
  Storage.prototype.removeItem = function (k) {
    origRemoveItem.call(this, k);
    if (this === localStorage && k !== SIG_KEY) {
      origSetItem.call(this, SIG_KEY, makeHash(snapshotStorage()));
    }
  };
  Storage.prototype.clear = function () {
    origClear.call(this);
  };

  const savedSig = localStorage.getItem(SIG_KEY);
  const currentSnap = snapshotStorage();
  if (savedSig && currentSnap) {
    const expectedSig = makeHash(currentSnap);
    if (savedSig !== expectedSig) {
      origClear.call(localStorage);
      origSetItem.call(localStorage, SIG_KEY, makeHash(''));
      window.location.reload();
    }
  } else if (currentSnap) {
    origSetItem.call(localStorage, SIG_KEY, makeHash(currentSnap));
  }
})();
