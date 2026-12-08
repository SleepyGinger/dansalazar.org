const queueButton = document.querySelector('#queue-view');
const heardButton = document.querySelector('#heard-view');
const list = document.querySelector('#episode-list');
const status = document.querySelector('#results-status');
const storageNotice = document.querySelector('#storage-notice');

const storagePrefix = 'great-question:heard:v1:';
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

let episodesById;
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

function listeningService(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (url.hostname === 'open.spotify.com' && /^\/episode\/[a-z0-9]{22}\/?$/i.test(url.pathname)) return 'Spotify';
    if (['youtube.com', 'www.youtube.com'].includes(url.hostname) && url.pathname === '/watch'
        && /^[\w-]{11}$/.test(url.searchParams.get('v') ?? '')) return 'YouTube';
    if (url.hostname === 'youtu.be' && /^\/[\w-]{11}\/?$/.test(url.pathname)) return 'YouTube';
  } catch {
    return '';
  }
  return '';
}

function episodeArtwork(artwork, externalArtwork) {
  if (/^artwork\/[a-z0-9-]+\.(webp|jpg|png)$/.test(artwork)) return './' + artwork;
  try {
    const url = new URL(externalArtwork);
    const allowed = ['i.scdn.co', 'i.ytimg.com'].includes(url.hostname) || url.hostname.endsWith('.mzstatic.com');
    if (url.protocol === 'https:' && allowed && !url.username && !url.password) return url.href;
  } catch {
    return '';
  }
  return '';
}

function episodeView(pick, info) {
  const links = [info?.spotify_url, info?.youtube_url, pick.listen_url];
  const listen = links.find(url => listeningService(url) === 'Spotify')
    ?? links.find(url => listeningService(url) === 'YouTube')
    ?? pick.listen_url;
  return {
    id: pick.id,
    title: pick.episode_title,
    show: pick.show,
    summary: info?.summary || (pick.guest && pick.subject ? `${pick.guest} on ${pick.subject.toLocaleLowerCase()}.` : ''),
    artwork: info?.artwork || '',
    artworkUrl: info?.artwork_url || '',
    listen,
  };
}

function renderEpisode(episode) {
  const { id, title, show, summary, artwork, artworkUrl, listen } = episode;
  const art = episodeArtwork(artwork, artworkUrl);
  const initials = show.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const url = webURL(listen);
  const service = listeningService(url);
  const listenLabel = service || 'Listen';
  const moveLabel = viewingHeard ? 'Restore' : 'Mark heard';
  return `<article class="episode" aria-labelledby="title-${escapeHTML(id)}">
    <div class="episode-art" aria-hidden="true">
      <span>${escapeHTML(initials)}</span>
      ${art ? `<img src="${escapeHTML(art)}" referrerpolicy="no-referrer" alt="" width="128" height="128" loading="lazy" decoding="async">` : ''}
    </div>
    <div class="episode-copy">
      <h2 id="title-${escapeHTML(id)}">${escapeHTML(title)}</h2>
      <p class="show-name">${escapeHTML(show)}</p>
      ${summary ? `<p class="episode-summary">${escapeHTML(summary)}</p>` : ''}
      <div class="episode-actions">
        ${url ? `<a class="listen-link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" aria-label="Listen to ${escapeHTML(title)}${service ? ` on ${service}` : ''}">${listenLabel}</a>` : ''}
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
  return [...episodesById.values()].filter(episode => !heard.has(episode.id));
}

function renderList() {
  if (!episodesById) return;
  const episodes = availableEpisodes();
  const emptyMessage = viewingHeard ? 'Your Heard list is empty.' : 'You’re caught up.';
  list.innerHTML = episodes.length
    ? episodes.map(renderEpisode).join('')
    : `<p class="list-state">${emptyMessage}</p>`;
  list.setAttribute('aria-busy', 'false');
}

function setView(showHeard) {
  viewingHeard = showHeard;
  queueButton.setAttribute('aria-pressed', String(!showHeard));
  heardButton.setAttribute('aria-pressed', String(showHeard));
  renderList();
  status.textContent = showHeard ? 'Showing heard episodes.' : 'Showing episodes to listen to.';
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
    const editions = [...catalog.editions].sort((a, b) => b.edition_date.localeCompare(a.edition_date));
    if (!editions.length) throw new Error('No editions');
    const episodes = new Map();
    for (const edition of editions) {
      for (const pick of edition.picks) {
        if (!episodes.has(pick.id)) episodes.set(pick.id, episodeView(pick, episodeDetails[pick.id]));
      }
    }
    episodesById = episodes;
    renderList();
  } catch (error) {
    console.error(error);
    list.setAttribute('aria-busy', 'false');
    list.innerHTML = '<p class="list-state">Episodes couldn’t load. <button id="retry-load" type="button">Try again</button></p>';
  }
}

queueButton.addEventListener('click', () => setView(false));
heardButton.addEventListener('click', () => setView(true));
list.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button?.matches('.move-episode')) moveEpisode(button);
  if (button?.id === 'retry-load') init();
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
