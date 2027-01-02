import { load, save, backup, restore, subscribe } from './storage.js?v=6';
import { mealIdeas, normalizeFoodName } from './ideas.js?v=6';
import { createPlanner } from './week.js?v=6';
import { dishIcon } from './art.js?v=6';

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

  const groceries = (raw.groceries || []).map(({id, name, done}) => ({id, name, done}));
  const plan = (raw.plan || []).map(entry => ({...entry,shopping:[...entry.shopping]}));
  return { people, foods, groceries, plan };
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
  return { yes, blocked: no + pause, maybe };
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
  if (ta.yes !== tb.yes) return tb.yes - ta.yes;
  if (ta.blocked !== tb.blocked) return ta.blocked - tb.blocked;
  if (ta.maybe !== tb.maybe) return tb.maybe - ta.maybe;
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

function matchesSearch(food, query) {
  if (!query) return true;
  if (food.name.toLowerCase().includes(query)) return true;
  return food.cells.some((c) => c.note && c.note.toLowerCase().includes(query));
}

// Keep rows still while the parent taps across a row. Re-sort on demand,
// on any filter or view switch, and every time the app opens.
let heldOrder = null;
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
    .sort(heldOrder ? (a,b) => heldOrder.get(a.id) - heldOrder.get(b.id) : compareFoods);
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
        if (remoteEpoch === epoch) showAlert({message:err.message, type:'error'});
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
          message: `Could not save. ${errMsg}`,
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
  labelParts.push('Tap for ' + STATUS_MAP[nextRating(cell.status)].label);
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
  const count = document.createElement('span');
  count.className = 'like-count';
  count.textContent = food.cells.filter(c => c.status === 'yes').length + ' of 4';
  nameBtn.appendChild(count);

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
        heldOrder = null;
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

  renderPages();
  if (view !== 'foods') return;
  byId('resort').hidden = !heldOrder;
  byId('food-heading').hidden = Boolean(heldOrder);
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

function nextRating(status) {
  return status === 'yes' ? 'no' : status === 'no' ? 'unknown' : 'yes';
}

let lastTap = null;
function rate(foodId, personIndex, status) {
  const next = cloneData(data);
  const food = next.foods.find(f => f.id === foodId);
  if (!food) return;
  const cell = food.cells[personIndex];
  const previousData = data;
  const quickCycle = !status && lastTap?.foodId === foodId && lastTap.personIndex === personIndex &&
    lastTap.cell === JSON.stringify(cell) && Date.now() - lastTap.time < 4000;
  const tried = quickCycle ? lastTap.tried : cell.tried;
  if (view === 'foods' && !heldOrder && sortMode !== 'alpha') {
    heldOrder = new Map(getVisibleFoods().map((f,i) => [f.id,i]));
  }
  cell.status = status || nextRating(cell.status);
  cell.tried = cell.status === 'yes' ? true : tried;
  lastTap = status ? null : {foodId,personIndex,tried,cell:JSON.stringify(cell),time:Date.now()};
  commitChange(next, {onUndoInfo:{
    message: data.people[personIndex] + ' · ' + food.name + ' · ' + STATUS_MAP[cell.status].label,
    previousData
  }});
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
  foodContext.cells.forEach((draft,i) => {
    const name = data.people[i];
    const card = el('div','person-editor-card');
    const top = el('div','person-editor-top');
    const more = el('div','extra-ratings');
    more.hidden = true;
    const options = el('div','mini-status-grid');
    options.setAttribute('role','group');
    options.setAttribute('aria-label',name + ' preference');
    const secondary = el('div','secondary-ratings');
    const expand = button('More','show-more',() => {
      more.hidden = !more.hidden;
      update();
    });
    const update = () => {
      syncPersonCardButtons(card,draft);
      const special = ['maybe','pause'].includes(draft.status);
      expand.textContent = !more.hidden ? 'Less' : special ? STATUS_MAP[draft.status].label : 'More';
      expand.setAttribute('aria-expanded',String(!more.hidden));
      expand.setAttribute('aria-label',name + ' · ' + expand.textContent + ' · notes and other ratings');
      expand.classList.toggle('special',special);
    };
    for (const value of ['yes','no','unknown','pause','maybe']) {
      const st = STATUS_MAP[value];
      const b = button(value === 'unknown' ? '?' : st.label, 'mini-status-btn status-' + value, () => {
        draft.status = value;
        if (value === 'yes') draft.tried = true;
        update();
      });
      b.dataset.statusValue = value;
      b.setAttribute('aria-label',name + ' · ' + st.label);
      (['pause','maybe'].includes(value) ? secondary : options).append(b);
    }
    top.append(el('span','person-editor-name',name),options,expand);
    const tried = el('div','mini-tried-group');
    for (const opt of TRIED_OPTIONS) {
      const b = button(opt.label,'mini-tried-btn',() => { draft.tried = opt.value; update(); });
      b.dataset.triedKey = opt.key;
      tried.append(b);
    }
    const input = el('input','mini-note-input');
    input.maxLength = 600;
    input.value = draft.note;
    input.placeholder = 'Add a note';
    input.setAttribute('aria-label','Note for ' + name);
    input.addEventListener('input',() => { draft.note = input.value; });
    more.append(secondary,el('span','detail-label','Eaten before?'),tried,input);
    card.append(top,more);
    els.foodPeopleList.append(card);
    update();
  });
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

  heldOrder = null;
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
    if (view !== 'foods') navigate('foods');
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
    const before = remoteEpoch;
    const restored = await restore(file);
    if (before !== remoteEpoch) throw Error('The list changed during import. Try again.');
    const legacy = restored.groceries === undefined;
    if (legacy) restored.groceries = data.groceries;
    const keepPlan = restored.plan === undefined;
    if (keepPlan) restored.plan = data.plan;
    const cleaned = sanitizeData(restored);
    pendingImportData = cleaned;

    const currentCount = data ? data.foods.length : 0;
    const incomingCount = cleaned.foods.length;
    const namesText = cleaned.people.join(', ');
    els.importSummary.textContent =
      `Replace your current ${currentCount} ${currentCount === 1 ? 'food' : 'foods'} with ` +
      `${incomingCount} ${incomingCount === 1 ? 'food' : 'foods'} for ${namesText}?`;

    els.importSummary.textContent += legacy ? ' Your groceries will stay as they are.' :
      ' Your grocery list will also be replaced with ' + cleaned.groceries.length + ' items.';
    els.importSummary.textContent += keepPlan ? ' Your calendar will stay as it is.' :
      ' Your calendar will be replaced with ' + cleaned.plan.length + ' planned meals.';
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
  heldOrder = null;
  commitChange(incoming, { successStatus: 'Backup imported' });
}

/* ---------- External tab subscription & Initial load ---------- */

function handleExternalUpdate(nextRaw) {
  if (!nextRaw) return;
  const cleaned = sanitizeData(nextRaw);
  const unsent = lastFailedSaveData || (JSON.stringify(lastCommittedData) !== JSON.stringify(data) ? data : null);
  lastTap = null;
  remoteEpoch++;
  latestMutationId++;
  lastFailedSaveData = null;
  hideAlert();
  const changedRow = id => JSON.stringify(data.foods.find(f => f.id === id)) !==
    JSON.stringify(cleaned.foods.find(f => f.id === id));
  heldOrder = null;
  const staleDialog = (els.foodDialog.open && foodContext?.foodId && changedRow(foodContext.foodId)) ||
    els.importDialog.open || byId('plan-dialog').open;
  if (staleDialog) {
    [els.foodDialog,els.importDialog,byId('plan-dialog')].forEach(closeModal);
    showAlert({message:'This item changed elsewhere. Open it again to check the new answer.'});
  }
  data = cleaned;
  lastCommittedData = cloneData(cleaned);
  render();
  if (unsent && JSON.stringify(unsent) !== JSON.stringify(cleaned)) {
    setSaveStatus('Check changes',true);
    showAlert({message:'Another device updated the list. Your latest edit may be missing. Check it before trying again.',
      type:'error',actions:[{label:'Export my copy',onClick:() => backup(unsent)}]});
  } else setSaveStatus('Updated', false, 2800);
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
  wirePages();
  byId('resort').addEventListener('click',() => { heldOrder = null; render(); });
  byId('all-yes').addEventListener('click', () => {
    foodContext.cells.forEach(c => {c.status = 'yes'; c.tried = true;});
    renderFoodPeopleEditors();
  });
  els.addFoodBtn.addEventListener('click', () => openFoodDialog('add', null, els.addFoodBtn));
  els.retryLoadBtn.addEventListener('click', () => initializeApp());

  els.exportBtn.addEventListener('click', handleExport);
  els.importBtn.addEventListener('click', () => els.importFileInput.click());
  els.importFileInput.addEventListener('change', handleImportFileSelected);

  els.searchInput.addEventListener('input', () => {
    heldOrder = null;
    searchQuery = els.searchInput.value;
    els.searchClearBtn.hidden = searchQuery.length === 0;
    render();
  });

  els.searchClearBtn.addEventListener('click', () => {
    heldOrder = null;
    searchQuery = '';
    els.searchInput.value = '';
    els.searchClearBtn.hidden = true;
    render();
    els.searchInput.focus();
  });

  els.sortSelect.addEventListener('change', () => {
    heldOrder = null;
    sortMode = els.sortSelect.value;
    render();
  });

  for (const btn of els.filterBtns) {
    btn.addEventListener('click', () => {
      heldOrder = null;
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
      rate(cellBtn.dataset.foodId, Number(cellBtn.dataset.personIndex));
    }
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

/* ---------- From a meal to the shared grocery list ---------- */

const byId = id => document.getElementById(id);
const views = ['ideas','week','foods','groceries'];
const currentPage = () => views.find(name => location.hash === '#' + name) || 'ideas';
let view = currentPage();
let category = 'main';
const ideaFilters = new Set();
const predicates = {
  latin: idea => idea.latin,
  plate: idea => idea.plate || idea.ingredients.includes('Broccoli'),
  quick: idea => idea.minutes > 0 && idea.minutes <= 15,
  everyone: idea => idea.matches === data.people.length,
  starred: idea => idea.starred
};
let shown = 8;
let openRecipe = null;
let order = null;
function matchesQuery(idea,query) {
  const fold = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const terms = fold(query.trim()).split(/\s+/);
  const text = fold([idea.title,...idea.ingredients,...idea.shopping].join(' '));
  return terms.every(term => text.includes(term));
}
const planner = createPlanner({getData:() => data,getIdeas:() => mealIdeas(data),el,button,
  commitChange,openModal,closeModal,wireDialogBehavior,addGroceries,normalizeNameKey,showAlert,navigate,matchesQuery});

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function button(label, className, action) {
  const node = el('button',className,label);
  node.type = 'button';
  node.addEventListener('click',action);
  return node;
}
function navigate(name, push = true) {
  if (!data) return;
  if (push && view !== name) history.pushState(null, '', '#' + name);
  view = name;
  heldOrder = null;
  byId('grocery-notice').hidden = true;
  render();
  window.scrollTo(0,0);
}
function renderPages() {
  document.querySelector('.pages').hidden = false;
  for (const link of document.querySelectorAll('[data-view]')) {
    const selected = view === link.dataset.view;
    if (selected) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    byId(link.dataset.view).hidden = !selected;
  }
  const left = data.groceries.filter(item => !item.done).length;
  byId('basket-count').textContent = left;
  byId('basket-count').hidden = left === 0;
  if (view === 'groceries') renderGroceries(left);
  if (view === 'ideas') renderIdeas();
  if (view === 'week') planner.render();
}

function renderIdeas() {
  const all = mealIdeas(data);
  const ideas = all.filter(idea => idea.category === category);
  const shortlist = all.some(predicates.starred);
  if (!shortlist) ideaFilters.delete('starred');
  for (const btn of document.querySelectorAll('button[data-category]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.category === category));
  }
  for (const btn of document.querySelectorAll('[data-ideas]')) {
    btn.hidden = (btn.dataset.ideas === 'starred' && !shortlist) ||
      (category !== 'main' && ['latin','plate'].includes(btn.dataset.ideas));
    btn.setAttribute('aria-pressed', String(ideaFilters.has(btn.dataset.ideas)));
  }
  const activeFilters = [...ideaFilters].map(key => predicates[key]);
  const query = byId('find-recipe').value;
  const list = ideas.filter(idea => activeFilters.every(test => test(idea)) && matchesQuery(idea,query));
  if (order) list.sort((a,b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
  byId('mix-recipes').disabled = list.length < 2;
  const shared = list.filter(predicates.everyone).length;
  const count = list.length === 1 ? '1 idea' : list.length + ' ideas';
  const matched = shared === 1 ? '1 works for all four' : shared + ' work for all four';
  byId('idea-summary').textContent = list.length
    ? (shared === list.length ? count + ' for all four' : count + ' · ' + matched)
    : 'No matching ideas yet';
  const root = byId('recipes');
  const focusedKey = root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  const frag = document.createDocumentFragment();
  if (!list.length) {
    const empty = el('div','no-ideas',ideas.length
      ? 'Try another search or clear the filters.'
      : 'Add a few more foods or update a rating to find ideas in this category.');
    empty.append(button(ideas.length ? 'Clear filters' : 'Go to Foods','btn btn-secondary',() => {
      if (!ideas.length) return navigate('foods');
      ideaFilters.clear();
      byId('find-recipe').value = '';
      restartIdeas();
    }));
    frag.append(empty);
  }
  const active = new Set(data.groceries.filter(item => !item.done).map(item => normalizeNameKey(item.name)));
  for (const idea of list.slice(0,shown)) {
    const entry = el('article','recipe');
    entry.dataset.recipe = idea.id;
    entry.dataset.category = idea.category;
    const head = el('div','recipe-head');
    const info = el('div','recipe-info');
    const everyone = idea.matches === data.people.length;
    const meta = el('div','recipe-meta');
    const match = idea.plate && !everyone ? (idea.latin ? 'Latin · Try something new' : 'Try something new') :
      idea.serving ? '✓ A serving for all 4' :
      !idea.minutes ? idea.matches + ' of 4 like this dish' :
      everyone ? '✓ All 4 like the ingredients' : idea.matches + ' of 4 like the ingredients';
    meta.append(el('span',everyone ? 'match full' : idea.plate ? 'match explore' : 'match', match));
    if (idea.minutes) meta.append(el('span','time', idea.minutes + ' min'));
    const title = el('h3','',idea.title);
    info.append(meta,title);
    if (idea.minutes) {
      const summary = idea.plate ? idea.ingredients.slice(0,4) : idea.ingredients;
      const extra = idea.ingredients.length - summary.length;
      info.append(el('p','ingredients',summary.join(' · ') + (extra ? ' +' + extra : '')));
    }
    head.append(dishIcon(idea.ingredients,idea.title),info);
    entry.append(head);
    const planned = planner.plannedFor(idea);
    if (planned) {
      const link = el('a','planned-when','Planned · '+planned+' →');
      link.href = '#week';
      entry.append(link);
    }
    if (idea.serving) entry.append(el('p','servings',idea.serving.join(' · ')));
    if (idea.checks.length) {
      const checks = el('div','recipe-checks');
      checks.append(el('span','check-label','Check with '),document.createTextNode(idea.checks.join('  /  ')));
      entry.append(checks);
    }
    for (const note of idea.notes) entry.append(el('p','recipe-note',note));
    const actions = el('div','recipe-actions');
    const opened = openRecipe === idea.id;
    const read = button(opened ? 'Close' : idea.minutes ? 'Recipe' : 'Details','directions',() => {
      openRecipe = opened ? null : idea.id;
      renderIdeas();
    });
    read.dataset.key = idea.id + '-directions';
    read.setAttribute('aria-expanded',String(opened));
    const listed = idea.shopping.every(item => active.has(normalizeNameKey(item)));
    const add = button(listed ? 'Groceries →' : '+ Groceries', 'recipe-add' + (listed ? ' listed' : ''), () => {
      if (listed) navigate('groceries');
      else addGroceries(idea.shopping);
    });
    add.dataset.key = idea.id + '-buy';
    add.setAttribute('aria-label',listed ? 'View groceries' : 'Add to groceries');
    actions.append(read,add);
    if (idea.category === 'main') {
      const plan = button('+ Plan','btn btn-primary recipe-plan',() => planner.schedule(idea));
      plan.dataset.key = idea.id + '-plan';
      plan.setAttribute('aria-label','Plan '+idea.title);
      actions.append(plan);
    }
    entry.append(actions);
    if (opened) {
      const more = el('div','method');
      if (idea.plate) more.append(el('h4','','Serves four'));
      more.append(el('p','',idea.method));
      if (idea.missing?.length) {
        more.append(el('p','unrated','Not rated yet · '+idea.missing.join(', ')));
      }
      const picks = el('div','ingredient-picks');
      for (const name of idea.shopping) {
        const onList = active.has(normalizeNameKey(name));
        const pick = button((onList ? '✓ ' : '+ ') + name,'ingredient',() => addGroceries([name]));
        pick.disabled = onList;
        picks.append(pick);
      }
      more.append(picks);
      if (idea.questions.length) {
        more.append(el('h4','','Do they like it?'));
        for (const {personIndex, ingredient, status} of idea.questions) {
          const food = data.foods.find(f => normalizeFoodName(f.name) === normalizeFoodName(ingredient) && f.cells[personIndex].status === status);
          if (!food) continue;
          const row = el('div','quick-check');
          const label = data.people[personIndex] + ' · ' + ingredient.toLowerCase();
          row.append(el('span','',label));
          for (const choice of ['yes','no']) {
            const b = button(STATUS_MAP[choice].label,'quick-' + choice,() => rate(food.id,personIndex,choice));
            b.setAttribute('aria-label',label + ' · ' + STATUS_MAP[choice].label);
            row.append(b);
          }
          more.append(row);
        }
      }
      entry.append(more);
    }
    frag.append(entry);
  }
  if (list.length > shown) {
    const show = button('More ideas (' + (list.length - shown) + ')','btn btn-secondary more-ideas',() => {
      const oldCount = shown;
      shown += 8;
      renderIdeas();
      root.querySelectorAll('.directions')[oldCount]?.focus({preventScroll:true});
    });
    frag.append(show);
  }
  root.replaceChildren(frag);
  if (focusedKey) [...root.querySelectorAll('[data-key]')].find(el => el.dataset.key === focusedKey)?.focus({preventScroll:true});
}
function restartIdeas() {
  shown = 8;
  openRecipe = null;
  renderIdeas();
}

function addGroceries(names) {
  const next = cloneData(data);
  const added = [];
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g,' ');
    if (!name) continue;
    const existing = next.groceries.find(item => normalizeNameKey(item.name) === normalizeNameKey(name));
    if (existing && !existing.done) continue;
    if (existing) existing.done = false;
    else next.groceries.push({id:crypto.randomUUID(), name, done:false});
    added.push(name);
  }
  if (next.groceries.length > 500) {
    showAlert({message:'The list is full. Clear some checked items first.',type:'error'});
    return false;
  }
  if (added.length) {
    const message = added.length === 1 ? 'Added ' + added[0] : 'Added ' + added.length + ' groceries';
    commitChange(next,{successStatus:message, onUndoInfo:{message, previousData:data}});
  } else {
    byId('grocery-notice').textContent = 'Already on your list.';
    byId('grocery-notice').hidden = false;
  }
  return true;
}
function editGroceries(items,message) {
  const next = cloneData(data);
  next.groceries = items;
  commitChange(next, {onUndoInfo:message ? {message,previousData:data} : null});
}
function renderGroceries(left) {
  const have = data.groceries.length - left;
  const pending = byId('to-buy'), bought = byId('bought');
  const focus = document.activeElement.dataset.groceryId;
  pending.replaceChildren();
  bought.replaceChildren();
  byId('purchased').hidden = !have;
  byId('checked-count').textContent = 'Picked up · ' + have;
  byId('grocery-summary').textContent = left ? left + (left === 1 ? ' item to buy' : ' items to buy') :
    have ? 'All picked up.' : 'Your list is empty.';
  byId('empty-groceries').hidden = Boolean(data.groceries.length);
  for (const item of data.groceries) {
    const li = el('li');
    const row = el('label','grocery-item');
    const box = el('input');
    box.type = 'checkbox';
    box.checked = item.done;
    box.dataset.groceryId = item.id;
    box.addEventListener('change',() => {
      editGroceries(data.groceries.map(g => g.id === item.id ? {...g,done:box.checked} : g));
    });
    row.append(box,el('span','',item.name));
    const remove = button('','remove-grocery',() => editGroceries(data.groceries.filter(g => g.id !== item.id),'Removed ' + item.name));
    remove.append(createSvgIcon('icon-close','icon',15));
    remove.setAttribute('aria-label','Remove ' + item.name);
    li.append(row,remove);
    (item.done ? bought : pending).append(li);
    if (focus === item.id) box.focus({preventScroll:true});
  }
}

function wirePages() {
  document.querySelector('.notebook').addEventListener('click',e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const name = link.hash.slice(1);
    if (!views.includes(name)) return;
    e.preventDefault();
    navigate(name);
  });
  window.addEventListener('popstate',() => navigate(currentPage(),false));
  window.addEventListener('hashchange',() => {
    if (view !== currentPage()) navigate(currentPage(),false);
  });
  for (const btn of document.querySelectorAll('button[data-category]')) {
    btn.addEventListener('click',() => {
      if (category === btn.dataset.category) return;
      category = btn.dataset.category;
      ideaFilters.delete('latin');
      ideaFilters.delete('plate');
      byId('find-recipe').value = '';
      restartIdeas();
    });
  }
  for (const btn of document.querySelectorAll('[data-ideas]')) {
    btn.addEventListener('click',() => {
      const key = btn.dataset.ideas;
      if (!ideaFilters.delete(key)) ideaFilters.add(key);
      restartIdeas();
    });
  }
  byId('find-recipe').addEventListener('input',restartIdeas);
  byId('mix-recipes').addEventListener('click',() => {
    const ids = mealIdeas(data).map(meal => meal.id);
    const first = byId('recipes').querySelector('article')?.dataset.recipe;
    for (let i=ids.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [ids[i],ids[j]] = [ids[j],ids[i]];
    }
    order = new Map(ids.map((id,i) => [id,id === first ? ids.length : i]));
    restartIdeas();
  });
  byId('grocery-input').addEventListener('input',() => { byId('grocery-notice').hidden = true; });
  byId('grocery-form').addEventListener('submit',e => {
    e.preventDefault();
    const input = byId('grocery-input');
    if (input.value.trim() && addGroceries([input.value])) input.value = '';
    input.focus();
  });
  byId('clear-checked').addEventListener('click',() => editGroceries(data.groceries.filter(g => !g.done),'Cleared checked items'));
}

wireEvents();
initializeApp();
