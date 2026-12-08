const $ = selector => document.querySelector(selector);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const safeURL = value => { try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? escapeHTML(url.href) : '#'; } catch { return '#'; } };
const dateLabel = (date, short = false) => new Intl.DateTimeFormat('en-US', {month:short ? 'short' : 'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`));
const playIcon = '<svg class="play-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg>';
const external = 'target="_blank" rel="noopener noreferrer"';
let editions = [];
let selectedEdition;

function reactionCount(pick) {
  return `${pick.count_type === 'minimum' ? 'At least ' : ''}${pick.reaction_count} verified ${pick.reaction_count === 1 ? 'reaction' : 'reactions'}`;
}

function renderFeature(pick) {
  if (!pick) {
    $('#featured').innerHTML = '<div class="empty-state">No picks were verified for this edition. Explore another week in the archive.</div>';
    $('#featured').setAttribute('aria-busy', 'false');
    return;
  }
  $('#featured').innerHTML = `<article class="featured-card">
    <div class="featured-question">
      <p class="eyebrow">A question worth sitting with</p>
      <h2>${escapeHTML(pick.question)}</h2>
      <p class="question-note">The interviewer’s question, paraphrased</p>
    </div>
    <div class="featured-detail">
      <p class="topic">${escapeHTML(pick.subject)}</p>
      <p class="featured-reaction">“${escapeHTML(pick.reaction)}”</p>
      <p class="featured-credit">${escapeHTML(pick.guest)} · ${escapeHTML(pick.show)}</p>
      <p class="featured-why">${escapeHTML(pick.why_listen)}</p>
      <div class="feature-actions"><a class="button" href="${safeURL(pick.listen_url)}" ${external}>${playIcon} Listen to the conversation</a><a class="text-link" href="#episode-${escapeHTML(pick.id)}">Explore this pick</a></div>
    </div>
  </article>`;
  $('#featured').setAttribute('aria-busy', 'false');
}

function renderEvidence(pick) {
  return `<details><summary>Behind the pick</summary><div class="evidence-content">
    <h4>${escapeHTML(pick.episode_title)}</h4>
    <p><strong>${escapeHTML(reactionCount(pick))}.</strong> ${escapeHTML(pick.count_note)}</p>
    ${pick.evidence.map(moment => `<div class="evidence-moment">
      <p><strong>Question:</strong> ${escapeHTML(moment.question)}</p>
      <p><strong>Reaction:</strong> “${escapeHTML(moment.reaction)}”</p>
      <p>${escapeHTML(moment.answer_summary)}</p>
      <p class="locator">${escapeHTML(moment.locator)}</p>
      <a class="source-link" href="${safeURL(moment.source_url)}" ${external}>Read the source transcript</a>
    </div>`).join('')}
    <div class="evidence-moment"><p class="locator">Transcript checked ${dateLabel(pick.verified_on)}. Episode published ${dateLabel(pick.published_date)}.</p></div>
  </div></details>`;
}

function renderPicks() {
  const query = $('#search').value.trim().toLocaleLowerCase();
  const picks = selectedEdition.picks.filter(pick => [pick.subject,pick.guest,pick.show,pick.question,pick.episode_title,pick.why_listen].some(text => text.toLocaleLowerCase().includes(query)));
  $('#results-status').textContent = `${picks.length} ${picks.length === 1 ? 'pick' : 'picks'}${query ? ' matching your search' : ' in this edition'}.`;
  $('#episode-list').innerHTML = picks.length ? picks.map(pick => `<article class="episode" id="episode-${escapeHTML(pick.id)}" aria-labelledby="title-${escapeHTML(pick.id)}">
    <div class="episode-meta">
      <span class="topic">${escapeHTML(pick.subject)}</span>
      <h3 id="title-${escapeHTML(pick.id)}">${escapeHTML(pick.guest)}</h3>
      <p class="show-name">${escapeHTML(pick.show)}</p>
      <p class="publish-date">Published ${dateLabel(pick.published_date,true)}</p>
      ${pick.older_standout ? '<span class="older-badge">Older standout</span>' : ''}
    </div>
    <div class="episode-content">
      <p class="question-text">${escapeHTML(pick.question)}</p>
      <div class="reaction-line"><span class="reaction-quote">“${escapeHTML(pick.reaction)}”</span><span class="reaction-count">${escapeHTML(reactionCount(pick))}</span></div>
      <p class="why-listen">${escapeHTML(pick.why_listen)}</p>
      <div class="episode-actions"><a class="listen-link" href="${safeURL(pick.listen_url)}" ${external} aria-label="Listen to ${escapeHTML(pick.episode_title)}">${playIcon} Listen to episode</a><a class="text-link" href="${safeURL(pick.transcript_url)}" ${external}>Read transcript</a></div>
      ${renderEvidence(pick)}
    </div>
  </article>`).join('') : `<div class="empty-state"><p>${query ? 'No conversations match that search.' : 'No verified picks in this edition.'}</p>${query ? '<button id="clear-search" type="button">Clear search</button>' : ''}</div>`;
  $('#clear-search')?.addEventListener('click', () => { $('#search').value = ''; renderPicks(); $('#search').focus(); });
  $('#episode-list').setAttribute('aria-busy','false');
}

function chooseEdition(date) {
  selectedEdition = editions.find(edition => edition.edition_date === date) ?? editions[0];
  const isLatest = selectedEdition === editions[0];
  $('#edition-picker').value = selectedEdition.edition_date;
  $('#edition-label').textContent = isLatest ? 'Latest edition' : 'From the archive';
  $('#edition-date').textContent = dateLabel(selectedEdition.edition_date);
  $('#edition-count').textContent = `${selectedEdition.picks.length} transcript-verified ${selectedEdition.picks.length === 1 ? 'conversation' : 'conversations'}`;
  $('#picks-heading').textContent = isLatest ? 'This week’s listening.' : 'From the listening journal.';
  $('#edition-summary').textContent = selectedEdition.summary;
  $('#search').value = '';
  const url = new URL(location.href);
  if (isLatest) url.searchParams.delete('edition'); else url.searchParams.set('edition',selectedEdition.edition_date);
  history.replaceState(null,'',url);
  renderFeature(selectedEdition.picks[0]);
  renderPicks();
}

async function init() {
  try {
    const response = await fetch('./data/catalog.json', {cache:'no-store'});
    if (!response.ok) throw new Error(`Edition data returned ${response.status}`);
    const catalog = await response.json();
    editions = catalog.editions.sort((a,b) => b.edition_date.localeCompare(a.edition_date));
    if (!editions.length) throw new Error('No editions are available');
    $('#edition-picker').innerHTML = editions.map((edition,index) => `<option value="${escapeHTML(edition.edition_date)}">${dateLabel(edition.edition_date,true)}${index === 0 ? ' · Latest' : ''}</option>`).join('');
    chooseEdition(new URLSearchParams(location.search).get('edition'));
    $('#edition-picker').addEventListener('change',event => chooseEdition(event.target.value));
    $('#search').addEventListener('input',renderPicks);
    document.querySelector('a[href="#edition-control"]').addEventListener('click', () => $('#edition-picker').focus({preventScroll:true}));
  } catch (error) {
    console.error(error);
    $('#featured').innerHTML = '<div class="error-state"><strong>The listening journal couldn’t load.</strong><p>Refresh the page to try again. If this continues, check that the edition data is available.</p><button class="button" type="button" id="retry-load">Try again</button></div>';
    $('#featured').setAttribute('aria-busy','false');
    $('#episode-list').setAttribute('aria-busy','false');
    $('#edition-date').textContent = 'Edition unavailable';
    $('#retry-load').addEventListener('click',init);
  }
}
await init();

// Only the local preview polls for source edits; exported pages are self-contained.
if (['localhost','127.0.0.1'].includes(location.hostname)) {
  let previousVersion;
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const response = await fetch('/__version', {cache:'no-store'});
      if (!response.ok) return;
      const version = await response.text();
      if (previousVersion && version !== previousVersion) location.reload();
      previousVersion = version;
    } catch { /* The preview server may be restarting. */ }
  },2000);
}
