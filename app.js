'use strict';

const PROTOCOLS = Object.freeze({
  '16:8': { id: '16:8', fastHours: 16, eatHours: 8 },
  '18:6': { id: '18:6', fastHours: 18, eatHours: 6 },
  '20:4': { id: '20:4', fastHours: 20, eatHours: 4 },
  'OMAD': { id: 'OMAD', fastHours: 23, eatHours: 1 }
});

const STAGES = Object.freeze([
  { id: 0, startH: 0, endH: 4, range: '0–4h', color: '#8c7a62', nameKey: 'stage0Name', shortKey: 'stage0Short', descKey: 'stage0Desc' },
  { id: 1, startH: 4, endH: 12, range: '4–12h', color: '#4d7585', nameKey: 'stage1Name', shortKey: 'stage1Short', descKey: 'stage1Desc' },
  { id: 2, startH: 12, endH: 16, range: '12–16h', color: '#b87333', nameKey: 'stage2Name', shortKey: 'stage2Short', descKey: 'stage2Desc' },
  { id: 3, startH: 16, endH: 24, range: '16–24h', color: '#2f5d4f', nameKey: 'stage3Name', shortKey: 'stage3Short', descKey: 'stage3Desc' },
  { id: 4, startH: 24, endH: 72, range: '24h+', color: '#5e4b75', nameKey: 'stage4Name', shortKey: 'stage4Short', descKey: 'stage4Desc' }
]);

const VALID_FEELINGS = new Set(['good', 'hungry', 'tired']);
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const MAX_FAST_MS = 168 * HOUR_MS;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * 116;
const DATA_KEY = 'fasting-clock.data.v1';
const LANG_KEY = 'fasting-clock.language';
const APP_SLUG = 'fasting-clock';

function getStageForHours(hours) {
  const h = Math.max(0, Number.isFinite(hours) ? hours : 0);
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (h >= STAGES[i].startH) return STAGES[i];
  }
  return STAGES[0];
}

function sanitizeNote(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 140);
}

function makeId() {
  return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function localDateKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function parseDateKey(key) {
  const parts = String(key).split('-').map(Number);
  return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
}

function toDatetimeLocalValue(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return y + '-' + m + '-' + day + 'T' + hh + ':' + mm;
}

function fromDatetimeLocalValue(val) {
  if (typeof val !== 'string' || !val.trim()) return NaN;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(val.trim());
  if (!m) return NaN;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0);
  return Number.isNaN(dt.getTime()) ? NaN : dt.getTime();
}

function formatHMS(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function formatHM(ms) {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h + 'h ' + String(m).padStart(2, '0') + 'm';
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const startMs = Number(raw.startMs);
  const endMs = Number(raw.endMs);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  if (endMs <= startMs || endMs - startMs > MAX_FAST_MS) return null;
  if (startMs < Date.UTC(2015, 0, 1) || endMs > Date.now() + DAY_MS) return null;
  const protocol = Object.hasOwn(PROTOCOLS, raw.protocol) ? raw.protocol : '16:8';
  const rawTarget = Number(raw.targetHours);
  const targetHours = Number.isFinite(rawTarget) && rawTarget >= 1 && rawTarget <= 120
    ? rawTarget
    : PROTOCOLS[protocol].fastHours;
  const feeling = VALID_FEELINGS.has(raw.feeling) ? raw.feeling : 'good';
  const id = typeof raw.id === 'string' && /^[\w-]{3,40}$/.test(raw.id) ? raw.id : makeId();
  return {
    id,
    startMs: Math.round(startMs),
    endMs: Math.round(endMs),
    targetHours,
    protocol,
    feeling,
    note: sanitizeNote(raw.note)
  };
}

function normalizeActiveFast(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const startMs = Number(raw.startMs);
  if (!Number.isFinite(startMs) || startMs < Date.UTC(2015, 0, 1) || startMs > Date.now() + 60000) return null;
  const protocol = Object.hasOwn(PROTOCOLS, raw.protocol) ? raw.protocol : '16:8';
  const rawTarget = Number(raw.targetHours);
  const targetHours = Number.isFinite(rawTarget) && rawTarget >= 1 && rawTarget <= 120
    ? rawTarget
    : PROTOCOLS[protocol].fastHours;
  return {
    startMs: Math.round(startMs),
    targetHours,
    protocol,
    note: sanitizeNote(raw.note)
  };
}

function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (!Array.isArray(payload.history)) return null;
  const history = [];
  for (const item of payload.history) {
    const clean = normalizeRecord(item);
    if (clean) history.push(clean);
  }
  history.sort((a, b) => b.endMs - a.endMs);
  const protocol = Object.hasOwn(PROTOCOLS, payload.protocol) ? payload.protocol : '16:8';
  const activeFast = normalizeActiveFast(payload.activeFast);
  if (!history.length && !activeFast && payload.history.length > 0) return null;
  return { protocol, activeFast, history };
}

function createSampleState(nowMs = Date.now()) {
  const startMs = nowMs - Math.round(13.7 * HOUR_MS);
  const history = [];
  const samplePattern = [
    { daysAgo: 1, hours: 16.5, protocol: '16:8', feeling: 'good', note: 'Black coffee in the morning' },
    { daysAgo: 2, hours: 18.2, protocol: '18:6', feeling: 'good', note: '' },
    { daysAgo: 3, hours: 16.1, protocol: '16:8', feeling: 'hungry', note: 'Early dinner' },
    { daysAgo: 4, hours: 15.0, protocol: '16:8', feeling: 'tired', note: '' },
    { daysAgo: 5, hours: 16.8, protocol: '16:8', feeling: 'good', note: 'Felt steady all morning' },
    { daysAgo: 6, hours: 20.1, protocol: '20:4', feeling: 'good', note: '' },
    { daysAgo: 8, hours: 16.4, protocol: '16:8', feeling: 'good', note: '' },
    { daysAgo: 9, hours: 17.5, protocol: '16:8', feeling: 'good', note: 'Sparkling water helped' },
    { daysAgo: 11, hours: 14.2, protocol: '16:8', feeling: 'hungry', note: '' },
    { daysAgo: 12, hours: 18.5, protocol: '18:6', feeling: 'good', note: '' },
    { daysAgo: 14, hours: 16.3, protocol: '16:8', feeling: 'good', note: '' },
    { daysAgo: 15, hours: 22.8, protocol: 'OMAD', feeling: 'tired', note: 'One dinner meal' }
  ];
  const baseNoon = new Date(nowMs);
  baseNoon.setHours(12, 15, 0, 0);
  for (const s of samplePattern) {
    const end = baseNoon.getTime() - s.daysAgo * DAY_MS;
    const start = end - Math.round(s.hours * HOUR_MS);
    history.push({
      id: 'sample-' + s.daysAgo,
      startMs: start,
      endMs: end,
      targetHours: PROTOCOLS[s.protocol].fastHours,
      protocol: s.protocol,
      feeling: s.feeling,
      note: s.note
    });
  }
  history.sort((a, b) => b.endMs - a.endMs);
  return {
    schemaVersion: 1,
    isSample: true,
    protocol: '16:8',
    elapsedMode: 'elapsed',
    activeFast: {
      startMs,
      targetHours: 16,
      protocol: '16:8',
      note: ''
    },
    history,
    lastEndedMs: history[0]?.endMs ?? null
  };
}

function createEmptyState(protocol = '16:8') {
  return {
    schemaVersion: 1,
    isSample: false,
    protocol: Object.hasOwn(PROTOCOLS, protocol) ? protocol : '16:8',
    elapsedMode: 'elapsed',
    activeFast: null,
    history: [],
    lastEndedMs: null
  };
}

function computeStreak(history, nowMs = Date.now()) {
  if (!history.length) return 0;
  const days = new Set(history.map(r => localDateKey(r.endMs)));
  const cursor = new Date(nowMs);
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(localDateKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (days.has(localDateKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);

  // Storage helpers (all guarded for Safari private mode / quota / corruption)
  function loadState() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (!raw) return createSampleState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createSampleState();
      const protocol = Object.hasOwn(PROTOCOLS, parsed.protocol) ? parsed.protocol : '16:8';
      const elapsedMode = parsed.elapsedMode === 'remaining' ? 'remaining' : 'elapsed';
      const activeFast = normalizeActiveFast(parsed.activeFast);
      const history = Array.isArray(parsed.history)
        ? parsed.history.map(normalizeRecord).filter(Boolean).sort((a, b) => b.endMs - a.endMs)
        : [];
      const lastEndedMs = Number.isFinite(Number(parsed.lastEndedMs))
        ? Number(parsed.lastEndedMs)
        : (history[0]?.endMs ?? null);
      return {
        schemaVersion: 1,
        isSample: Boolean(parsed.isSample),
        protocol,
        elapsedMode,
        activeFast,
        history,
        lastEndedMs
      };
    } catch {
      return createSampleState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(state));
    } catch { /* Private browsing or quota full; keep working in memory */ }
  }

  // Global state
  var state = loadState();
  let choice = null;
  try { choice = matchLanguage(new URLSearchParams(location.search).get('lang')); } catch {}
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let selectedDateKey = localDateKey(Date.now());
  let previewStageId = null;
  let editMode = 'add'; // 'add' | 'edit' | 'start'
  let editingRecordId = null;
  let endFeeling = 'good';
  let editFeeling = 'good';
  let pendingImport = null;
  let undoSnapshot = null;
  let undoTimer = 0;
  let toastTimer = 0;
  let tickTimer = 0;

  const langSelect = el('language');
  const helpDialog = el('helpDialog');
  const endDialog = el('endDialog');
  const editDialog = el('editDialog');
  const importDialog = el('importDialog');
  const confirmClearDialog = el('confirmClearDialog');
  const toastEl = el('toast');
  const toastText = el('toastText');
  const toastUndo = el('toastUndo');

  el('version').textContent = RELEASE;
  langSelect.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    langSelect.add(new Option(text.name, code));
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function t(key, vars) {
    const lang = currentLang();
    const dict = messages[lang] || messages.en;
    let str = Object.hasOwn(dict, key) ? dict[key] : (messages.en[key] ?? key);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll('{' + k + '}', String(v));
      }
    }
    return str;
  }

  function showToast(message, options = {}) {
    if (!toastEl || !toastText) return;
    clearTimeout(toastTimer);
    clearTimeout(undoTimer);
    toastText.textContent = String(message ?? '');
    if (typeof options.onUndo === 'function') {
      undoSnapshot = options.onUndo;
      toastUndo.hidden = false;
    } else {
      undoSnapshot = null;
      toastUndo.hidden = true;
    }
    if (typeof toastEl.showPopover === 'function') {
      try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
      try { toastEl.showPopover(); } catch {}
    }
    toastEl.classList.add('show');
    const ms = options.durationMs ?? (undoSnapshot ? 5000 : 1900);
    toastTimer = setTimeout(hideToast, ms);
  }

  function hideToast() {
    if (!toastEl) return;
    toastEl.classList.remove('show');
    toastUndo.hidden = true;
    undoSnapshot = null;
    if (typeof toastEl.hidePopover === 'function') {
      try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
    }
  }

  function formatWallTime(ms) {
    const lang = currentLang();
    try {
      return new Intl.DateTimeFormat(lang, {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date(ms));
    } catch {
      const d = new Date(ms);
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
  }

  function formatShortTime(ms) {
    const d = new Date(ms);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function formatMonthLabel(year, month) {
    const lang = currentLang();
    try {
      return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long' }).format(new Date(year, month, 1));
    } catch {
      return year + '-' + String(month + 1).padStart(2, '0');
    }
  }

  function formatDateHeading(dateKey) {
    const lang = currentLang();
    const dt = parseDateKey(dateKey);
    try {
      return new Intl.DateTimeFormat(lang, {
        year: 'numeric', month: 'short', day: 'numeric', weekday: 'short'
      }).format(dt);
    } catch {
      return dateKey;
    }
  }

  function translate() {
    const code = currentLang();
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t('appTitle');
    langSelect.options[0].textContent = t('auto');
    langSelect.value = choice || 'auto';

    el('help').setAttribute('aria-label', t('help'));
    el('language').setAttribute('aria-label', t('language'));
    for (const id of ['close', 'endCloseBtn', 'editCloseBtn', 'importCloseBtn', 'confirmClearCloseBtn']) {
      const btn = el(id);
      if (btn) btn.setAttribute('aria-label', t('close'));
    }
    el('prevMonthBtn').setAttribute('aria-label', t('prevMonth'));
    el('nextMonthBtn').setAttribute('aria-label', t('nextMonth'));
    document.querySelector('.protocol-bar')?.setAttribute('aria-label', t('protocolGroup'));

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (key) node.textContent = t(key);
    }

    el('endNoteInput').placeholder = t('notePlaceholder');
    el('editNoteInput').placeholder = t('notePlaceholder');

    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    renderAll();
  }

  function renderProtocolBar() {
    for (const btn of document.querySelectorAll('.proto-btn')) {
      btn.setAttribute('aria-pressed', btn.dataset.protocol === state.protocol ? 'true' : 'false');
    }
  }

  function renderDialTicks(targetHours, elapsedHours) {
    const g = el('dialTicks');
    if (!g) return;
    g.replaceChildren();
    const scale = Math.max(targetHours, 16);
    const markers = [4, 12, 16, 24].filter(h => h <= scale);
    const ns = 'http://www.w3.org/2000/svg';
    for (const h of markers) {
      const angle = (h / scale) * Math.PI * 2 - Math.PI / 2;
      const r1 = 104;
      const r2 = 128;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (140 + Math.cos(angle) * r1).toFixed(2));
      line.setAttribute('y1', (140 + Math.sin(angle) * r1).toFixed(2));
      line.setAttribute('x2', (140 + Math.cos(angle) * r2).toFixed(2));
      line.setAttribute('y2', (140 + Math.sin(angle) * r2).toFixed(2));
      if (elapsedHours >= h) line.setAttribute('class', 'is-reached');
      g.appendChild(line);
    }
  }

  function renderTimer() {
    const now = Date.now();
    const timerPanel = document.querySelector('.panel-timer');
    const progressEl = el('dialProgress');
    const knobEl = el('dialKnob');
    const targetHours = state.activeFast ? state.activeFast.targetHours : PROTOCOLS[state.protocol].fastHours;
    const targetMs = targetHours * HOUR_MS;

    progressEl.style.strokeDasharray = String(DIAL_CIRCUMFERENCE);

    if (state.activeFast) {
      const elapsedMs = Math.max(0, now - state.activeFast.startMs);
      const elapsedHours = elapsedMs / HOUR_MS;
      const ratio = Math.min(1, elapsedMs / targetMs);
      const goalMet = elapsedMs >= targetMs;

      timerPanel.classList.remove('is-idle', 'is-eating');
      el('statusLabel').textContent = goalMet ? t('statusGoalMet') : t('statusFasting');

      if (state.elapsedMode === 'remaining') {
        if (goalMet) {
          el('timerDisplay').textContent = '+' + formatHMS(elapsedMs - targetMs);
          el('modeToggleText').textContent = t('overGoal');
        } else {
          el('timerDisplay').textContent = formatHMS(targetMs - elapsedMs);
          el('modeToggleText').textContent = t('modeRemaining');
        }
      } else {
        el('timerDisplay').textContent = formatHMS(elapsedMs);
        el('modeToggleText').textContent = t('modeElapsed');
      }
      el('modeToggle').setAttribute('aria-pressed', state.elapsedMode === 'remaining' ? 'true' : 'false');
      el('pctLabel').textContent = Math.floor((elapsedMs / targetMs) * 100) + '%';

      const stage = getStageForHours(elapsedHours);
      el('stageBadgeText').textContent = t(stage.nameKey) + ' · ' + stage.range;
      const dot = el('stageBadge').querySelector('.stage-dot');
      if (dot) dot.style.background = stage.color;

      const offset = DIAL_CIRCUMFERENCE * (1 - ratio);
      progressEl.style.strokeDashoffset = String(offset);
      progressEl.style.stroke = goalMet ? '#2f5d4f' : stage.color;
      knobEl.style.stroke = goalMet ? '#2f5d4f' : stage.color;
      const angle = ratio * Math.PI * 2 - Math.PI / 2;
      knobEl.setAttribute('cx', (140 + Math.cos(angle) * 116).toFixed(2));
      knobEl.setAttribute('cy', (140 + Math.sin(angle) * 116).toFixed(2));
      knobEl.style.opacity = '1';

      renderDialTicks(targetHours, elapsedHours);

      el('startedCaption').textContent = t('startedLabel');
      el('startedTime').textContent = formatWallTime(state.activeFast.startMs);
      el('goalCaption').textContent = t('goalLabel');
      el('goalTime').textContent = formatWallTime(state.activeFast.startMs + targetMs);

      el('primaryAction').textContent = t('endFast');
      el('editStartBtn').textContent = t('editStart');
      el('stageHourPill').textContent = elapsedHours.toFixed(1) + 'h';
      renderStages(elapsedHours);
    } else {
      const hasLast = Number.isFinite(state.lastEndedMs);
      const sinceEndMs = hasLast ? Math.max(0, now - state.lastEndedMs) : 0;
      timerPanel.classList.add(hasLast ? 'is-eating' : 'is-idle');
      if (hasLast) timerPanel.classList.remove('is-idle');
      else timerPanel.classList.remove('is-eating');

      el('statusLabel').textContent = t('statusIdle');
      el('timerDisplay').textContent = hasLast ? formatHMS(sinceEndMs) : formatHMS(targetMs);
      el('modeToggleText').textContent = hasLast ? t('eatingLabel') : t('targetLabel');
      el('pctLabel').textContent = targetHours + 'h';
      el('stageBadgeText').textContent = state.protocol + ' · ' + targetHours + 'h';
      const dot = el('stageBadge').querySelector('.stage-dot');
      if (dot) dot.style.background = hasLast ? '#8c5a3c' : '#8c7a62';

      progressEl.style.strokeDashoffset = String(DIAL_CIRCUMFERENCE);
      knobEl.style.opacity = '0';
      renderDialTicks(targetHours, 0);

      el('startedCaption').textContent = t('eatingLabel');
      el('startedTime').textContent = hasLast ? formatWallTime(state.lastEndedMs) : t('notStarted');
      el('goalCaption').textContent = t('goalLabel');
      el('goalTime').textContent = targetHours + 'h (' + state.protocol + ')';

      el('primaryAction').textContent = t('startFast');
      el('editStartBtn').textContent = t('logPastFast');
      el('stageHourPill').textContent = '0.0h';
      renderStages(0);
    }

    el('sampleBanner').hidden = !state.isSample;
  }

  function renderStages(elapsedHours) {
    const activeStage = state.activeFast ? getStageForHours(elapsedHours) : STAGES[0];
    const shownStage = previewStageId !== null
      ? (STAGES.find(s => s.id === previewStageId) || activeStage)
      : activeStage;

    const list = el('stageTimeline');
    list.replaceChildren();
    for (const s of STAGES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'listitem');
      const isCurrent = Boolean(state.activeFast) && s.id === activeStage.id;
      const isReached = Boolean(state.activeFast) && elapsedHours >= s.startH;
      const isSelected = previewStageId === s.id;
      btn.className = 'stage-chip' +
        (isReached ? ' is-reached' : '') +
        (isCurrent ? ' is-current' : '') +
        (isSelected ? ' is-selected' : '');
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

      const dot = document.createElement('span');
      dot.className = 'stage-dot';
      dot.style.background = isReached || isSelected ? s.color : '#c7c3b7';

      const hour = document.createElement('span');
      hour.className = 'stage-chip-hour';
      hour.dir = 'ltr';
      hour.textContent = s.startH + 'h';

      const label = document.createElement('span');
      label.className = 'stage-chip-label';
      label.textContent = t(s.shortKey);

      btn.append(dot, hour, label);
      btn.onclick = () => {
        previewStageId = previewStageId === s.id ? null : s.id;
        renderStages(state.activeFast ? Math.max(0, (Date.now() - state.activeFast.startMs) / HOUR_MS) : 0);
      };
      list.appendChild(btn);
    }

    el('stageDetailDot').style.background = shownStage.color;
    el('stageDetailTitle').textContent = t(shownStage.nameKey);
    el('stageDetailRange').textContent = shownStage.range;
    el('stageDetailDesc').textContent = t(shownStage.descKey);
  }

  function renderStats() {
    const streak = computeStreak(state.history);
    const monthPrefix = viewYear + '-' + String(viewMonth + 1).padStart(2, '0') + '-';
    const monthRecords = state.history.filter(r => localDateKey(r.endMs).startsWith(monthPrefix));
    const avg = monthRecords.length
      ? monthRecords.reduce((sum, r) => sum + (r.endMs - r.startMs) / HOUR_MS, 0) / monthRecords.length
      : (state.history.length
        ? state.history.reduce((sum, r) => sum + (r.endMs - r.startMs) / HOUR_MS, 0) / state.history.length
        : 0);

    el('statStreak').textContent = String(streak);
    el('statMonthCount').textContent = String(monthRecords.length);
    el('statAvg').textContent = avg.toFixed(1);
  }

  function renderCalendar() {
    el('monthLabel').textContent = formatMonthLabel(viewYear, viewMonth);
    const wdRow = el('weekdayRow');
    wdRow.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const span = document.createElement('span');
      span.textContent = t('weekday' + i);
      wdRow.appendChild(span);
    }

    const byDay = new Map();
    for (const r of state.history) {
      const key = localDateKey(r.endMs);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(r);
    }

    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const todayKey = localDateKey(Date.now());
    const grid = el('calendarGrid');
    grid.replaceChildren();

    for (let i = 0; i < firstDay; i++) {
      const blank = document.createElement('div');
      blank.className = 'cal-day is-empty';
      grid.appendChild(blank);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const key = viewYear + '-' + String(viewMonth + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const items = byDay.get(key) || [];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day' +
        (key === todayKey ? ' is-today' : '') +
        (key === selectedDateKey ? ' is-selected' : '');
      btn.setAttribute('aria-pressed', key === selectedDateKey ? 'true' : 'false');

      const num = document.createElement('span');
      num.textContent = String(d);

      const dot = document.createElement('span');
      const metGoal = items.some(r => (r.endMs - r.startMs) >= r.targetHours * HOUR_MS);
      dot.className = 'cal-dot ' + (!items.length ? 'is-none' : (metGoal ? 'is-goal' : 'is-short'));

      btn.append(num, dot);
      btn.setAttribute('aria-label', key + (items.length ? ' (' + items.length + ')' : ''));
      btn.onclick = () => {
        selectedDateKey = key;
        renderCalendar();
        renderDayDetail();
      };
      grid.appendChild(btn);
    }
  }

  function renderDayDetail() {
    el('selectedDateLabel').textContent = formatDateHeading(selectedDateKey);
    const list = el('dayEntries');
    list.replaceChildren();
    const items = state.history
      .filter(r => localDateKey(r.endMs) === selectedDateKey)
      .sort((a, b) => b.endMs - a.endMs);

    el('dayEmptyText').hidden = items.length > 0;
    for (const r of items) {
      const li = document.createElement('li');
      li.className = 'entry-item';
      const durMs = r.endMs - r.startMs;
      const metGoal = durMs >= r.targetHours * HOUR_MS;

      const top = document.createElement('div');
      top.className = 'entry-top';
      const dur = document.createElement('span');
      dur.className = 'entry-duration';
      dur.dir = 'ltr';
      dur.textContent = formatHM(durMs);

      const badge = document.createElement('span');
      badge.className = 'entry-tag' + (metGoal ? ' is-goal' : '');
      badge.textContent = r.protocol + ' · ' + t(metGoal ? 'goalReachedTag' : 'shortFastTag');
      top.append(dur, badge);

      const meta = document.createElement('div');
      meta.className = 'entry-meta';
      const range = document.createElement('span');
      range.dir = 'ltr';
      range.textContent = formatShortTime(r.startMs) + ' → ' + formatShortTime(r.endMs);
      const feeling = document.createElement('span');
      feeling.textContent = t('feeling' + r.feeling[0].toUpperCase() + r.feeling.slice(1));
      meta.append(range, feeling);

      li.append(top, meta);
      if (r.note) {
        const note = document.createElement('p');
        note.className = 'entry-note';
        note.textContent = r.note;
        li.appendChild(note);
      }

      const actions = document.createElement('div');
      actions.className = 'entry-actions';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'link-btn';
      editBtn.textContent = t('editRecord');
      editBtn.onclick = () => openEditRecordDialog(r);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'link-btn danger-link';
      delBtn.textContent = t('deleteRecord');
      delBtn.onclick = () => deleteRecord(r.id);

      actions.append(editBtn, delBtn);
      li.appendChild(actions);
      list.appendChild(li);
    }
  }

  function renderAll() {
    renderProtocolBar();
    renderTimer();
    renderStats();
    renderCalendar();
    renderDayDetail();
  }

  // Tick loop management (cleared on hidden/pagehide to avoid background battery drain)
  function startTicking() {
    stopTicking();
    if (document.visibilityState === 'hidden' || !state.activeFast) return;
    tickTimer = setInterval(renderTimer, 1000);
  }

  function stopTicking() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = 0;
    }
  }

  // Dialog openers & actions
  function syncFeelingButtons(selector, value) {
    for (const btn of document.querySelectorAll(selector)) {
      btn.setAttribute('aria-pressed', btn.dataset.feeling === value ? 'true' : 'false');
    }
  }

  function updateEndPreview() {
    const startMs = fromDatetimeLocalValue(el('endStartInput').value);
    const endMs = fromDatetimeLocalValue(el('endEndInput').value);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      el('endDurationPreview').textContent = '—';
      el('endStagePreview').textContent = '—';
      return;
    }
    const durMs = endMs - startMs;
    const stage = getStageForHours(durMs / HOUR_MS);
    el('endDurationPreview').textContent = formatHM(durMs);
    el('endStagePreview').textContent = t(stage.nameKey) + ' · ' + stage.range;
  }

  function openEndDialog() {
    if (!state.activeFast) return;
    const now = Date.now();
    endFeeling = 'good';
    el('endStartInput').value = toDatetimeLocalValue(state.activeFast.startMs);
    el('endEndInput').value = toDatetimeLocalValue(now);
    el('endNoteInput').value = state.activeFast.note || '';
    el('endError').hidden = true;
    syncFeelingButtons('.feeling-btn', endFeeling);
    updateEndPreview();
    endDialog.showModal();
  }

  function openEditStartDialog() {
    if (!state.activeFast) {
      openAddRecordDialog(selectedDateKey);
      return;
    }
    editMode = 'start';
    editingRecordId = null;
    el('editDialogTitle').textContent = t('editDialogTitleStart');
    el('editProtocolSelect').value = state.activeFast.protocol;
    el('editStartInput').value = toDatetimeLocalValue(state.activeFast.startMs);
    el('editEndWrap').hidden = true;
    el('editFeelingWrap').hidden = true;
    el('editNoteInput').value = state.activeFast.note || '';
    el('editError').hidden = true;
    editDialog.showModal();
  }

  function openAddRecordDialog(dateKey) {
    editMode = 'add';
    editingRecordId = null;
    editFeeling = 'good';
    const dt = parseDateKey(dateKey || selectedDateKey);
    const endDt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0, 0);
    const now = Date.now();
    const endMs = Math.min(endDt.getTime(), now);
    const startMs = endMs - PROTOCOLS[state.protocol].fastHours * HOUR_MS;
    el('editDialogTitle').textContent = t('editDialogTitleAdd');
    el('editProtocolSelect').value = state.protocol;
    el('editStartInput').value = toDatetimeLocalValue(startMs);
    el('editEndInput').value = toDatetimeLocalValue(endMs);
    el('editEndWrap').hidden = false;
    el('editFeelingWrap').hidden = false;
    el('editNoteInput').value = '';
    el('editError').hidden = true;
    syncFeelingButtons('.edit-feeling-btn', editFeeling);
    editDialog.showModal();
  }

  function openEditRecordDialog(record) {
    editMode = 'edit';
    editingRecordId = record.id;
    editFeeling = record.feeling || 'good';
    el('editDialogTitle').textContent = t('editDialogTitleEdit');
    el('editProtocolSelect').value = record.protocol;
    el('editStartInput').value = toDatetimeLocalValue(record.startMs);
    el('editEndInput').value = toDatetimeLocalValue(record.endMs);
    el('editEndWrap').hidden = false;
    el('editFeelingWrap').hidden = false;
    el('editNoteInput').value = record.note || '';
    el('editError').hidden = true;
    syncFeelingButtons('.edit-feeling-btn', editFeeling);
    editDialog.showModal();
  }

  function showFormError(node, key) {
    node.textContent = t(key);
    node.hidden = false;
  }

  function snapshotState() {
    return JSON.parse(JSON.stringify(state));
  }

  function deleteRecord(id) {
    const prev = snapshotState();
    const nextHistory = state.history.filter(r => r.id !== id);
    if (nextHistory.length === state.history.length) return;
    state.history = nextHistory;
    state.lastEndedMs = state.history[0]?.endMs ?? null;
    saveState();
    renderAll();
    showToast(t('recordDeleted'), {
      onUndo: () => {
        state = prev;
        saveState();
        renderAll();
        startTicking();
      }
    });
  }

  function clearSample() {
    const prev = snapshotState();
    state = createEmptyState(state.protocol);
    saveState();
    stopTicking();
    renderAll();
    showToast(t('sampleCleared'), {
      onUndo: () => {
        state = prev;
        saveState();
        renderAll();
        startTicking();
      }
    });
  }

  function exportJsonBackup() {
    const payload = {
      app: APP_SLUG,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      protocol: state.protocol,
      activeFast: state.activeFast,
      history: state.history
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = 'fasting-clock-backup-' + localDateKey(Date.now()) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('backupExported'));
  }

  async function shareProgress() {
    const streak = computeStreak(state.history);
    let summary;
    if (state.activeFast) {
      const hours = ((Date.now() - state.activeFast.startMs) / HOUR_MS).toFixed(1);
      const stage = t(getStageForHours(Number(hours)).nameKey);
      summary = t('shareSummaryFasting', {
        protocol: state.activeFast.protocol,
        hours,
        stage,
        streak
      });
    } else {
      summary = t('shareSummaryIdle', { protocol: state.protocol, streak });
    }
    const shareUrl = location.protocol === 'file:' ? 'https://peterkuo.github.io/fasting-clock/' : location.href.split('#')[0];
    const fullText = summary + '\n' + shareUrl;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: t('appTitle'), text: summary, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(fullText);
        showToast(t('shareCopied'));
        return;
      }
    } catch { /* fallback below */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = fullText;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? t('shareCopied') : t('shareFailed'));
    } catch {
      showToast(t('shareFailed'));
    }
  }

  // Event bindings
  for (const btn of document.querySelectorAll('.proto-btn')) {
    btn.onclick = () => {
      const next = btn.dataset.protocol;
      if (!Object.hasOwn(PROTOCOLS, next)) return;
      state.protocol = next;
      if (state.activeFast) {
        state.activeFast.protocol = next;
        state.activeFast.targetHours = PROTOCOLS[next].fastHours;
      }
      saveState();
      renderAll();
    };
  }

  el('modeToggle').onclick = () => {
    if (!state.activeFast) return;
    state.elapsedMode = state.elapsedMode === 'elapsed' ? 'remaining' : 'elapsed';
    saveState();
    renderTimer();
  };

  el('primaryAction').onclick = () => {
    if (state.activeFast) {
      openEndDialog();
    } else {
      state.activeFast = {
        startMs: Date.now(),
        targetHours: PROTOCOLS[state.protocol].fastHours,
        protocol: state.protocol,
        note: ''
      };
      previewStageId = null;
      saveState();
      renderAll();
      startTicking();
      showToast(t('fastStarted'));
    }
  };

  el('editStartBtn').onclick = openEditStartDialog;
  el('clearSampleBtn').onclick = clearSample;
  el('logPastBtn').onclick = () => openAddRecordDialog(selectedDateKey);
  el('logThisDayBtn').onclick = () => openAddRecordDialog(selectedDateKey);

  el('prevMonthBtn').onclick = () => {
    viewMonth--;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderStats();
    renderCalendar();
  };
  el('nextMonthBtn').onclick = () => {
    viewMonth++;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderStats();
    renderCalendar();
  };

  // End fast dialog
  el('endStartInput').addEventListener('input', updateEndPreview);
  el('endEndInput').addEventListener('input', updateEndPreview);
  for (const btn of document.querySelectorAll('.feeling-btn')) {
    btn.onclick = () => {
      endFeeling = btn.dataset.feeling;
      syncFeelingButtons('.feeling-btn', endFeeling);
    };
  }
  el('keepFastingBtn').onclick = () => endDialog.close();
  el('saveFastBtn').onclick = () => {
    const startMs = fromDatetimeLocalValue(el('endStartInput').value);
    const endMs = fromDatetimeLocalValue(el('endEndInput').value);
    const err = el('endError');
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return showFormError(err, 'errInvalidTime');
    if (endMs <= startMs) return showFormError(err, 'errEndBeforeStart');
    if (endMs - startMs > MAX_FAST_MS) return showFormError(err, 'errTooLong');

    const prev = snapshotState();
    const record = {
      id: makeId(),
      startMs,
      endMs,
      targetHours: state.activeFast ? state.activeFast.targetHours : PROTOCOLS[state.protocol].fastHours,
      protocol: state.activeFast ? state.activeFast.protocol : state.protocol,
      feeling: endFeeling,
      note: sanitizeNote(el('endNoteInput').value)
    };
    state.history.unshift(record);
    state.history.sort((a, b) => b.endMs - a.endMs);
    state.activeFast = null;
    state.lastEndedMs = record.endMs;
    selectedDateKey = localDateKey(record.endMs);
    const endDate = new Date(record.endMs);
    viewYear = endDate.getFullYear();
    viewMonth = endDate.getMonth();
    saveState();
    stopTicking();
    endDialog.close();
    renderAll();
    showToast(t('fastSaved'), {
      onUndo: () => {
        state = prev;
        saveState();
        renderAll();
        startTicking();
      }
    });
  };
  el('discardFastBtn').onclick = () => {
    const prev = snapshotState();
    state.activeFast = null;
    saveState();
    stopTicking();
    endDialog.close();
    renderAll();
    showToast(t('fastDiscarded'), {
      onUndo: () => {
        state = prev;
        saveState();
        renderAll();
        startTicking();
      }
    });
  };

  // Edit / add record dialog
  for (const btn of document.querySelectorAll('.edit-feeling-btn')) {
    btn.onclick = () => {
      editFeeling = btn.dataset.feeling;
      syncFeelingButtons('.edit-feeling-btn', editFeeling);
    };
  }
  el('editCancelBtn').onclick = () => editDialog.close();
  el('editSaveBtn').onclick = () => {
    const err = el('editError');
    const protocol = Object.hasOwn(PROTOCOLS, el('editProtocolSelect').value) ? el('editProtocolSelect').value : '16:8';
    const startMs = fromDatetimeLocalValue(el('editStartInput').value);
    if (!Number.isFinite(startMs)) return showFormError(err, 'errInvalidTime');
    if (editMode === 'start') {
      if (startMs > Date.now() + 60000) return showFormError(err, 'errFutureTime');
      state.protocol = protocol;
      state.activeFast = {
        startMs,
        targetHours: PROTOCOLS[protocol].fastHours,
        protocol,
        note: sanitizeNote(el('editNoteInput').value)
      };
      saveState();
      editDialog.close();
      renderAll();
      startTicking();
      showToast(t('fastUpdated'));
      return;
    }

    const endMs = fromDatetimeLocalValue(el('editEndInput').value);
    if (!Number.isFinite(endMs)) return showFormError(err, 'errInvalidTime');
    if (endMs <= startMs) return showFormError(err, 'errEndBeforeStart');
    if (endMs - startMs > MAX_FAST_MS) return showFormError(err, 'errTooLong');

    const note = sanitizeNote(el('editNoteInput').value);
    if (editMode === 'edit' && editingRecordId) {
      const idx = state.history.findIndex(r => r.id === editingRecordId);
      if (idx >= 0) {
        state.history[idx] = {
          ...state.history[idx],
          startMs,
          endMs,
          protocol,
          targetHours: PROTOCOLS[protocol].fastHours,
          feeling: editFeeling,
          note
        };
      }
    } else {
      state.history.unshift({
        id: makeId(),
        startMs,
        endMs,
        protocol,
        targetHours: PROTOCOLS[protocol].fastHours,
        feeling: editFeeling,
        note
      });
    }
    state.history.sort((a, b) => b.endMs - a.endMs);
    state.lastEndedMs = state.history[0]?.endMs ?? state.lastEndedMs;
    selectedDateKey = localDateKey(endMs);
    const d = new Date(endMs);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    saveState();
    editDialog.close();
    renderAll();
    showToast(editMode === 'edit' ? t('fastUpdated') : t('fastSaved'));
  };

  // Help, Language, Share, Backup, Reset
  el('help').onclick = () => helpDialog.showModal();
  el('shareBtn').onclick = shareProgress;
  el('exportJsonBtn').onclick = exportJsonBackup;
  el('importJsonBtn').onclick = () => el('importFile').click();
  el('importFile').onchange = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const clean = validateBackupPayload(parsed);
      if (!clean) throw Error('Invalid schema');
      pendingImport = clean;
      el('importSummary').textContent = t('importSummaryTpl', { n: clean.history.length });
      importDialog.showModal();
    } catch {
      showToast(t('importFailed'), { durationMs: 3200 });
    }
  };
  el('importCancelBtn').onclick = () => {
    pendingImport = null;
    importDialog.close();
  };
  el('importMergeBtn').onclick = () => {
    if (!pendingImport) return;
    const seen = new Set(state.history.map(r => r.id));
    let added = 0;
    for (const r of pendingImport.history) {
      if (!seen.has(r.id)) {
        state.history.push(r);
        seen.add(r.id);
        added++;
      }
    }
    state.history.sort((a, b) => b.endMs - a.endMs);
    state.isSample = false;
    state.lastEndedMs = state.history[0]?.endMs ?? state.lastEndedMs;
    saveState();
    pendingImport = null;
    importDialog.close();
    helpDialog.close();
    renderAll();
    startTicking();
    showToast(t('importSuccess', { n: added }));
  };
  el('importReplaceBtn').onclick = () => {
    if (!pendingImport) return;
    const count = pendingImport.history.length;
    state = {
      schemaVersion: 1,
      isSample: false,
      protocol: pendingImport.protocol,
      elapsedMode: state.elapsedMode,
      activeFast: pendingImport.activeFast,
      history: pendingImport.history,
      lastEndedMs: pendingImport.history[0]?.endMs ?? null
    };
    saveState();
    pendingImport = null;
    importDialog.close();
    helpDialog.close();
    renderAll();
    startTicking();
    showToast(t('importSuccess', { n: count }));
  };

  el('clearAllBtn').onclick = () => confirmClearDialog.showModal();
  el('confirmClearCancelBtn').onclick = () => confirmClearDialog.close();
  el('confirmClearBtn').onclick = () => {
    const prev = snapshotState();
    state = createEmptyState('16:8');
    saveState();
    stopTicking();
    confirmClearDialog.close();
    helpDialog.close();
    renderAll();
    showToast(t('allDataCleared'), {
      onUndo: () => {
        state = prev;
        saveState();
        renderAll();
        startTicking();
      }
    });
  };

  toastUndo.onclick = () => {
    if (typeof undoSnapshot === 'function') {
      const fn = undoSnapshot;
      hideToast();
      fn();
    }
  };

  langSelect.onchange = () => {
    choice = matchLanguage(langSelect.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };

  window.addEventListener('languagechange', () => {
    if (!choice) translate();
  });

  // Keyboard shortcut: '?' opens Help when not focused in a form field
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey &&
        tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
      if (!helpDialog.open) helpDialog.showModal();
    }
  });

  // Timer visibility lifecycle
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopTicking();
    } else {
      renderTimer();
      startTicking();
    }
  });
  window.addEventListener('pagehide', stopTicking);

  // Global error escape hatch
  const errorBanner = el('errorBanner');
  function showFatalEscape() {
    if (errorBanner) errorBanner.hidden = false;
  }
  window.addEventListener('error', showFatalEscape);
  window.addEventListener('unhandledrejection', showFatalEscape);
  el('reloadBtn').onclick = () => {
    errorBanner.hidden = true;
    for (const d of [helpDialog, endDialog, editDialog, importDialog, confirmClearDialog]) {
      if (d?.open) d.close();
    }
    state = loadState();
    translate();
    startTicking();
  };
  el('escapeResetBtn').onclick = () => {
    try { localStorage.removeItem(DATA_KEY); } catch {}
    errorBanner.hidden = true;
    state = createEmptyState('16:8');
    translate();
    stopTicking();
    showToast(t('allDataCleared'));
  };

  // Boot
  translate();
  startTicking();
}

if (typeof module !== 'undefined') {
  module.exports = {
    PROTOCOLS,
    STAGES,
    getStageForHours,
    validateBackupPayload,
    computeStreak,
    createSampleState,
    createEmptyState
  };
}
