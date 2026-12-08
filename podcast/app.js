const queueButton = document.querySelector('#queue-view');
const heardButton = document.querySelector('#heard-view');
const editionPicker = document.querySelector('#edition-picker');
const editionControl = document.querySelector('#edition-control');
const search = document.querySelector('#search');
const list = document.querySelector('#episode-list');
const status = document.querySelector('#results-status');
const storageNotice = document.querySelector('#storage-notice');

const storagePrefix = 'great-question:heard:v1:';
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

let editions = [];
let selectedEdition;
let details = {};
let episodesById = new Map();
let heard = readHeard();
let viewingHeard = false;
let storageAvailable = true;

function readHeard() {
  const result = new Map();
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(storagePrefix)) continue;
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.episode?.id === key.slice(storagePrefix.length) && Number.isFinite(saved.savedAt)) {
        result.set(saved.episode.id, saved);
      }
    }
  } catch {
    return result;
  }
  return result;
}

function webURL(value) {
  try {
    const { href, protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:' ? href : '';
  } catch {
    return '';
  }
}

function episodeView(pick) {
  const info = details[pick.id];
  return {
    id: pick.id,
    title: pick.episode_title,
    show: pick.show,
    guest: pick.guest,
    subject: pick.subject,
    summary: info?.summary || (pick.guest && pick.subject ? `${pick.guest} on ${pick.subject.toLocaleLowerCase()}.` : ''),
    artwork: info?.artwork || '',
    listen: pick.listen_url,
  };
}

function renderEpisode(episode) {
  const { id, title, show, summary, artwork, listen } = episode;
  const art = /^artwork\/[a-z0-9-]+\.(webp|jpg|png)$/.test(artwork);
  const initials = show.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const url = webURL(listen);
  const moveLabel = viewingHeard ? 'Restore' : 'Mark heard';
  return `<article class="episode" aria-labelledby="title-${escapeHTML(id)}">
    <div class="episode-art" aria-hidden="true">
      <span>${escapeHTML(initials)}</span>
      ${art ? `<img src="./${artwork}" alt="" width="128" height="128" loading="lazy" decoding="async">` : ''}
    </div>
    <div class="episode-copy">
      <h2 id="title-${escapeHTML(id)}">${escapeHTML(title)}</h2>
      <p class="show-name">${escapeHTML(show)}</p>
      ${summary ? `<p class="episode-summary">${escapeHTML(summary)}</p>` : ''}
      <div class="episode-actions">
        ${url ? `<a class="listen-link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" aria-label="Listen to ${escapeHTML(title)}">Listen</a>` : ''}
        <button class="move-episode" type="button" data-episode="${escapeHTML(id)}" aria-label="${moveLabel}: ${escapeHTML(title)}">${moveLabel}</button>
      </div>
    </div>
  </article>`;
}

function availableEpisodes() {
  if (viewingHeard) {
    return [...heard.values()]
      .sort((a, b) => b.savedAt - a.savedAt)
      .map(({ episode }) => episodesById.get(episode.id) ?? episode);
  }
  return (selectedEdition?.picks ?? [])
    .filter(pick => !heard.has(pick.id))
    .map(pick => episodesById.get(pick.id));
}

function renderList() {
  if (!selectedEdition) return;
  const query = search.value.trim().toLocaleLowerCase();
  const episodes = availableEpisodes().filter(episode =>
    [episode.title, episode.show, episode.guest, episode.subject, episode.summary]
      .some(text => text?.toLocaleLowerCase().includes(query))
  );
  if (episodes.length) {
    list.innerHTML = episodes.map(renderEpisode).join('');
  } else {
    const message = viewingHeard ? 'Your Heard list is empty.' : 'You’re caught up for this edition.';
    list.innerHTML = query
      ? '<p class="list-state">No matching episodes. <button id="clear-search" type="button">Clear search</button></p>'
      : `<p class="list-state">${message}</p>`;
  }
  list.setAttribute('aria-busy', 'false');
  return episodes.length;
}

function setView(showHeard) {
  viewingHeard = showHeard;
  queueButton.setAttribute('aria-pressed', String(!showHeard));
  heardButton.setAttribute('aria-pressed', String(showHeard));
  editionControl.hidden = showHeard;
  search.value = '';
  renderList();
  status.textContent = showHeard ? 'Showing heard episodes.' : 'Showing episodes to listen to.';
}

function changeEdition() {
  selectedEdition = editions.find(edition => edition.edition_date === editionPicker.value) ?? editions[0];
  const url = new URL(location.href);
  if (selectedEdition === editions[0]) url.searchParams.delete('edition');
  else url.searchParams.set('edition', selectedEdition.edition_date);
  history.replaceState(null, '', url);
  search.value = '';
  renderList();
}

function moveEpisode(button) {
  const id = button.dataset.episode;
  const key = storagePrefix + id;
  const index = [...list.querySelectorAll('.move-episode')].indexOf(button);
  const episode = viewingHeard ? heard.get(id)?.episode : episodesById.get(id);
  if (!episode) return;

  if (viewingHeard) heard.delete(id);
  else heard.set(id, { episode, savedAt: Date.now() });

  try {
    if (viewingHeard) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(heard.get(id)));
  } catch {
    storageAvailable = false;
    storageNotice.hidden = false;
  }

  renderList();
  const remaining = list.querySelectorAll('.move-episode');
  (remaining[Math.min(index, remaining.length - 1)] ?? list).focus();
  status.textContent = viewingHeard ? 'Restored to your listening list.' : 'Moved to Heard.';
}

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

async function init() {
  list.setAttribute('aria-busy', 'true');
  list.innerHTML = '<p class="list-state">Loading episodes…</p>';
  try {
    const [catalog, episodeDetails] = await Promise.all([
      json('./data/catalog.json'),
      json('./data/details.json').catch(() => ({})),
    ]);
    editions = catalog.editions.sort((a, b) => b.edition_date.localeCompare(a.edition_date));
    if (!editions.length) throw new Error('No editions');
    details = episodeDetails;
    episodesById = new Map();
    for (const edition of editions) {
      for (const pick of edition.picks) {
        if (!episodesById.has(pick.id)) episodesById.set(pick.id, episodeView(pick));
      }
    }
    editionPicker.replaceChildren(...editions.map((edition, index) => {
      const date = dateFormat.format(new Date(`${edition.edition_date}T12:00:00Z`));
      return new Option(index === 0 ? `Latest · ${date}` : date, edition.edition_date);
    }));
    const date = new URLSearchParams(location.search).get('edition');
    editionPicker.value = editions.find(edition => edition.edition_date === date)?.edition_date ?? editions[0].edition_date;
    editionPicker.disabled = false;
    search.disabled = false;
    changeEdition();
  } catch (error) {
    console.error(error);
    list.setAttribute('aria-busy', 'false');
    list.innerHTML = '<p class="list-state">Episodes couldn’t load. <button id="retry-load" type="button">Try again</button></p>';
  }
}

queueButton.addEventListener('click', () => setView(false));
heardButton.addEventListener('click', () => setView(true));
editionPicker.addEventListener('change', changeEdition);
search.addEventListener('input', () => {
  const count = renderList();
  if (count !== undefined) status.textContent = `${count} ${count === 1 ? 'episode' : 'episodes'} found.`;
});
list.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button?.matches('.move-episode')) moveEpisode(button);
  if (button?.id === 'retry-load') init();
  if (button?.id === 'clear-search') {
    search.value = '';
    renderList();
    search.focus();
  }
});
list.addEventListener('error', event => {
  if (event.target.matches('img')) event.target.hidden = true;
}, true);
window.addEventListener('storage', event => {
  if (!storageAvailable || (event.key && !event.key.startsWith(storagePrefix))) return;
  heard = readHeard();
  renderList();
});
await init();
