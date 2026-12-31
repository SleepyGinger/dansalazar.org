import { load, save, backup, restore, subscribe } from './storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const STATUSES = [
  { value: 'yes', label: 'Yes', icon: 'icon-yes' },
  { value: 'maybe', label: 'Maybe', icon: 'icon-maybe' },
  { value: 'pause', label: 'Not now', icon: 'icon-pause' },
  { value: 'no', label: 'No', icon: 'icon-no' },
  { value: 'unknown', label: 'Unknown', icon: 'icon-unknown' }
];

const STATUS_MAP = Object.fromEntries(STATUSES.map((s) => [s.value, s]));

const TRIED_OPTIONS = [
  { value: true, key: 'true', label: 'Tried', shortLabel: 'Tried' },
  { value: false, key: 'false', label: 'Not tried yet', shortLabel: 'Not yet' },
  { value: null, key: 'null', label: 'Unknown', shortLabel: 'Unsure' }
];

// Application state (UI state stays strictly outside persisted data)
let data = null;
let lastCommittedData = null;
let subscribed = false;
let activeFilter = 'all'; // 'all' | 'everyone' | 'worth' | 'shortlist'
let searchQuery = '';
let sortMode = 'agreed'; // 'agreed' | 'alpha' | 'shortlist' | 'check'

let saveQueue = Promise.resolve();
let latestMutationId = 0;
let remoteEpoch = 0;
let saveStatusTimer = null;
let undoTimer = null;
let pendingUndo = null;
let lastFailedSaveData = null;

// Dialog contexts & resilient focus restoration
let lastFocusTarget = null; // { el, type, foodId, personIndex }
let cellContext = null; // { foodId, personIndex, status, tried }
let foodContext = null; // { mode: 'add' | 'edit', foodId: string | null, cells: [...] }
let pendingImportData = null;

// DOM references
const els = {
  addFoodBtn: document.getElementById('add-food-btn'),
  exportBtn: document.getElementById('export-btn'),
  importBtn: document.getElementById('import-btn'),
  importFileInput: document.getElementById('import-file-input'),
  saveStatus: document.getElementById('save-status'),
  alertRegion: document.getElementById('alert-region'),
  searchInput: document.getElementById('search-input'),
  searchClearBtn: document.getElementById('search-clear-btn'),
  sortSelect: document.getElementById('sort-select'),
  filterBtns: Array.from(document.querySelectorAll('.seg-btn[data-filter]')),
  countEls: {
    all: document.querySelector('[data-count="all"]'),
    everyone: document.querySelector('[data-count="everyone"]'),
    worth: document.querySelector('[data-count="worth"]'),
    shortlist: document.querySelector('[data-count="shortlist"]')
  },
  clearShortlistBtn: document.getElementById('clear-shortlist-btn'),
  loadingView: document.getElementById('loading-view'),
  loadErrorView: document.getElementById('load-error-view'),
  loadErrorMsg: document.getElementById('load-error-msg'),
  retryLoadBtn: document.getElementById('retry-load-btn'),
  mealsTable: document.getElementById('meals-table'),
  tableHeadRow: document.getElementById('table-head-row'),
  mealsTbody: document.getElementById('meals-tbody'),
  emptyView: document.getElementById('empty-view'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDetail: document.getElementById('empty-detail'),
  emptyActions: document.getElementById('empty-actions'),

  // Cell dialog
  cellDialog: document.getElementById('cell-dialog'),
  cellForm: document.getElementById('cell-form'),
  cellDialogTitle: document.getElementById('cell-dialog-title'),
  cellDialogSubtitle: document.getElementById('cell-dialog-subtitle'),
  cellStatusOptions: document.getElementById('cell-status-options'),
  cellTriedOptions: document.getElementById('cell-tried-options'),
  cellNoteInput: document.getElementById('cell-note-input'),
  cellNoteClear: document.getElementById('cell-note-clear'),
  cellSaveBtn: document.getElementById('cell-save-btn'),

  // Food dialog
  foodDialog: document.getElementById('food-dialog'),
  foodForm: document.getElementById('food-form'),
  foodDialogTitle: document.getElementById('food-dialog-title'),
  foodNameInput: document.getElementById('food-name-input'),
  foodNameError: document.getElementById('food-name-error'),
  foodStarredInput: document.getElementById('food-starred-input'),
  foodPeopleList: document.getElementById('food-people-list'),
  foodDeleteZone: document.getElementById('food-delete-zone'),
  foodDeleteInitial: document.getElementById('food-delete-initial'),
  foodDeleteConfirm: document.getElementById('food-delete-confirm'),
  foodDeleteBtn: document.getElementById('food-delete-btn'),
  foodDeleteCancel: document.getElementById('food-delete-cancel'),
  foodDeleteYes: document.getElementById('food-delete-yes'),
  foodSaveBtn: document.getElementById('food-save-btn'),

  // Import dialog
  importDialog: document.getElementById('import-dialog'),
  importForm: document.getElementById('import-form'),
  importSummary: document.getElementById('import-summary'),
  importConfirmBtn: document.getElementById('import-confirm-btn')
};

/* ---------- Safe DOM & SVG helpers ---------- */

function createSvgIcon(symbolId, className = 'icon', size = 16) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.appendChild(use);
  return svg;
}

function clearElement(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

/* ---------- Data contract & normalization ---------- */

function normalizeStatus(status) {
  return Object.prototype.hasOwnProperty.call(STATUS_MAP, status) ? status : 'unknown';
}

function normalizeTried(tried) {
  if (tried === true) return true;
  if (tried === false) return false;
  return null;
}

function normalizeCell(cell) {
  const status = normalizeStatus(cell && cell.status);
  const tried = normalizeTried(cell && cell.tried);
  const note = typeof (cell && cell.note) === 'string' ? cell.note.trim() : '';
  return { status, tried, note };
}

function makeDefaultCell() {
  return { status: 'unknown', tried: null, note: '' };
}

function sanitizeData(raw) {
  const rawPeople = Array.isArray(raw && raw.people) ? raw.people : [];
  const people = [0, 1, 2, 3].map((i) => {
    const p = rawPeople[i];
    return typeof p === 'string' && p.trim() ? p.trim() : `P${i + 1}`;
  });

  const rawFoods = Array.isArray(raw && raw.foods) ? raw.foods : [];
  const foods = rawFoods.map((item) => {
    const id = typeof (item && item.id) === 'string' && item.id ? item.id : crypto.randomUUID();
    const name = typeof (item && item.name) === 'string' ? item.name.trim() : '';
    const starred = Boolean(item && item.starred);
    const rawCells = Array.isArray(item && item.cells) ? item.cells : [];
    const cells = [0, 1, 2, 3].map((i) => normalizeCell(rawCells[i]));
    return { id, name, starred, cells };
  }).filter((item) => item.name.length > 0);

  // Strictly return only the contracted keys
  return { people, foods };
}

function cloneData(source) {
  return sanitizeData(source);
}

function normalizeNameKey(name) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function findDuplicateFood(name, excludeId = null) {
  const key = normalizeNameKey(name);
  if (!key || !data) return null;
  return data.foods.find((f) => f.id !== excludeId && normalizeNameKey(f.name) === key) || null;
}

/* ---------- Filtering & Sorting ---------- */

function isEveryone(food) {
  return food.cells.length === 4 && food.cells.every((c) => c.status === 'yes');
}

function isWorthChecking(food) {
  let yesCount = 0;
  let maybeOrUnknownCount = 0;
  for (const cell of food.cells) {
    if (cell.status === 'yes') yesCount += 1;
    else if (cell.status === 'maybe' || cell.status === 'unknown') maybeOrUnknownCount += 1;
  }
  return yesCount === 3 && maybeOrUnknownCount === 1;
}

function computeAgreementTuple(food) {
  let yes = 0;
  let maybe = 0;
  let unknown = 0;
  let pause = 0;
  let no = 0;
  for (const cell of food.cells) {
    if (cell.status === 'yes') yes += 1;
    else if (cell.status === 'maybe') maybe += 1;
    else if (cell.status === 'unknown') unknown += 1;
    else if (cell.status === 'pause') pause += 1;
    else if (cell.status === 'no') no += 1;
  }
  // Tier: Everyone (4) > Worth checking (3) > 3 yes other (2) > rest (1)
  let tier = 1;
  if (yes === 4) tier = 4;
  else if (yes === 3 && maybe + unknown === 1) tier = 3;
  else if (yes === 3) tier = 2;

  const score = yes * 12 + maybe * 4 + unknown * 2 + pause * 1 - no * 8;
  return { tier, score, yes, no, maybe, unknown };
}

function compareFoods(a, b) {
  if (sortMode === 'alpha') {
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  }

  if (sortMode === 'shortlist') {
    if (a.starred !== b.starred) return a.starred ? -1 : 1;
  }

  if (sortMode === 'check') {
    const aCheck = a.cells.filter((c) => c.status === 'unknown' || c.tried === false).length;
    const bCheck = b.cells.filter((c) => c.status === 'unknown' || c.tried === false).length;
    if (aCheck !== bCheck) return bCheck - aCheck;
    const aWorth = isWorthChecking(a) ? 1 : 0;
    const bWorth = isWorthChecking(b) ? 1 : 0;
    if (aWorth !== bWorth) return bWorth - aWorth;
  }

  const ta = computeAgreementTuple(a);
  const tb = computeAgreementTuple(b);
  if (ta.tier !== tb.tier) return tb.tier - ta.tier;
  if (ta.score !== tb.score) return tb.score - ta.score;
  if (ta.yes !== tb.yes) return tb.yes - ta.yes;
  if (ta.no !== tb.no) return ta.no - tb.no;
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

function matchesSearch(food, query) {
  if (!query) return true;
  if (food.name.toLowerCase().includes(query)) return true;
  return food.cells.some((c) => c.note && c.note.toLowerCase().includes(query));
}

function getVisibleFoods() {
  if (!data) return [];
  const q = searchQuery.trim().toLowerCase();
  return data.foods
    .filter((food) => {
      if (activeFilter === 'everyone' && !isEveryone(food)) return false;
      if (activeFilter === 'worth' && !isWorthChecking(food)) return false;
      if (activeFilter === 'shortlist' && !food.starred) return false;
      return matchesSearch(food, q);
    })
    .slice()
    .sort(compareFoods);
}

/* ---------- Save status & Alert banner ---------- */

function setSaveStatus(text, isError = false, autoClearMs = 0) {
  clearTimeout(saveStatusTimer);
  els.saveStatus.textContent = text === 'Saved' || text === 'Saving…' ? '' : text;
  els.saveStatus.classList.toggle('is-error', isError);
  if (autoClearMs > 0 && text) {
    saveStatusTimer = setTimeout(() => {
      els.saveStatus.textContent = '';
      els.saveStatus.classList.remove('is-error');
    }, autoClearMs);
  }
}

function hideAlert() {
  clearTimeout(undoTimer);
  pendingUndo = null;
  clearElement(els.alertRegion);
  els.alertRegion.hidden = true;
}

function showAlert({ message, type = 'info', actions = [], timeoutMs = 0 }) {
  clearTimeout(undoTimer);
  clearElement(els.alertRegion);

  const banner = document.createElement('div');
  banner.className = `alert-banner ${type === 'error' ? 'is-error' : 'is-info'}`;
  banner.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const msg = document.createElement('span');
  msg.className = 'alert-message';
  msg.textContent = message;
  banner.appendChild(msg);

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'alert-actions';

  for (const act of actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = act.primary ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
    btn.textContent = act.label;
    btn.addEventListener('click', act.onClick);
    actionsWrap.appendChild(btn);
  }

  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'icon-btn';
  dismissBtn.setAttribute('aria-label', 'Dismiss notice');
  dismissBtn.appendChild(createSvgIcon('icon-close', 'icon', 15));
  dismissBtn.addEventListener('click', hideAlert);
  actionsWrap.appendChild(dismissBtn);

  banner.appendChild(actionsWrap);
  els.alertRegion.appendChild(banner);
  els.alertRegion.hidden = false;

  if (timeoutMs > 0) {
    undoTimer = setTimeout(() => {
      hideAlert();
    }, timeoutMs);
  }
}

/* ---------- Persistence with serialized queue ---------- */

function commitChange(nextRaw, { successStatus = 'Saved', onUndoInfo = null } = {}) {
  const nextClean = sanitizeData(nextRaw);
  const myId = ++latestMutationId;
  const epoch = remoteEpoch;
  // Undo and retry refer to the list as it stood before this edit.
  hideAlert();

  // Apply optimistically so UI stays snappy; revert cleanly if save fails
  data = nextClean;
  lastFailedSaveData = null;
  render();
  setSaveStatus('Saving…', false);

  const runSave = async () => {
    try {
      if (remoteEpoch !== epoch) return false;
      await save(sanitizeData(nextClean));
      if (remoteEpoch !== epoch) return false;
      lastCommittedData = cloneData(nextClean);
      if (myId === latestMutationId) {
        setSaveStatus(successStatus, false, 2400);
        if (onUndoInfo) {
          pendingUndo = onUndoInfo;
          showAlert({
            message: onUndoInfo.message,
            type: 'info',
            timeoutMs: 8000,
            actions: [
              {
                label: 'Undo',
                primary: true,
                onClick: () => {
                  if (!pendingUndo) return;
                  const restoreSnapshot = pendingUndo.previousData;
                  hideAlert();
                  commitChange(restoreSnapshot, { successStatus: 'Undone' });
                }
              }
            ]
          });
        }
      }
      return true;
    } catch (err) {
      if (err.conflict) {
        showAlert({message:err.message, type:'error'});
        return false;
      }
      if (myId === latestMutationId) {
        if (lastCommittedData) {
          data = cloneData(lastCommittedData);
          render();
        }
        lastFailedSaveData = nextClean;
        const errMsg = err instanceof Error && err.message ? err.message : 'Unable to save changes.';
        setSaveStatus('Save failed', true);
        showAlert({
          message: `Could not save: ${errMsg}`,
          type: 'error',
          actions: [
            {
              label: 'Retry',
              primary: true,
              onClick: () => {
                if (!lastFailedSaveData) return;
                const retryTarget = lastFailedSaveData;
                hideAlert();
                commitChange(retryTarget, { successStatus });
              }
            }
          ]
        });
      }
      return false;
    }
  };

  saveQueue = saveQueue.then(runSave, runSave);
  return saveQueue;
}

/* ---------- Rendering ---------- */

function describeTried(tried) {
  if (tried === true) return 'tried';
  if (tried === false) return 'not tried yet';
  return 'tried status unknown';
}

function buildCellButton(food, personIndex) {
  const cell = food.cells[personIndex];
  const personName = data.people[personIndex];
  const statusInfo = STATUS_MAP[cell.status] || STATUS_MAP.unknown;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `cell-btn status-${statusInfo.value}`;
  btn.dataset.foodId = food.id;
  btn.dataset.personIndex = String(personIndex);

  const labelParts = [
    `${personName}, ${food.name}: ${statusInfo.label}`,
    describeTried(cell.tried)
  ];
  if (cell.note) {
    labelParts.push(`note: ${cell.note}`);
  }
  const fullLabel = labelParts.join(', ');
  btn.setAttribute('aria-label', fullLabel);
  if (cell.note) {
    btn.title = `${personName}: ${statusInfo.label} (${describeTried(cell.tried)}) — ${cell.note}`;
  } else {
    btn.title = `${personName}: ${statusInfo.label} (${describeTried(cell.tried)})`;
  }

  // Corner tried indicator:
  // - Show hollow ring whenever tried === false (even on Yes)
  // - Show solid dot when tried === true on non-Yes statuses (Yes implies tried)
  if (cell.tried === false) {
    const mark = document.createElement('span');
    mark.className = 'cell-tried-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.appendChild(createSvgIcon('icon-untried', 'icon', 8));
    btn.appendChild(mark);
  } else if (cell.tried === true && statusInfo.value !== 'yes') {
    const mark = document.createElement('span');
    mark.className = 'cell-tried-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.appendChild(createSvgIcon('icon-tried', 'icon', 8));
    btn.appendChild(mark);
  }

  btn.appendChild(createSvgIcon(statusInfo.icon, 'icon cell-icon', 16));

  const labelSpan = document.createElement('span');
  labelSpan.className = 'cell-label';
  labelSpan.textContent = statusInfo.label;
  btn.appendChild(labelSpan);

  if (cell.note) {
    const noteMark = document.createElement('span');
    noteMark.className = 'cell-note-mark';
    noteMark.setAttribute('aria-hidden', 'true');
    noteMark.appendChild(createSvgIcon('icon-note', 'icon', 10));
    btn.appendChild(noteMark);
  }

  return btn;
}

function buildFoodRow(food) {
  const tr = document.createElement('tr');
  if (food.starred) {
    tr.classList.add('is-shortlisted');
  }

  // Food name + shortlist + inline notes in semantic <th scope="row">
  const th = document.createElement('th');
  th.scope = 'row';
  th.className = 'col-food';

  const inner = document.createElement('div');
  inner.className = 'food-cell-inner';

  const starBtn = document.createElement('button');
  starBtn.type = 'button';
  starBtn.className = 'star-btn';
  starBtn.dataset.action = 'toggle-star';
  starBtn.dataset.foodId = food.id;
  starBtn.setAttribute('aria-pressed', food.starred ? 'true' : 'false');
  starBtn.setAttribute(
    'aria-label',
    food.starred ? `Remove ${food.name} from shortlist` : `Shortlist ${food.name}`
  );
  starBtn.appendChild(
    createSvgIcon(food.starred ? 'icon-star-filled' : 'icon-star-outline', 'icon', 17)
  );
  inner.appendChild(starBtn);

  const nameBtn = document.createElement('button');
  nameBtn.type = 'button';
  nameBtn.className = 'food-name-btn';
  nameBtn.dataset.action = 'edit-food';
  nameBtn.dataset.foodId = food.id;
  nameBtn.setAttribute('aria-label', `Edit ${food.name}`);

  const titleSpan = document.createElement('span');
  titleSpan.className = 'food-title';
  titleSpan.textContent = food.name;
  nameBtn.appendChild(titleSpan);

  // Render unobtrusive inline per-person notes right under the food name
  const notes = [];
  for (let i = 0; i < 4; i += 1) {
    const noteText = food.cells[i] && food.cells[i].note;
    if (noteText) {
      notes.push({ person: data.people[i], text: noteText });
    }
  }
  if (notes.length > 0) {
    const notesWrap = document.createElement('span');
    notesWrap.className = 'food-notes';
    for (const item of notes) {
      const line = document.createElement('span');
      line.className = 'food-note-line';
      const who = document.createElement('span');
      who.className = 'food-note-who';
      who.textContent = `${item.person}: `;
      line.appendChild(who);
      line.appendChild(document.createTextNode(item.text));
      notesWrap.appendChild(line);
    }
    nameBtn.appendChild(notesWrap);
  }

  inner.appendChild(nameBtn);
  th.appendChild(inner);
  tr.appendChild(th);

  // 4 person cells
  for (let i = 0; i < 4; i += 1) {
    const td = document.createElement('td');
    td.className = 'col-person';
    td.appendChild(buildCellButton(food, i));
    tr.appendChild(td);
  }

  return tr;
}

function updateCountsAndFilters() {
  if (!data) return;
  let everyoneCount = 0;
  let worthCount = 0;
  let shortlistCount = 0;

  for (const food of data.foods) {
    if (isEveryone(food)) everyoneCount += 1;
    if (isWorthChecking(food)) worthCount += 1;
    if (food.starred) shortlistCount += 1;
  }

  els.countEls.all.textContent = String(data.foods.length);
  els.countEls.everyone.textContent = String(everyoneCount);
  els.countEls.worth.textContent = String(worthCount);
  els.countEls.shortlist.textContent = String(shortlistCount);

  for (const btn of els.filterBtns) {
    btn.setAttribute('aria-pressed', btn.dataset.filter === activeFilter ? 'true' : 'false');
  }

  const hint = document.getElementById('filter-hint');
  hint.textContent = activeFilter === 'worth' ? 'Three yeses and one Maybe or Unknown.' :
    activeFilter === 'shortlist' && shortlistCount ? 'Your picks for this week. Tap a star to remove it.' : '';
  hint.hidden = !hint.textContent;
  els.clearShortlistBtn.hidden = !(activeFilter === 'shortlist' && shortlistCount > 0);
}

function renderTableHeaders() {
  if (!data) return;
  const personHeaders = els.tableHeadRow.querySelectorAll('th.col-person');
  for (let i = 0; i < 4; i += 1) {
    const th = personHeaders[i];
    if (!th) continue;
    const name = data.people[i];
    th.textContent = name;
    th.title = name;
  }
}

function renderEmptyState() {
  clearElement(els.emptyActions);
  const totalFoods = data ? data.foods.length : 0;

  if (totalFoods === 0) {
    els.emptyTitle.textContent = 'No foods listed yet';
    els.emptyDetail.textContent = 'Add your first meal or ingredient to start tracking what everyone likes.';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-primary';
    addBtn.textContent = 'Add food';
    addBtn.addEventListener('click', () => openFoodDialog('add', null, addBtn));
    els.emptyActions.appendChild(addBtn);
  } else if (activeFilter === 'shortlist' && !searchQuery.trim()) {
    els.emptyTitle.textContent = 'Your shortlist is empty';
    els.emptyDetail.textContent = 'Tap the star next to any food to shortlist ideas for this week.';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'btn btn-secondary';
    allBtn.textContent = 'View all foods';
    allBtn.addEventListener('click', () => {
      activeFilter = 'all';
      render();
    });
    els.emptyActions.appendChild(allBtn);
  } else {
    els.emptyTitle.textContent = 'No matching foods';
    els.emptyDetail.textContent = searchQuery.trim()
      ? `Nothing matched "${searchQuery.trim()}" in this view.`
      : 'No foods fit this filter right now.';

    if (searchQuery.trim()) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'btn btn-secondary';
      clearBtn.textContent = 'Clear search';
      clearBtn.addEventListener('click', () => {
        searchQuery = '';
        els.searchInput.value = '';
        els.searchClearBtn.hidden = true;
        render();
        els.searchInput.focus();
      });
      els.emptyActions.appendChild(clearBtn);
    }

    if (activeFilter !== 'all') {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'btn btn-secondary';
      resetBtn.textContent = 'Show all';
      resetBtn.addEventListener('click', () => {
        activeFilter = 'all';
        render();
      });
      els.emptyActions.appendChild(resetBtn);
    }
  }

  els.emptyView.hidden = false;
}

function captureFocusDescriptor(el) {
  if (!el || !(el instanceof Element)) return null;
  if (el.classList.contains('cell-btn')) {
    return {
      el,
      type: 'cell',
      foodId: el.dataset.foodId,
      personIndex: el.dataset.personIndex
    };
  }
  if (el.classList.contains('star-btn')) {
    return {
      el,
      type: 'star',
      foodId: el.dataset.foodId
    };
  }
  if (el.classList.contains('food-name-btn')) {
    return {
      el,
      type: 'food',
      foodId: el.dataset.foodId
    };
  }
  return { el, type: 'element' };
}

function restoreFocusDescriptor(desc) {
  if (!desc) return;
  if (desc.el && document.contains(desc.el)) {
    desc.el.focus();
    return;
  }
  let replacement = null;
  if (desc.type === 'cell') {
    const buttons = els.mealsTbody.querySelectorAll('.cell-btn');
    for (const btn of buttons) {
      if (btn.dataset.foodId === desc.foodId && btn.dataset.personIndex === desc.personIndex) {
        replacement = btn;
        break;
      }
    }
  } else if (desc.type === 'star') {
    const buttons = els.mealsTbody.querySelectorAll('.star-btn');
    for (const btn of buttons) {
      if (btn.dataset.foodId === desc.foodId) {
        replacement = btn;
        break;
      }
    }
  } else if (desc.type === 'food') {
    const buttons = els.mealsTbody.querySelectorAll('.food-name-btn');
    for (const btn of buttons) {
      if (btn.dataset.foodId === desc.foodId) {
        replacement = btn;
        break;
      }
    }
  }
  if (replacement) {
    replacement.focus();
  } else if (desc.type !== 'element') {
    els.addFoodBtn.focus();
  }
}

function render() {
  if (!data) return;

  // Preserve keyboard focus if an interactive table button is currently focused
  const activeInTable =
    document.activeElement && els.mealsTbody.contains(document.activeElement)
      ? captureFocusDescriptor(document.activeElement)
      : null;

  els.loadingView.hidden = true;
  els.loadErrorView.hidden = true;
  els.addFoodBtn.disabled = false;
  els.exportBtn.disabled = false;
  els.importBtn.disabled = false;

  renderTableHeaders();
  updateCountsAndFilters();

  const visible = getVisibleFoods();
  clearElement(els.mealsTbody);

  if (visible.length === 0) {
    els.mealsTable.hidden = true;
    renderEmptyState();
    return;
  }

  els.emptyView.hidden = true;
  els.mealsTable.hidden = false;

  const frag = document.createDocumentFragment();
  for (const food of visible) {
    frag.appendChild(buildFoodRow(food));
  }
  els.mealsTbody.appendChild(frag);

  if (activeInTable) {
    restoreFocusDescriptor(activeInTable);
  }
}

/* ---------- Dialog helpers ---------- */

function openModal(dialog, triggerEl) {
  lastFocusTarget = captureFocusDescriptor(triggerEl || document.activeElement);
  dialog.querySelector('.dialog-body').scrollTop = 0;
  if (!dialog.open) {
    dialog.showModal();
  }
}

function closeModal(dialog) {
  if (dialog.open) {
    dialog.close();
  }
}

function wireDialogBehavior(dialog, onClosed) {
  dialog.addEventListener('close', () => {
    const target = lastFocusTarget;
    lastFocusTarget = null;
    if (onClosed) onClosed();
    restoreFocusDescriptor(target);
  });

  dialog.addEventListener('click', (event) => {
    // Clicking backdrop closes dialog cleanly
    if (event.target === dialog) {
      closeModal(dialog);
    }
  });

  dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(dialog));
  });
}

/* ---------- Cell Picker Dialog ---------- */

function buildCellPickerButtonsOnce() {
  if (els.cellStatusOptions.childElementCount === 0) {
    for (const st of STATUSES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.dataset.statusValue = st.value;
      btn.className = `choice-btn status-${st.value}`;
      btn.appendChild(createSvgIcon(st.icon, 'icon', 18));
      const span = document.createElement('span');
      span.textContent = st.label;
      btn.appendChild(span);

      btn.addEventListener('click', () => {
        if (!cellContext) return;
        cellContext.status = st.value;
        // Contract rule: A Yes defaults to tried
        if (st.value === 'yes') {
          cellContext.tried = true;
        }
        syncCellPickerState();
      });
      els.cellStatusOptions.appendChild(btn);
    }
  }

  if (els.cellTriedOptions.childElementCount === 0) {
    for (const opt of TRIED_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.dataset.triedKey = opt.key;
      btn.className = 'tried-btn';
      if (opt.value === true) {
        btn.appendChild(createSvgIcon('icon-tried', 'icon', 9));
      } else if (opt.value === false) {
        btn.appendChild(createSvgIcon('icon-untried', 'icon', 9));
      }
      const span = document.createElement('span');
      span.textContent = opt.label;
      btn.appendChild(span);

      btn.addEventListener('click', () => {
        if (!cellContext) return;
        cellContext.tried = opt.value;
        syncCellPickerState();
      });
      els.cellTriedOptions.appendChild(btn);
    }
  }
}

function syncCellPickerState() {
  if (!cellContext) return;

  const statusBtns = els.cellStatusOptions.querySelectorAll('[role="radio"]');
  for (const btn of statusBtns) {
    const selected = btn.dataset.statusValue === cellContext.status;
    btn.setAttribute('aria-checked', selected ? 'true' : 'false');
    btn.tabIndex = selected ? 0 : -1;
  }

  const triedKey = cellContext.tried === true ? 'true' : cellContext.tried === false ? 'false' : 'null';
  const triedBtns = els.cellTriedOptions.querySelectorAll('[role="radio"]');
  for (const btn of triedBtns) {
    const selected = btn.dataset.triedKey === triedKey;
    btn.setAttribute('aria-checked', selected ? 'true' : 'false');
    btn.tabIndex = selected ? 0 : -1;
  }
}

function openCellDialog(foodId, personIndex, triggerEl) {
  if (!data) return;
  const food = data.foods.find((f) => f.id === foodId);
  if (!food) return;
  const cell = food.cells[personIndex];

  cellContext = {
    foodId,
    personIndex,
    status: cell.status,
    tried: cell.tried
  };

  els.cellDialogTitle.textContent = food.name;
  els.cellDialogSubtitle.textContent = data.people[personIndex];
  els.cellNoteInput.value = cell.note;
  els.cellNoteClear.hidden = !cell.note;

  buildCellPickerButtonsOnce();
  syncCellPickerState();
  openModal(els.cellDialog, triggerEl);

  const selectedRadio = els.cellStatusOptions.querySelector('[aria-checked="true"]');
  if (selectedRadio) {
    selectedRadio.focus();
  }
}

function handleCellSubmit(event) {
  event.preventDefault();
  if (!data || !cellContext) return;

  const next = cloneData(data);
  const food = next.foods.find((f) => f.id === cellContext.foodId);
  if (!food) {
    closeModal(els.cellDialog);
    return;
  }

  food.cells[cellContext.personIndex] = {
    status: normalizeStatus(cellContext.status),
    tried: normalizeTried(cellContext.tried),
    note: els.cellNoteInput.value.trim()
  };

  closeModal(els.cellDialog);
  commitChange(next, { successStatus: 'Saved' });
}

/* ---------- Add / Edit Food Dialog ---------- */

function syncPersonCardButtons(card, draft) {
  const triedKey = draft.tried === true ? 'true' : draft.tried === false ? 'false' : 'null';
  card.querySelectorAll('.mini-tried-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.triedKey === triedKey ? 'true' : 'false');
  });
  card.querySelectorAll('.mini-status-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.statusValue === draft.status ? 'true' : 'false');
  });
}

function renderFoodPeopleEditors() {
  if (!data || !foodContext) return;
  clearElement(els.foodPeopleList);

  for (let i = 0; i < 4; i += 1) {
    const personName = data.people[i];
    const draft = foodContext.cells[i];

    const card = document.createElement('div');
    card.className = 'person-editor-card';

    const top = document.createElement('div');
    top.className = 'person-editor-top';

    const nameEl = document.createElement('span');
    nameEl.className = 'person-editor-name';
    nameEl.textContent = personName;
    top.appendChild(nameEl);

    const triedGroup = document.createElement('div');
    triedGroup.className = 'mini-tried-group';
    triedGroup.setAttribute('role', 'group');
    triedGroup.setAttribute('aria-label', `${personName} eaten before`);

    for (const opt of TRIED_OPTIONS) {
      const tBtn = document.createElement('button');
      tBtn.type = 'button';
      tBtn.className = 'mini-tried-btn';
      tBtn.dataset.triedKey = opt.key;
      tBtn.textContent = opt.shortLabel;
      tBtn.addEventListener('click', () => {
        draft.tried = opt.value;
        syncPersonCardButtons(card, draft);
      });
      triedGroup.appendChild(tBtn);
    }
    top.appendChild(triedGroup);
    card.appendChild(top);

    const statusGrid = document.createElement('div');
    statusGrid.className = 'mini-status-grid';
    statusGrid.setAttribute('role', 'group');
    statusGrid.setAttribute('aria-label', `${personName} preference`);

    for (const st of STATUSES) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = `mini-status-btn status-${st.value}`;
      sBtn.dataset.statusValue = st.value;
      sBtn.appendChild(createSvgIcon(st.icon, 'icon', 14));
      const lbl = document.createElement('span');
      lbl.textContent = st.label;
      sBtn.appendChild(lbl);
      sBtn.addEventListener('click', () => {
        draft.status = st.value;
        if (st.value === 'yes') {
          draft.tried = true;
        }
        syncPersonCardButtons(card, draft);
      });
      statusGrid.appendChild(sBtn);
    }
    card.appendChild(statusGrid);

    const noteInput = document.createElement('input');
    noteInput.type = 'text';
    noteInput.className = 'mini-note-input';
    noteInput.maxLength = 80;
    noteInput.placeholder = `${personName} note (optional)`;
    noteInput.setAttribute('aria-label', `Note for ${personName}`);
    noteInput.value = draft.note;
    noteInput.addEventListener('input', () => {
      draft.note = noteInput.value;
    });
    card.appendChild(noteInput);

    syncPersonCardButtons(card, draft);
    els.foodPeopleList.appendChild(card);
  }
}

function validateFoodName() {
  const trimmed = els.foodNameInput.value.trim();
  if (!trimmed) {
    els.foodNameError.textContent = 'Enter a food or dish name.';
    els.foodNameError.hidden = false;
    return false;
  }
  const dup = findDuplicateFood(trimmed, foodContext ? foodContext.foodId : null);
  if (dup) {
    els.foodNameError.textContent = `"${dup.name}" is already in the list.`;
    els.foodNameError.hidden = false;
    return false;
  }
  els.foodNameError.textContent = '';
  els.foodNameError.hidden = true;
  return true;
}

function openFoodDialog(mode, foodId = null, triggerEl = null) {
  if (!data) return;

  const existing = mode === 'edit' ? data.foods.find((f) => f.id === foodId) : null;
  if (mode === 'edit' && !existing) return;

  foodContext = {
    mode,
    foodId: existing ? existing.id : null,
    cells: existing
      ? existing.cells.map((c) => ({ status: c.status, tried: c.tried, note: c.note }))
      : [0, 1, 2, 3].map(() => makeDefaultCell())
  };

  els.foodDialogTitle.textContent = mode === 'edit' ? 'Edit food' : 'Add food';
  els.foodSaveBtn.textContent = mode === 'edit' ? 'Save changes' : 'Add food';
  els.foodNameInput.value = existing ? existing.name : '';
  els.foodStarredInput.checked = existing ? existing.starred : activeFilter === 'shortlist';
  els.foodNameError.textContent = '';
  els.foodNameError.hidden = true;

  // Delete zone only in edit mode
  els.foodDeleteZone.hidden = mode !== 'edit';
  els.foodDeleteInitial.hidden = false;
  els.foodDeleteConfirm.hidden = true;

  renderFoodPeopleEditors();
  openModal(els.foodDialog, triggerEl);
  els.foodNameInput.focus();
  if (mode === 'edit') {
    els.foodNameInput.select();
  }
}

function handleFoodSubmit(event) {
  event.preventDefault();
  if (!data || !foodContext) return;
  if (!validateFoodName()) {
    els.foodNameInput.focus();
    return;
  }

  const cleanName = els.foodNameInput.value.trim().replace(/\s+/g, ' ');
  const starred = els.foodStarredInput.checked;
  const cells = foodContext.cells.map((c) => normalizeCell(c));

  const next = cloneData(data);
  if (foodContext.mode === 'add') {
    next.foods.push({
      id: crypto.randomUUID(),
      name: cleanName,
      starred,
      cells
    });
    closeModal(els.foodDialog);
    searchQuery = '';
    els.searchInput.value = '';
    els.searchClearBtn.hidden = true;
    if (activeFilter !== 'shortlist' || !starred) activeFilter = 'all';
    commitChange(next, { successStatus: 'Added' });
    const added = next.foods.at(-1);
    requestAnimationFrame(() => {
      const trigger = [...els.mealsTbody.querySelectorAll('.food-name-btn')].find(b => b.dataset.foodId === added.id);
      trigger?.scrollIntoView({block:'nearest'});
      trigger?.closest('tr').classList.add('added');
    });
  } else {
    const idx = next.foods.findIndex((f) => f.id === foodContext.foodId);
    if (idx === -1) {
      closeModal(els.foodDialog);
      return;
    }
    next.foods[idx] = {
      id: next.foods[idx].id,
      name: cleanName,
      starred,
      cells
    };
    closeModal(els.foodDialog);
    commitChange(next, { successStatus: 'Saved' });
  }
}

function handleFoodDeleteConfirmed() {
  if (!data || !foodContext || foodContext.mode !== 'edit') return;
  const previousData = cloneData(data);
  const target = previousData.foods.find((f) => f.id === foodContext.foodId);
  if (!target) {
    closeModal(els.foodDialog);
    return;
  }

  const next = cloneData(data);
  next.foods = next.foods.filter((f) => f.id !== foodContext.foodId);

  closeModal(els.foodDialog);
  commitChange(next, {
    successStatus: 'Deleted',
    onUndoInfo: {
      message: `Removed "${target.name}".`,
      previousData
    }
  });
}

/* ---------- Shortlist actions ---------- */

function toggleShortlist(foodId) {
  if (!data) return;
  const next = cloneData(data);
  const food = next.foods.find((f) => f.id === foodId);
  if (!food) return;
  food.starred = !food.starred;
  commitChange(next, { successStatus: food.starred ? 'Shortlisted' : 'Removed from shortlist' });
}

function clearShortlist() {
  if (!data) return;
  const starredCount = data.foods.filter((f) => f.starred).length;
  if (starredCount === 0) return;

  const previousData = cloneData(data);
  const next = cloneData(data);
  for (const food of next.foods) {
    food.starred = false;
  }

  commitChange(next, {
    successStatus: 'Shortlist cleared',
    onUndoInfo: {
      message: `Cleared ${starredCount} shortlisted ${starredCount === 1 ? 'food' : 'foods'}.`,
      previousData
    }
  });
}

/* ---------- Backup & Restore ---------- */

function handleExport() {
  if (!data) return;
  try {
    backup(sanitizeData(data));
    setSaveStatus('Backup downloaded', false, 2600);
  } catch (err) {
    const msg = err instanceof Error && err.message ? err.message : 'Could not export backup.';
    showAlert({ message: `Export failed: ${msg}`, type: 'error' });
  }
}

async function handleImportFileSelected() {
  const file = els.importFileInput.files && els.importFileInput.files[0];
  els.importFileInput.value = '';
  if (!file) return;

  try {
    const restored = await restore(file);
    const cleaned = sanitizeData(restored);
    pendingImportData = cleaned;

    const currentCount = data ? data.foods.length : 0;
    const incomingCount = cleaned.foods.length;
    const namesText = cleaned.people.join(', ');
    els.importSummary.textContent =
      `Replace your current ${currentCount} ${currentCount === 1 ? 'food' : 'foods'} with ` +
      `${incomingCount} ${incomingCount === 1 ? 'food' : 'foods'} for ${namesText}?`;

    openModal(els.importDialog, els.importBtn);
    els.importDialog.querySelector('.dialog-footer [data-close-dialog]').focus();
  } catch (err) {
    const msg = err instanceof Error && err.message ? err.message : 'The selected file is not a valid backup.';
    showAlert({ message: `Import failed: ${msg}`, type: 'error' });
  }
}

function handleImportConfirm(event) {
  event.preventDefault();
  if (!pendingImportData) {
    closeModal(els.importDialog);
    return;
  }
  const incoming = pendingImportData;
  pendingImportData = null;
  closeModal(els.importDialog);
  commitChange(incoming, { successStatus: 'Backup imported' });
}

/* ---------- External tab subscription & Initial load ---------- */

function handleExternalUpdate(nextRaw) {
  if (!nextRaw) return;
  const cleaned = sanitizeData(nextRaw);
  remoteEpoch++;
  latestMutationId++;
  lastFailedSaveData = null;
  hideAlert();
  const changedRow = id => JSON.stringify(data.foods.find(f => f.id === id)) !==
    JSON.stringify(cleaned.foods.find(f => f.id === id));
  const staleDialog = (els.cellDialog.open && cellContext && changedRow(cellContext.foodId)) ||
    (els.foodDialog.open && foodContext?.foodId && changedRow(foodContext.foodId)) ||
    els.importDialog.open;
  if (staleDialog) {
    [els.cellDialog,els.foodDialog,els.importDialog].forEach(closeModal);
    showAlert({message:'This item changed elsewhere. Open it again to check the new answer.'});
  }
  data = cleaned;
  lastCommittedData = cloneData(cleaned);
  render();
  setSaveStatus('Updated', false, 2800);
}

async function initializeApp() {
  els.loadingView.hidden = false;
  els.loadErrorView.hidden = true;
  els.mealsTable.hidden = true;
  els.emptyView.hidden = true;
  els.addFoodBtn.disabled = true;
  els.exportBtn.disabled = true;
  els.importBtn.disabled = true;

  try {
    const loaded = await load();
    const cleaned = sanitizeData(loaded);
    document.getElementById('login').hidden = true;
    document.querySelector('.notebook').hidden = false;
    data = cleaned;
    lastCommittedData = cloneData(cleaned);
    render();

    if (!subscribed) {
      subscribed = true;
      subscribe(handleExternalUpdate);
    }
  } catch (err) {
    document.getElementById('login').hidden = true;
    document.querySelector('.notebook').hidden = false;
    els.loadingView.hidden = true;
    els.loadErrorView.hidden = false;
    els.loadErrorMsg.textContent =
      err instanceof Error && err.message
        ? err.message
        : 'Storage could not be read. Please try again.';
  }
}

/* ---------- Event Wiring ---------- */

function wireEvents() {
  els.addFoodBtn.addEventListener('click', () => openFoodDialog('add', null, els.addFoodBtn));
  els.retryLoadBtn.addEventListener('click', () => initializeApp());

  els.exportBtn.addEventListener('click', handleExport);
  els.importBtn.addEventListener('click', () => els.importFileInput.click());
  els.importFileInput.addEventListener('change', handleImportFileSelected);

  els.searchInput.addEventListener('input', () => {
    searchQuery = els.searchInput.value;
    els.searchClearBtn.hidden = searchQuery.length === 0;
    render();
  });

  els.searchClearBtn.addEventListener('click', () => {
    searchQuery = '';
    els.searchInput.value = '';
    els.searchClearBtn.hidden = true;
    render();
    els.searchInput.focus();
  });

  els.sortSelect.addEventListener('change', () => {
    sortMode = els.sortSelect.value;
    render();
  });

  for (const btn of els.filterBtns) {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      render();
    });
  }

  els.clearShortlistBtn.addEventListener('click', clearShortlist);

  // Delegated table interactions
  els.mealsTbody.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const starBtn = target.closest('.star-btn');
    if (starBtn) {
      toggleShortlist(starBtn.dataset.foodId);
      return;
    }

    const nameBtn = target.closest('.food-name-btn');
    if (nameBtn) {
      openFoodDialog('edit', nameBtn.dataset.foodId, nameBtn);
      return;
    }

    const cellBtn = target.closest('.cell-btn');
    if (cellBtn) {
      openCellDialog(cellBtn.dataset.foodId, Number(cellBtn.dataset.personIndex), cellBtn);
    }
  });

  // Cell dialog events
  wireDialogBehavior(els.cellDialog, () => {
    cellContext = null;
  });
  els.cellForm.addEventListener('submit', handleCellSubmit);
  els.cellNoteInput.addEventListener('input', () => {
    els.cellNoteClear.hidden = els.cellNoteInput.value.length === 0;
  });
  els.cellNoteClear.addEventListener('click', () => {
    els.cellNoteInput.value = '';
    els.cellNoteClear.hidden = true;
    els.cellNoteInput.focus();
  });

  // Keyboard navigation inside radiogroups (Left/Right/Up/Down arrows)
  els.cellStatusOptions.addEventListener('keydown', (event) => {
    if (!cellContext) return;
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const curIdx = STATUSES.findIndex((s) => s.value === cellContext.status);
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    const nextIdx = (curIdx + delta + STATUSES.length) % STATUSES.length;
    cellContext.status = STATUSES[nextIdx].value;
    if (cellContext.status === 'yes') {
      cellContext.tried = true;
    }
    syncCellPickerState();
    const radios = els.cellStatusOptions.querySelectorAll('[role="radio"]');
    if (radios[nextIdx]) radios[nextIdx].focus();
  });

  els.cellTriedOptions.addEventListener('keydown', (event) => {
    if (!cellContext) return;
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const curIdx = TRIED_OPTIONS.findIndex((o) => o.value === cellContext.tried);
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    const nextIdx = (curIdx + delta + TRIED_OPTIONS.length) % TRIED_OPTIONS.length;
    cellContext.tried = TRIED_OPTIONS[nextIdx].value;
    syncCellPickerState();
    const radios = els.cellTriedOptions.querySelectorAll('[role="radio"]');
    if (radios[nextIdx]) radios[nextIdx].focus();
  });

  // Food dialog events
  wireDialogBehavior(els.foodDialog, () => {
    foodContext = null;
  });
  els.foodForm.addEventListener('submit', handleFoodSubmit);
  els.foodNameInput.addEventListener('input', () => {
    if (!els.foodNameError.hidden) {
      validateFoodName();
    }
  });
  els.foodDeleteBtn.addEventListener('click', () => {
    els.foodDeleteInitial.hidden = true;
    els.foodDeleteConfirm.hidden = false;
    els.foodDeleteCancel.focus();
  });
  els.foodDeleteCancel.addEventListener('click', () => {
    els.foodDeleteConfirm.hidden = true;
    els.foodDeleteInitial.hidden = false;
    els.foodDeleteBtn.focus();
  });
  els.foodDeleteYes.addEventListener('click', handleFoodDeleteConfirmed);

  // Import dialog events
  wireDialogBehavior(els.importDialog, () => {
    pendingImportData = null;
  });
  els.importForm.addEventListener('submit', handleImportConfirm);
}

wireEvents();
initializeApp();
