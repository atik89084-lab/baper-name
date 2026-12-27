const TOTAL_LEVELS = 10;
const STORAGE_KEY = 'bachle_baper_nam_save_v1';

const DEFAULT_STATE = {
  unlockedLevel: 1,
  completedLevels: [],
  totalDeaths: 0,
  voiceEnabled: true,
  soundEnabled: true
};

function loadState() {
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

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

// বাংলা সংখ্যায় রূপান্তর
function toBnNum(num) {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/\d/g, d => bn[d]);
}

// ছোট টোস্ট মেসেজ
let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// হালকা ক্লিক সাউন্ড (Web Audio)
function playClickSound() {
  if (!state.soundEnabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch (e) {}
}

// UI আপডেট
function renderUI() {
  document.getElementById('deathCount').textContent = toBnNum(state.totalDeaths);
  document.getElementById('completedCount').textContent =
    `${toBnNum(state.completedLevels.length)} / ${toBnNum(TOTAL_LEVELS)}`;

  const playBtn = document.getElementById('playBtn');
  playBtn.innerHTML = state.unlockedLevel > 1
    ? `▶️ খেলা চালিয়ে যাও (লেভেল ${toBnNum(state.unlockedLevel)})`
    : '▶️ খেলা শুরু করো';

  const voiceBtn = document.getElementById('voiceToggle');
  const voiceStatus = document.getElementById('voiceStatus');
  voiceBtn.classList.toggle('active', state.voiceEnabled);
  voiceStatus.textContent = state.voiceEnabled ? 'ON' : 'OFF';

  const soundBtn = document.getElementById('soundToggle');
  const soundStatus = document.getElementById('soundStatus');
  soundBtn.classList.toggle('active', state.soundEnabled);
  soundStatus.textContent = state.soundEnabled ? 'ON' : 'OFF';
}

// লেভেল গ্রিড তৈরি
function renderLevelGrid() {
  const grid = document.getElementById('levelGrid');
  grid.innerHTML = '';

  for (let i = 1; i <= TOTAL_LEVELS; i++) {
    const btn = document.createElement('button');
    const isCompleted = state.completedLevels.includes(i);
    const isUnlocked = i <= state.unlockedLevel;

    btn.className = 'level-card';
    if (isCompleted) {
      btn.classList.add('completed');
      btn.innerHTML = `${toBnNum(i)}<small>✓ শেষ</small>`;
    } else if (isUnlocked) {
      btn.classList.add('unlocked');
      btn.innerHTML = `${toBnNum(i)}<small>খেলো</small>`;
    } else {
      btn.innerHTML = `🔒<small>${toBnNum(i)}</small>`;
    }

    if (isUnlocked || isCompleted) {
      btn.addEventListener('click', () => {
        playClickSound();
        window.location.href = `level${i}.html`;
      });
    } else {
      btn.addEventListener('click', () => {
        showToast(`আগে লেভেল ${toBnNum(i - 1)} পার করো ভাই!`);
      });
    }

    grid.appendChild(btn);
  }
}

// ইভেন্ট লিসেনার
document.getElementById('playBtn').addEventListener('click', () => {
  playClickSound();
  window.location.href = `level${state.unlockedLevel}.html`;
});

document.getElementById('levelSelectBtn').addEventListener('click', () => {
  playClickSound();
  renderLevelGrid();
  document.getElementById('levelModal').classList.add('show');
});

document.getElementById('rulesBtn').addEventListener('click', () => {
  playClickSound();
  document.getElementById('rulesModal').classList.add('show');
});

document.querySelectorAll('[data-close]').forEach(el => {
  el.addEventListener('click', () => {
    playClickSound();
    document.getElementById(el.getAttribute('data-close')).classList.remove('show');
  });
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.remove('show');
  });
});

document.getElementById('voiceToggle').addEventListener('click', () => {
  state.voiceEnabled = !state.voiceEnabled;
  saveState(state);
  playClickSound();
  renderUI();
  showToast(state.voiceEnabled ? 'বাংলা ভয়েস চালু হয়েছে!' : 'বাংলা ভয়েস বন্ধ করা হয়েছে');
});

document.getElementById('soundToggle').addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled;
  saveState(state);
  playClickSound();
  renderUI();
  showToast(state.soundEnabled ? 'সাউন্ড চালু হয়েছে!' : 'সাউন্ড বন্ধ করা হয়েছে');
});

document.getElementById('resetBtn').addEventListener('click', () => {
  playClickSound();
  const ok = confirm('সব লেভেল ও মৃত্যুর হিসাব মুছে নতুন করে শুরু করবে?');
  if (!ok) return;
  state = { ...DEFAULT_STATE };
  saveState(state);
  renderUI();
  showToast('সব ডেটা রিসেট হয়েছে!');
});

document.getElementById('waShareBtn').addEventListener('click', () => {
  playClickSound();
  const text = encodeURIComponent(
    `🔥 "বাঁচলে বাপের নাম!" — একটা দারুণ মজার বাংলা ট্র্যাপ গেম খেললাম! হিম্মত থাকলে পার হয়ে দেখাও:\n${window.location.href}`
  );
  window.open(`https://wa.me/?text=${text}`, '_blank');
});

document.getElementById('copyLinkBtn').addEventListener('click', async () => {
  playClickSound();
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast('লিংক কপি হয়েছে! বন্ধুদের পাঠাও।');
  } catch (e) {
    showToast('লিংক কপি করা যায়নি, ব্রাউজার থেকে কপি করো।');
  }
});

renderUI();
