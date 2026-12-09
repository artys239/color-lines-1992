import {
  createGame,
  cloneGame,
  lnMove,
  lnReachable,
  lnFindPath,
  lnGameOver,
  clockFromDate,
} from './core/lines-core.js';
import { StageRenderer } from './render/stage.js';
import { sound } from './audio/sound.js';
import {
  loadState,
  saveState,
  qualifiesForTop,
  insertTopScore,
  defaultTopTable,
} from './store/records.js';

const stored = loadState();
let topTable = stored.top;
let lastPlayerName = stored.lastName;
let settings = stored.settings;

const $ = (id) => document.getElementById(id);

const stageCanvas = $('stageCanvas');
const previewCanvas = $('previewCanvas');
const renderer = new StageRenderer(stageCanvas, previewCanvas);

const els = {
  kingScore: $('kingScore'),
  playerScore: $('playerScore'),
  btnPath: $('btnPath'),
  btnSound: $('btnSound'),
  btnHint: $('btnHint'),
  btnGfx: $('btnGfx'),
  btnTop: $('btnTop'),
  btnNew: $('btnNew'),
  btnParty: $('btnParty'),
  btnHelp: $('btnHelp'),
  gfxLabel: $('gfxLabel'),
  crownToast: $('crownToast'),
  modalTop: $('modalTop'),
  topTableBody: $('topTableBody'),
  topSummary: $('topSummary'),
  modalName: $('modalName'),
  nameInput: $('nameInput'),
  namePromptScore: $('namePromptScore'),
  modalHelp: $('modalHelp'),
  modalParty: $('modalParty'),
  partyModeToggle: $('partyModeToggle'),
  playerLabelInput: $('playerLabelInput'),
};

let game = null;
let shown = null;
let sel = null;
let hoverCell = null;
let cursor = { x: 5, y: 5 };
let showCursor = false;
let turnT0 = clockFromDate();
let crowned = false;
let crownAnim = { active: false, start: 0 };
let demoMode = false;
let demoSeed = 1;
let lastDemoStep = 0;
let pendingRank = -1;
let pendingScore = 0;
let pendingReason = 'gameover'; // 'gameover' | 'restart'
let crownToastTimer = null;

let anim = {
  active: false,
  type: null, // 'move' | 'vanish' | 'grow'
  start: 0,
  duration: 0,
  progress: 0,
  path: null,
  colour: 0,
  stepBeeped: -1,
};

function persist() {
  saveState({
    top: topTable,
    lastName: lastPlayerName,
    settings,
  });
}

function bestScore() {
  return topTable[0]?.score ?? 100;
}

function syncUiButtons() {
  sound.enabled = settings.sound;
  sound.mode = settings.gfxMode;

  document.body.classList.toggle('mode-pixel', settings.gfxMode === 'pixel');
  els.btnPath.classList.toggle('is-on', settings.pathHint);
  els.btnSound.classList.toggle('is-on', settings.sound);
  els.btnHint.classList.toggle('is-on', settings.nextHint);
  els.btnGfx.classList.toggle('is-pixel', settings.gfxMode === 'pixel');
  els.gfxLabel.textContent = settings.gfxMode === 'pixel' ? 'PIXEL-ART' : 'HD-РЕТРО';

  els.kingScore.textContent = String(bestScore());
  els.playerScore.textContent = String(game ? game.score : 0);
}

function randomSeed() {
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] || 1;
  }
  return (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0 || 1;
}

function startNewGame(seed = randomSeed()) {
  game = createGame(seed);
  shown = cloneGame(game);
  sel = null;
  anim.active = false;
  anim.type = null;
  crowned = false;
  crownAnim.active = false;
  demoMode = false;
  turnT0 = clockFromDate();
  syncUiButtons();
}

function computeReachableSet() {
  if (!sel || !settings.pathHint || anim.active) return null;
  const set = new Set();
  for (let y = 1; y <= 9; y++) {
    for (let x = 1; x <= 9; x++) {
      if (game.board[x][y] === 0 && lnReachable(game, sel.x, sel.y, x, y)) {
        set.add(`${x},${y}`);
      }
    }
  }
  return set;
}

function computePathSet() {
  if (!sel || !hoverCell || !settings.pathHint || anim.active) return null;
  if (game.board[hoverCell.x][hoverCell.y] !== 0) return null;
  const path = lnFindPath(game, sel.x, sel.y, hoverCell.x, hoverCell.y);
  if (!path) return null;
  return new Set(path.map(([x, y]) => `${x},${y}`));
}

function executeMove(x, y) {
  if (!sel || game.board[sel.x][sel.y] === 0) {
    sel = null;
    return;
  }
  const path = lnFindPath(game, sel.x, sel.y, x, y);
  if (!path || path.length === 0) return;

  const t1 = clockFromDate();
  shown = cloneGame(game);
  const movingColour = game.board[sel.x][sel.y];
  shown.board[sel.x][sel.y] = 0;

  lnMove(game, sel.x, sel.y, x, y, turnT0, t1);
  sel = null;

  const stepMs = demoMode ? 12 : (settings.gfxMode === 'pixel' ? 30 : 26);
  anim = {
    active: true,
    type: 'move',
    start: performance.now(),
    duration: Math.max(80, path.length * stepMs),
    progress: 0,
    path,
    colour: movingColour,
    stepBeeped: -1,
  };
}

function tryMoveOrSelect(x, y) {
  if (anim.active || modalOpen()) return;
  if (demoMode) demoMode = false;

  if (game.board[x][y] > 0) {
    sel = { x, y };
    sound.select();
    return;
  }
  if (!sel) return;

  if (!lnReachable(game, sel.x, sel.y, x, y)) {
    sound.blocked();
    return;
  }

  executeMove(x, y);
}

function finishTurnAnimation() {
  anim.active = false;
  anim.type = null;
  turnT0 = clockFromDate();
  els.playerScore.textContent = String(game.score);

  if (game.score > bestScore() && !crowned) {
    crowned = true;
    crownAnim = { active: true, start: performance.now() };
    sound.crown();
    renderer.spawnConfetti(110);
    showCrownToast(`👑 Корона твоя, ${settings.playerLabel || 'Ирина'}! С Днём Рождения, Мама!`);
  }

  if (lnGameOver(game)) {
    sound.gameOver();
    handleGameEnded('gameover');
  }
}

function updateAnimation(now) {
  if (!anim.active) return;
  const elapsed = Math.max(0, now - anim.start);
  anim.progress = anim.duration > 0 ? Math.max(0, Math.min(1, elapsed / anim.duration)) : 1;

  if (anim.type === 'move' && anim.path) {
    const idx = Math.max(0, Math.min(anim.path.length - 1, Math.floor(anim.progress * anim.path.length)));
    if (idx > anim.stepBeeped && idx > 0) {
      anim.stepBeeped = idx;
      sound.step();
    }
  }

  if (anim.progress < 1) return;

  if (anim.type === 'move') {
    if (anim.path && anim.path.length > 0) {
      const dest = anim.path[anim.path.length - 1];
      shown.board[dest[0]][dest[1]] = anim.colour;
    }
    sound.land();

    let gone = 0;
    let grown = 0;
    const vanishedCells = [];
    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        if (shown.board[x][y] > 0 && game.board[x][y] === 0) {
          gone++;
          vanishedCells.push({ x, y, color: shown.board[x][y] });
        }
        if (shown.board[x][y] === 0 && game.board[x][y] > 0) grown++;
      }
    }

    if (gone > 0) {
      sound.vanish(gone);
      if (settings.partyMode) {
        renderer.spawnLineSparks(vanishedCells);
      }
      anim = {
        active: true,
        type: 'vanish',
        start: now,
        duration: settings.gfxMode === 'pixel' ? 180 : 240,
        progress: 0,
        path: null,
        colour: 0,
        stepBeeped: -1,
      };
    } else if (grown > 0) {
      anim = {
        active: true,
        type: 'grow',
        start: now,
        duration: settings.gfxMode === 'pixel' ? 270 : 260,
        progress: 0,
        path: null,
        colour: 0,
        stepBeeped: -1,
      };
    } else {
      finishTurnAnimation();
    }
  } else if (anim.type === 'vanish') {
    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        if (shown.board[x][y] > 0 && game.board[x][y] === 0) shown.board[x][y] = 0;
      }
    }
    let grown = 0;
    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        if (shown.board[x][y] === 0 && game.board[x][y] > 0) grown++;
      }
    }
    if (grown > 0) {
      anim = {
        active: true,
        type: 'grow',
        start: now,
        duration: settings.gfxMode === 'pixel' ? 270 : 260,
        progress: 0,
        path: null,
        colour: 0,
        stepBeeped: -1,
      };
    } else {
      finishTurnAnimation();
    }
  } else if (anim.type === 'grow') {
    finishTurnAnimation();
  }
}

/* ---- Modals & Top Ten ---- */

function modalOpen() {
  return !els.modalTop.hidden || !els.modalName.hidden || !els.modalHelp.hidden || !els.modalParty.hidden;
}

function closeAllModals() {
  els.modalTop.hidden = true;
  els.modalName.hidden = true;
  els.modalHelp.hidden = true;
  els.modalParty.hidden = true;
}

function showCrownToast(text) {
  if (!els.crownToast) return;
  els.crownToast.textContent = text;
  els.crownToast.hidden = false;
  clearTimeout(crownToastTimer);
  crownToastTimer = setTimeout(() => {
    els.crownToast.hidden = true;
  }, 4800);
}

function openPartyModal(playMusic = true) {
  closeAllModals();
  els.partyModeToggle.checked = !!settings.partyMode;
  els.playerLabelInput.value = settings.playerLabel || 'Ирина';
  els.modalParty.hidden = false;
  renderer.spawnConfetti(90);
  if (playMusic && settings.sound) {
    sound.birthday();
  }
}

function closePartyModal() {
  const newLabel = els.playerLabelInput.value.trim().slice(0, 13) || 'Ирина';
  settings.playerLabel = newLabel;
  settings.partyMode = !!els.partyModeToggle.checked;
  settings.cardSeen = true;
  if (!lastPlayerName) lastPlayerName = newLabel;
  persist();
  closeAllModals();
}

function renderTopModal(summaryText = '') {
  els.topTableBody.innerHTML = '';
  topTable.forEach((row, i) => {
    const tr = document.createElement('tr');
    if (i === 0) tr.classList.add('is-king');
    if (i === pendingRank) tr.classList.add('is-new');
    tr.innerHTML = `
      <td class="rank">${i + 1}.</td>
      <td>${escapeHtml(row.name)}</td>
      <td class="score">${row.score}</td>
    `;
    els.topTableBody.appendChild(tr);
  });
  els.topSummary.textContent = summaryText || `Король: ${bestScore()} очк. | Текущая партия: ${game.score}`;
}

function openTopModal(summaryText = '') {
  closeAllModals();
  renderTopModal(summaryText);
  els.modalTop.hidden = false;
}

function handleGameEnded(reason) {
  pendingReason = reason;
  pendingScore = game.score;
  pendingRank = -1;
  if (!demoMode && qualifiesForTop(topTable, game.score)) {
    closeAllModals();
    els.namePromptScore.textContent = `Вы набрали ${game.score} очк. и вошли в Топ-10!`;
    els.nameInput.value = lastPlayerName || '';
    els.modalName.hidden = false;
    setTimeout(() => els.nameInput.focus(), 40);
  } else if (reason === 'gameover') {
    openTopModal(`Игра окончена! Итог: ${game.score} очк.`);
  } else {
    startNewGame();
  }
}

function submitTopName() {
  const name = els.nameInput.value.trim().slice(0, 13) || 'Игрок';
  lastPlayerName = name;
  const res = insertTopScore(topTable, name, pendingScore);
  topTable = res.top;
  pendingRank = res.rank;
  persist();
  syncUiButtons();
  openTopModal(
    pendingRank === 0
      ? `Новый Король — ${name} (${pendingScore} очк.)!`
      : `Результат ${pendingScore} записан на ${pendingRank + 1}-е место.`
  );
}

/* ---- Demo Bot (for fun / preview) ---- */
function demoRand(n) {
  demoSeed = (Math.imul(demoSeed, 0x08088405) + 1) >>> 0;
  return (demoSeed >>> 16) % n;
}

function stepDemo(now) {
  if (!demoMode || anim.active || modalOpen()) return;
  if (now - lastDemoStep < 420) return;
  lastDemoStep = now;

  const balls = [];
  const empties = [];
  for (let y = 1; y <= 9; y++) {
    for (let x = 1; x <= 9; x++) {
      if (game.board[x][y] > 0) balls.push([x, y]);
      else empties.push([x, y]);
    }
  }
  if (!balls.length || !empties.length) {
    demoMode = false;
    return;
  }
  for (let attempt = 0; attempt < 40; attempt++) {
    const [fx, fy] = balls[demoRand(balls.length)];
    const [tx, ty] = empties[demoRand(empties.length)];
    if (lnReachable(game, fx, fy, tx, ty)) {
      sel = { x: fx, y: fy };
      executeMove(tx, ty);
      return;
    }
  }
  demoMode = false;
}

/* ---- Actions ---- */
function togglePath() {
  settings.pathHint = !settings.pathHint;
  persist();
  syncUiButtons();
}

function toggleSound() {
  settings.sound = !settings.sound;
  persist();
  syncUiButtons();
  if (settings.sound) sound.select();
}

function toggleHint() {
  settings.nextHint = !settings.nextHint;
  persist();
  syncUiButtons();
}

function toggleGfx() {
  settings.gfxMode = settings.gfxMode === 'hd' ? 'pixel' : 'hd';
  persist();
  syncUiButtons();
  if (settings.sound) sound.select();
}

function triggerRestart() {
  if (anim.active) return;
  if (game.score > 0 && !demoMode) {
    handleGameEnded('restart');
  } else {
    pendingReason = 'gameover';
    startNewGame();
  }
}

function openHelp() {
  closeAllModals();
  els.modalHelp.hidden = false;
}

/* ---- Input Listeners ---- */
stageCanvas.addEventListener('pointermove', (e) => {
  const rect = stageCanvas.getBoundingClientRect();
  hoverCell = renderer.cellFromPoint(e.clientX - rect.left, e.clientY - rect.top);
});

stageCanvas.addEventListener('pointerleave', () => {
  hoverCell = null;
});

stageCanvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  showCursor = false;
  const rect = stageCanvas.getBoundingClientRect();
  const cell = renderer.cellFromPoint(e.clientX - rect.left, e.clientY - rect.top);
  if (cell) {
    cursor = { ...cell };
    tryMoveOrSelect(cell.x, cell.y);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'F11') return;

  if (!els.modalName.hidden) {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitTopName();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeAllModals();
      startNewGame();
    }
    return;
  }

  if (modalOpen()) {
    if (!els.modalParty.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePartyModal();
      }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const shouldRestart = !els.modalTop.hidden && (lnGameOver(game) || pendingReason === 'restart');
      closeAllModals();
      if (shouldRestart) {
        pendingReason = 'gameover';
        startNewGame();
      }
    }
    return;
  }

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'Escape'].includes(e.key)) {
    e.preventDefault();
  }

  if (e.key === 'F1') togglePath();
  else if (e.key === 'F2') toggleSound();
  else if (e.key === 'F3') toggleHint();
  else if (e.key === 'F4') toggleGfx();
  else if (e.key === 'F5') { pendingRank = -1; openTopModal(); }
  else if (e.key === 'F6') triggerRestart();
  else if (e.key === 'F7') openPartyModal(true);
  else if (e.key === 'Escape') openHelp();
  else if (e.key === 'ArrowLeft') { showCursor = true; cursor.x = cursor.x > 1 ? cursor.x - 1 : 9; }
  else if (e.key === 'ArrowRight') { showCursor = true; cursor.x = cursor.x < 9 ? cursor.x + 1 : 1; }
  else if (e.key === 'ArrowUp') { showCursor = true; cursor.y = cursor.y > 1 ? cursor.y - 1 : 9; }
  else if (e.key === 'ArrowDown') { showCursor = true; cursor.y = cursor.y < 9 ? cursor.y + 1 : 1; }
  else if (e.key === ' ' || e.key === 'Enter') {
    showCursor = true;
    tryMoveOrSelect(cursor.x, cursor.y);
  }
});

// Toolbar buttons (blur after click so Space/Enter keeps controlling the board)
const bindToolbarBtn = (btn, fn) => btn.addEventListener('click', (e) => {
  e.currentTarget.blur();
  fn();
});
bindToolbarBtn(els.btnPath, togglePath);
bindToolbarBtn(els.btnSound, toggleSound);
bindToolbarBtn(els.btnHint, toggleHint);
bindToolbarBtn(els.btnGfx, toggleGfx);
bindToolbarBtn(els.btnTop, () => { pendingRank = -1; openTopModal(); });
bindToolbarBtn(els.btnNew, triggerRestart);
bindToolbarBtn(els.btnParty, () => openPartyModal(true));
bindToolbarBtn(els.btnHelp, openHelp);

// Modal controls
function closeTopModal() {
  const shouldRestart = lnGameOver(game) || pendingReason === 'restart';
  closeAllModals();
  if (shouldRestart) {
    pendingReason = 'gameover';
    startNewGame();
  }
}
$('closeTopBtn').addEventListener('click', closeTopModal);
$('okTopBtn').addEventListener('click', closeTopModal);
$('resetTopBtn').addEventListener('click', () => {
  topTable = defaultTopTable();
  pendingRank = -1;
  persist();
  syncUiButtons();
  renderTopModal('Рекорды сброшены (Король: 100 очк.).');
});

$('saveNameBtn').addEventListener('click', submitTopName);
$('skipNameBtn').addEventListener('click', () => {
  closeAllModals();
  startNewGame();
});

$('closeHelpBtn').addEventListener('click', closeAllModals);
$('okHelpBtn').addEventListener('click', closeAllModals);
$('closePartyBtn').addEventListener('click', closePartyModal);
$('okPartyBtn').addEventListener('click', closePartyModal);
$('partyFireworksBtn').addEventListener('click', () => {
  renderer.spawnConfetti(110);
  if (settings.sound) sound.birthday();
});
els.partyModeToggle.addEventListener('change', () => {
  settings.partyMode = !!els.partyModeToggle.checked;
  persist();
});
els.playerLabelInput.addEventListener('input', () => {
  const val = els.playerLabelInput.value.trim().slice(0, 13);
  settings.playerLabel = val || 'Ирина';
  persist();
});
$('demoBtn').addEventListener('click', () => {
  closeAllModals();
  startNewGame(1);
  demoSeed = 7;
  demoMode = true;
});

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* ---- Main loop ---- */
function frame(now) {
  try {
    stepDemo(now);
    updateAnimation(now);
    renderer.render(
      {
        gfxMode: settings.gfxMode,
        shownBoard: shown.board,
        realBoard: game.board,
        anim,
        sel,
        hoverCell,
        cursor,
        showCursor,
        pathSet: computePathSet(),
        reachableSet: computeReachableSet(),
        pathHint: settings.pathHint,
        bestScore: bestScore(),
        score: game.score,
        crowned,
        crownAnim,
        nextColours: game.next,
        nextCount: game.nextCount,
        nextHint: settings.nextHint,
        partyMode: !!settings.partyMode,
        playerLabel: settings.playerLabel || 'Ирина',
      },
      now
    );
  } catch (err) {
    console.error('Game frame error:', err);
    if (anim.active) {
      anim.active = false;
      anim.type = null;
      shown = cloneGame(game);
    }
  }
  requestAnimationFrame(frame);
}

startNewGame();
if (!settings.cardSeen) {
  openPartyModal(false);
}
requestAnimationFrame(frame);
