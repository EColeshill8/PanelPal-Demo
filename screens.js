import { avatar, bars, cover, date, empty, escape, formats, heading, link, number, options, pagination, reviewList,
  shelfCards, shelfForm, shelfOptions, statuses, statusTag, tag, titleCards } from './views.js';

const browseLink = `<a class="button" href="${link('discover')}">Browse titles</a>`;
const back = (route, label) => `<a class="back-link" href="${link(route)}"><span aria-hidden="true"></span>${escape(label)}</a>`;
const dash = '—';

function select(label, name, entries, selected) {
  return `<label>${escape(label)}<select name="${name}">${options(entries, selected)}</select></label>`;
}

function statusSelect(selected, includeEmpty = true) {
  return select('Reading status', 'status', includeEmpty ? [['', 'Untracked'], ...statuses] : [['', 'Choose a status'], ...statuses], selected);
}

function historyLinks(history, controls = false) {
  return history.map(item => `<span class="history-item"><button class="history-link" type="button" data-action="run-search" data-query="${escape(item.search_history_item)}">${escape(item.search_history_item)}</button>
    ${controls ? `<button class="history-remove" type="button" data-action="delete-search" data-at="${escape(item.searched_at)}" aria-label="Remove search for ${escape(item.search_history_item)}">×</button>` : ''}</span>`).join('');
}

function discoverHero() {
  return `<section class="hero"><div class="hero-copy"><h1>Find your next <br><em>great read.</em></h1>
    <p>Discover comics and manga, build your shelves, and keep track of every story.</p><a class="button hero-button" href="#/discover?browse=1">Explore the catalogue</a></div>
    <div class="hero-art" aria-hidden="true"><span class="sun"></span><span class="spark spark-top"></span><span class="spark spark-low"></span>
      <span class="hero-book book-red"><i></i><b></b></span><span class="hero-book book-green"><i></i><b></b></span><span class="hero-book book-gold"><i></i><b></b></span></div></section>`;
}

export async function discover(ctx, params) {
  const [data, filters, { history }] = await Promise.all([
    ctx.api(`/catalogue?${params}`), ctx.catalogueOptions(), ctx.user ? ctx.api('/me/search-history') : { history: [] }
  ]);
  const active = ['q', 'genre', 'type', 'publisher', 'year', 'status', 'sort', 'page', 'browse'].some(key => params.has(key));
  const q = params.get('q');
  const genres = params.getAll('genre');
  const search = `<form class="filter-panel" data-form="search" role="search">
    <div class="search-line"><label for="catalogue-query" class="sr-only">Search the catalogue</label><div class="search-control"><span class="search-icon" aria-hidden="true"></span>
      <input id="catalogue-query" name="q" type="search" maxlength="255" value="${escape(q)}" placeholder="Search titles, creators, series, or publishers"></div><button class="button" type="submit">Search</button></div>
    <div class="filters">
      ${select('Format', 'type', [['', 'All formats'], ...filters.types], params.get('type'))}
      <div class="genre-filter"><span>Genres</span><details><summary>${genres.length ? `${number(genres.length)} selected` : 'All genres'}</summary>
        <div class="genre-menu"><div class="genre-choices">${filters.genres.map(g => `<label><input type="checkbox" name="genre" value="${escape(g.genre_name)}"${genres.includes(g.genre_name) ? ' checked' : ''}> ${escape(g.genre_name)}</label>`).join('')}</div>
        <button class="button small" type="submit" data-filter-submit>Apply genres</button></div></details></div>
      ${select('Publisher', 'publisher', [['', 'All publishers'], ...filters.publishers.map(p => [p.publisher_id, p.publisher_name])], params.get('publisher'))}
      ${select('Release year', 'year', [['', 'Any year'], ...filters.years], params.get('year'))}
      ${select('Publication', 'status', [['', 'Any status'], ...filters.titleStatuses], params.get('status'))}
      ${select('Sort by', 'sort', [['name', 'Title A–Z'], ['rating', 'Highest rated'], ['newest', 'Newest first'], ['oldest', 'Oldest first']], params.get('sort') || 'name')}
    </div>
    ${history.length ? `<div class="recent-searches"><strong>Recent searches</strong>${historyLinks(history)}<a href="${link('history')}">Manage</a></div>` : ''}
  </form>`;
  const catalogueHeading = active ? '<h1>Explore the catalogue</h1>' : '<h2>Explore the catalogue</h2>';
  const count = q ? `${number(data.total)} ${data.total === 1 ? 'match' : 'matches'} for “${escape(q)}”` : `${number(data.total)} ${data.total === 1 ? 'title' : 'titles'}`;
  const results = data.titles.length ? titleCards(data.titles, { selectable: Boolean(ctx.user) }) :
    empty('No titles found', 'Try a different search or clear your filters.');
  const selection = ctx.user && data.titles.length ? `<form class="selection-bar" data-form="catalogue-add" hidden>
    <span data-selection-count>0 selected</span><label class="sr-only" for="catalogue-shelf">Destination shelf</label>
    <select id="catalogue-shelf" name="shelf" required><option value="">Choose a shelf</option></select><button class="button small" type="submit">Add to shelf</button></form>` : '';
  return `${active ? '' : discoverHero()}<section class="catalogue" aria-label="Catalogue">
    <div class="section-heading">${catalogueHeading}<span>${count}</span></div>${search}
    <div class="result-actions">${active && [...params.keys()].some(key => !['page', 'browse'].includes(key)) ? `<a href="${link('discover', { browse: 1 })}">Clear filters</a>` : ''}
    ${ctx.user && data.titles.length ? '<button class="button outline small" type="button" data-action="select-page">Select page</button>' : ''}</div>
    ${selection}${results}${pagination(data.page, data.total, data.pageSize, 'discover', { ...Object.fromEntries(params), genre: genres, browse: 1 })}</section>`;
}

function detailStats(title) {
  const pages = title.volumes.filter(volume => volume.v_page_count != null);
  const totalPages = pages.reduce((sum, volume) => sum + volume.v_page_count, 0);
  return `<dl class="detail-stats">
    <div><dt>Community score</dt><dd>${title.average_rating == null ? 'Unrated' : `${escape(title.average_rating)}/10`}</dd><small>${number(title.rating_count)} ${title.rating_count === 1 ? 'rating' : 'ratings'}</small></div>
    <div><dt>Recorded volumes</dt><dd>${number(title.volumes.length)}</dd></div>
    <div><dt>Recorded pages</dt><dd>${pages.length ? number(totalPages) : dash}</dd></div>
  </dl>`;
}

function privateTitle(title, personal) {
  const rating = personal.rating;
  const completed = personal.status?.status_name === 'Completed';
  const hasShelf = personal.shelves.some(shelf => shelf.has_title);
  const review = completed ? `<form class="form-stack" data-form="rating" data-id="${escape(title.title_id)}">
    ${select('Rating out of 10', 'rating_value', [['', 'Choose a rating'], ...Array.from({ length: 10 }, (_, i) => i + 1)], rating?.rating_value)}
    <label>Public written review <span class="optional">Optional</span><textarea rows="4" maxlength="12000" name="review_text">${escape(rating?.review_text)}</textarea></label>
    <label class="check-label"><input type="checkbox" name="contains_spoiler"${rating?.contains_spoiler ? ' checked' : ''}> Contains spoilers</label>
    <label class="check-label"><input type="checkbox" name="publish_review"${rating?.review_text ? ' checked' : ''}> Publish this written review with my username and score</label>
    ${rating ? `<p class="muted">Rated ${date(rating.rating_date)}${rating.review_date ? ` · Reviewed ${date(rating.review_date)}` : ''}${rating.last_modified ? ` · Edited ${date(rating.last_modified)}` : ''}</p>` : ''}
    <div class="button-row"><button class="button" type="submit">Save rating and review</button>${rating?.review_text ? `<button class="button outline" type="button" data-action="delete-review" data-id="${escape(title.title_id)}">Remove review</button>` : ''}${rating ? `<button class="button outline" type="button" data-action="delete-rating" data-id="${escape(title.title_id)}">Delete rating</button>` : ''}</div>
    </form>` : '<p class="muted">Mark this title Completed to give it a rating or write a review.</p>';
  return `<aside class="detail-aside" aria-label="Your reading activity">
    <section class="panel"><h2>Your library</h2>
      <form data-form="status" data-id="${escape(title.title_id)}" class="form-stack">
        ${statusSelect(personal.status?.status_name)}
        ${personal.status ? `<p class="muted">Set ${date(personal.status.status_date)}${hasShelf ? ' · Shared across your shelves' : ''}</p>` : ''}
        ${rating ? '<p class="muted">Delete your rating before changing this title away from Completed.</p>' : ''}
        <button class="button" type="submit">Save status</button>
      </form>
      <form data-form="add-title" data-id="${escape(title.title_id)}" class="form-stack divided">
        <label>Add to shelf<select name="shelf" required>${shelfOptions(personal.shelves)}</select></label><button class="button outline" type="submit">Add title</button>
      </form>
    </section><section class="panel"><h2>Your rating and review</h2><p class="muted">Rating-only entries are private. Every rating contributes to the community average.</p>${review}</section></aside>`;
}

export async function titleDetail(ctx, titleId, params) {
  const encodedId = encodeURIComponent(titleId);
  const [title, personal, reviews] = await Promise.all([
    ctx.api(`/titles/${encodedId}`), ctx.user ? ctx.api(`/me/titles/${encodedId}`) : null,
    ctx.api(`/titles/${encodedId}/reviews?${params}`)
  ]);
  const volumes = title.volumes.length ? `<ul class="detail-list">${title.volumes.map(v => `<li><strong>Volume ${number(v.volume_number)}${v.volume_title ? ` · ${escape(v.volume_title)}` : ''}</strong>
    <span>${v.v_page_count == null ? 'Pages unavailable' : `${number(v.v_page_count)} pages`}${v.v_release_date ? ` · ${date(v.v_release_date)}` : ''}</span></li>`).join('')}</ul>` : '<p class="muted">No volume information available.</p>';
  const creators = title.creators.map(creator => {
    const name = `${creator.c_first_name} ${creator.c_last_name}`;
    return `<li>${creator.creator_bio ? `<details><summary>${escape(name)} · ${escape(creator.role)}</summary><p>${escape(creator.creator_bio)}</p></details>` :
      `<strong>${escape(name)} · ${escape(creator.role)}</strong>`}${creator.pen_name ? `<span>Pen name ${escape(creator.pen_name)}</span>` : ''}</li>`;
  }).join('');
  return `${back('discover', 'Catalogue')}<section class="detail-hero">${cover(title)}<div class="detail-intro">
    <div class="tag-row">${tag(title.title_type)}${title.title_status ? tag(title.title_status, 'quiet') : ''}</div><h1>${escape(title.title_name)}</h1>
    <p>${escape(title.publisher_name)}${title.country ? ` · ${escape(title.country)}` : ''}${title.t_release_year ? ` · ${title.t_release_year}` : ''}</p>
    ${title.series_id ? `<p><a href="${link(`series/${encodeURIComponent(title.series_id)}`)}">${escape(title.series_name)}</a> series</p>` : ''}
    <div class="tag-row">${title.genres.map(g => `<a class="tag outline-tag" title="${escape(g.genre_description)}" href="${link('discover', { genre: g.genre_name })}">${escape(g.genre_name)}</a>`).join('')}</div>
    ${detailStats(title)}</div></section>
    <div class="split"><div class="detail-body">
      ${title.title_description || title.aliases.length ? `<section class="panel"><h2>About the title</h2>${title.title_description ? `<p class="long-text">${escape(title.title_description)}</p>` : ''}
      ${title.aliases.length ? `<h3>Alternate titles</h3><ul class="plain-list">${title.aliases.map(a => `<li>${escape(a.alternative_title)}</li>`).join('')}</ul>` : ''}</section>` : ''}
      ${creators ? `<section class="panel"><h2>Creators</h2><ul class="detail-list">${creators}</ul></section>` : ''}
      <section class="panel"><h2>Recorded volumes</h2>${volumes}<p class="muted">The imported catalogue includes up to two volumes per title.</p></section>
      <section class="panel"><h2>Public reviews</h2><form class="inline-filters" data-form="title-reviews" data-id="${escape(titleId)}">
      ${select('Sort by', 'sort', [['recent', 'Most recent'], ['rating', 'Highest rated']], params.get('sort') || 'recent')}
      ${select('Spoilers', 'scope', [['all', 'All reviews'], ['spoiler-free', 'Spoiler-free']], params.get('scope') || 'all')}
      <button class="button outline" type="submit">Apply</button></form>${reviewList(reviews.reviews)}
      ${pagination(reviews.page, reviews.total, reviews.pageSize, `title/${encodedId}`, Object.fromEntries(params))}</section></div>
      ${personal ? privateTitle(title, personal) : `<aside class="panel detail-aside"><h2>Track this title</h2><p>Sign in to set a reading status, save to a shelf, or leave a private rating.</p>
      <a class="button" href="${link('login', { next: `title/${encodedId}` })}">Sign in</a></aside>`}</div>`;
}

export async function seriesDetail(ctx, seriesId) {
  const series = await ctx.api(`/series/${encodeURIComponent(seriesId)}`);
  const years = series.s_end_year ? `${series.s_start_year}–${series.s_end_year}` : `${series.s_start_year} onward`;
  const duration = series.s_end_year == null ? '' : ` · ${number(series.s_end_year - series.s_start_year)}-year span`;
  return `${back('discover', 'Catalogue')}<section class="banner"><div class="tag-row">${tag('Series')}${series.series_status ? tag(series.series_status, 'quiet') : ''}</div>
    <h1>${escape(series.series_name)}</h1><p>${years}${duration}</p>${series.series_description ? `<p class="long-text">${escape(series.series_description)}</p>` : ''}</section>
    <div class="section-heading"><h2>Titles in this series</h2><span>${number(series.titles.length)} titles · Highest rated first</span></div>
    ${series.titles.length ? titleCards(series.titles) : empty('No titles in this series')}`;
}

export async function shelves(ctx, params) {
  const data = await ctx.api(`/me/shelves?${params}`);
  return `${heading('My Shelves', 'Organize what you’re reading and what you want to read next.', `<a class="button" href="${link('shelves/new')}">Create shelf</a>`)}
    <form class="inline-filters" data-form="own-shelf-search"><label>Search shelves<input type="search" name="q" maxlength="100" value="${escape(params.get('q'))}"></label>
    ${select('Visibility', 'visibility', [['', 'Any visibility'], 'Private', 'Public'], params.get('visibility'))}<button class="button outline" type="submit">Apply</button></form>
    ${data.shelves.length ? shelfCards(data.shelves) : empty('No shelves found', 'Try a different name or visibility filter.')}`;
}

export async function shelfDetail(ctx, shelfId, params) {
  const encoded = encodeURIComponent(shelfId);
  const [shelf, { shelves: allShelves }] = await Promise.all([ctx.api(`/me/shelves/${encoded}?${params}`), ctx.api('/me/shelves')]);
  const otherShelves = allShelves.filter(item => item.collection_id !== shelf.collection_id);
  const rows = shelf.titles.map(title => `<li class="shelf-row"><input type="checkbox" name="title" value="${escape(title.title_id)}" aria-label="Select ${escape(title.title_name)}">
    <a class="row-title" href="${link(`title/${encodeURIComponent(title.title_id)}`)}">${cover(title, true)}<span><strong>${escape(title.title_name)}</strong><small>${escape(title.title_type)} · Added ${date(title.date_added)}</small></span></a>
    ${statusTag(title.status_name)}</li>`).join('');
  const titleList = shelf.titles.length ? `<form data-form="bulk" data-id="${escape(shelfId)}">
    <div class="bulk-bar"><label class="check-label"><input type="checkbox" data-action="toggle-all"> Select all</label><span data-selection-count>0 selected</span>
      ${select('Action', 'action', [['', 'Choose an action'], ...(otherShelves.length ? [['copy', 'Copy to shelf'], ['move', 'Move to shelf']] : []), ['remove', 'Remove from shelf'], ['status', 'Set reading status']])}
      <label data-action-field="target" hidden>Destination<select name="target_id">${shelfOptions(otherShelves)}</select></label>
      <div data-action-field="status" hidden>${statusSelect('', false)}</div><button type="submit" class="button small" disabled>Apply</button></div>
    <ul class="shelf-list">${rows}</ul></form>` : params.has('status') ? empty('No titles with that status') : empty('This shelf is empty', 'Add titles from the catalogue or another shelf.', browseLink);
  return `${back('shelves', 'My Shelves')}
    ${heading(shelf.collection_name, shelf.collection_description || '', `<div class="button-row"><a class="button outline" href="${link(`shelf/${encoded}/edit`)}">Edit shelf</a>
      ${shelf.visibility === 'Public' ? `<a class="button outline" href="${link(`community/shelf/${encoded}`)}">Public view</a>` : ''}</div>`)}
    <div class="tag-row shelf-meta">${tag(shelf.visibility, shelf.visibility === 'Public' ? 'green' : 'quiet')}<span>${number(shelf.titles.length)} ${shelf.titles.length === 1 ? 'title' : 'titles'} · Created ${date(shelf.created_date)}</span></div>
    <form class="inline-filters" data-form="shelf-filter" data-id="${escape(shelfId)}">${select('Filter by reading status', 'status', [['', 'All statuses'], ...statuses], params.get('status'))}
    <button class="button outline" type="submit">Apply</button></form>
    ${titleList}`;
}

export async function editShelf(ctx, shelfId) {
  const shelf = shelfId ? await ctx.api(`/me/shelves/${encodeURIComponent(shelfId)}`) : undefined;
  return `${back(shelfId ? `shelf/${encodeURIComponent(shelfId)}` : 'shelves', shelfId ? 'Back to shelf' : 'My Shelves')}
    ${heading(shelfId ? 'Edit shelf' : 'Create a shelf')}<section class="panel form-panel">${shelfForm(shelf)}
    ${shelf && !shelf.is_history ? `<div class="divided"><button class="button outline danger" type="button" data-action="delete-shelf" data-id="${escape(shelf.collection_id)}">Delete shelf</button></div>` : ''}</section>`;
}

export async function community(ctx, tab, params) {
  const active = ['shelves', 'readers'].includes(tab) ? tab : 'picks';
  const nav = `<nav class="tabs" aria-label="Community sections">${[['picks', 'Community Picks'], ['shelves', 'Public shelves'], ['readers', 'Find readers']].map(([route, label]) => `<a href="${link(`community/${route}`)}"${route === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
  const intro = `${heading('Community', 'See what other readers are collecting.')} ${nav}`;
  if (active === 'readers') {
    const { readers } = await ctx.api(`/community/readers?${params}`);
    const list = readers.map(reader => `<li class="shelf-row"><a class="row-title" href="${link(`profile/${encodeURIComponent(reader.username)}`)}">${avatar(reader)}
      <span><strong>@${escape(reader.username)}</strong><small>${escape(`${reader.first_name} ${reader.last_name}`)}</small></span></a></li>`).join('');
    return `${intro}<form class="single-search" data-form="reader-search" role="search"><label for="reader-query" class="sr-only">Find readers</label>
      <input id="reader-query" name="q" type="search" maxlength="50" placeholder="Search by username" value="${escape(params.get('q'))}"><button class="button" type="submit">Search</button></form>
      ${list ? `<ul class="shelf-list">${list}</ul>` : params.get('q') ? empty('No readers found', 'Try a different username.') : ''}`;
  }
  if (active === 'shelves') {
    const data = await ctx.api(`/community/shelves?${params}`);
    return `${intro}
      <form class="single-search" data-form="public-search" role="search"><label for="public-query" class="sr-only">Search public shelves</label>
      <input id="public-query" name="q" type="search" maxlength="100" placeholder="Search shelf names, titles, or readers" value="${escape(params.get('q'))}"><button class="button" type="submit">Search</button></form>
      ${data.shelves.length ? shelfCards(data.shelves, true) : empty('No public shelves found', 'Try another shelf name, title, or username.')}
      ${pagination(data.page, data.total, data.pageSize, 'community/shelves', Object.fromEntries(params))}`;
  }
  const [data, filters] = await Promise.all([ctx.api(`/community/picks?${params}`), ctx.catalogueOptions()]);
  return `${intro}
    <div class="section-heading"><div><h2>Community Picks</h2><p>Titles with an average above the catalogue-wide rating average, ranked by score.</p></div></div>
    <form class="inline-filters" data-form="picks">
      ${select('Format', 'type', [['', 'All formats'], ...formats], params.get('type'))}
      ${select('Genre', 'genre', [['', 'All genres'], ...filters.genres.map(g => g.genre_name)], params.get('genre'))}
      <label>Minimum ratings<input name="minimum" type="number" min="1" max="10000" value="${data.minimum}" required></label>
      <button class="button" type="submit">Apply filters</button></form>
    ${data.titles.length ? titleCards(data.titles, { ranked: true }) : empty('No picks match these filters', 'Try a different format or genre.')}`;
}

export async function publicShelf(ctx, shelfId) {
  const shelf = await ctx.api(`/community/shelves/${encodeURIComponent(shelfId)}`);
  return `${back('community/shelves', 'Public shelves')}${heading(shelf.collection_name, shelf.collection_description || '')}
    <p class="public-byline">${tag('Public', 'green')} <a href="${link(`profile/${encodeURIComponent(shelf.username)}`)}">@${escape(shelf.username)}</a> · ${number(shelf.titles.length)} ${shelf.titles.length === 1 ? 'title' : 'titles'}</p>
    ${shelf.titles.length ? titleCards(shelf.titles) : empty('This shelf is empty')}`;
}

export async function profile(ctx, username) {
  const user = await ctx.api(`/community/profiles/${encodeURIComponent(username)}`);
  return `${back('community/shelves', 'Community')}
    <section class="profile-banner">${avatar(user)}<div><h1>${escape(`${user.first_name} ${user.last_name}`)}</h1><p>@${escape(user.username)} · Joined ${date(user.join_date)}</p></div></section>
    <div class="section-heading"><h2>Public shelves</h2></div>${user.shelves.length ? shelfCards(user.shelves, true) : empty('No public shelves yet')}
    <div class="section-heading"><h2>Published reviews</h2></div><section class="panel">${reviewList(user.reviews, true)}</section>`;
}

export async function insights(ctx, params) {
  const [data, { persona }] = await Promise.all([ctx.api(`/me/insights?${params}`), ctx.api('/me/persona')]);
  const total = data.statusCounts.reduce((sum, row) => sum + row.count, 0);
  const statusCounts = statuses.map(status => ({ status, count: data.statusCounts.find(row => row.status_name === status)?.count || 0 }));
  const metrics = [['Tracked titles', total], ['Completed', data.completed.titles], ['Recorded volumes', data.completed.volumes], ['Recorded pages', data.completed.pages]];
  const months = data.months.map(row => ({ ...row, label: new Intl.DateTimeFormat('en-CA', { month: 'short', year: 'numeric' }).format(new Date(`${row.month}-01T12:00:00`)) }));
  const years = [...new Set([...(data.year ? [data.year] : []), ...data.years])].sort((a, b) => b - a);
  return `${heading('Reading Insights', `Joined ${date(data.joinDate)}`, `<a class="button outline" href="${link('activity')}">Your activity</a>`)}
    <form class="inline-filters" data-form="insights-filter">${select('Status changed in', 'year', [['', 'All time'], ...years], data.year)}<button class="button outline" type="submit">Apply</button></form>
    <p class="insights-note muted">Totals use each title’s current status and the date it was last changed.</p>
    <dl class="metric-grid">${metrics.map(([label, count]) => `<div><dt>${label}</dt><dd>${number(count)}</dd></div>`).join('')}</dl>
    <div class="insights-grid">
      <section class="panel"><h2>Reading status</h2>${bars(statusCounts, 'status', total, '')}</section>
      <section class="panel persona"><h2>Panel Persona</h2>${persona ? `<strong class="persona-name">${escape(persona.personality_name)}</strong>
        ${persona.persona_description ? `<p>${escape(persona.persona_description)}</p>` : ''}${persona.last_updated ? `<p class="muted">Updated ${date(persona.last_updated)}</p>` : ''}` : '<p>No stored persona yet.</p>'}</section>
      <section class="panel"><h2>Top genres</h2>${bars(data.genres, 'genre_name', Number(data.completed.titles), 'Complete a title to see its genres here.')}</section>
      <section class="panel"><h2>Completed by format</h2>${bars(data.formats, 'title_type', Number(data.completed.titles), 'No completed titles yet.')}</section>
      <section class="panel"><h2>Completions by month</h2><p class="muted">${data.year || 'Last 12 months'}</p>${bars(months, 'label', Math.max(1, ...months.map(row => row.count)), 'No completions in this period.')}</section>
      <section class="panel"><h2>All-time ratings and shelves</h2><ul class="detail-list">
        <li><strong>Private ratings</strong><span>${number(data.ratings.count)}${data.ratings.average_rating == null ? '' : ` · ${escape(data.ratings.average_rating)}/10 average`}</span></li>
        <li><strong>Written reviews</strong><span>${number(data.ratings.reviews)}</span></li>
        <li><strong>Shelves</strong><span>${number(data.shelves.count)} · ${number(data.shelves.public_count)} public</span></li>
      </ul></section>
    </div>`;
}

export async function activity(ctx, params) {
  const data = await ctx.api(`/me/activity?${params}`);
  const tab = params.get('tab') === 'ratings' ? 'ratings' : 'tracked';
  const list = data[tab].map(title => `<li class="shelf-row"><a class="row-title" href="${link(`title/${encodeURIComponent(title.title_id)}`)}">${cover(title, true)}<span>
    <strong>${escape(title.title_name)}</strong><small>${date(title.rating_date || title.status_date)}${title.review_date ? ' · Written review' : ''}${title.contains_spoiler ? ' · Spoilers' : ''}</small></span></a>
    ${tab === 'ratings' ? tag(`${title.rating_value}/10`, 'green') : statusTag(title.status_name)}</li>`).join('');
  return `${back('insights', 'Reading Insights')}${heading('Your activity')}
    <nav class="tabs" aria-label="Activity sections"><a href="${link('activity')}"${tab === 'tracked' ? ' aria-current="page"' : ''}>Tracked titles</a>
    <a href="${link('activity', { tab: 'ratings' })}"${tab === 'ratings' ? ' aria-current="page"' : ''}>Ratings and reviews</a></nav>
    ${tab === 'ratings' ? `<form class="inline-filters" data-form="activity-filter"><label>Search by title<input type="search" name="q" maxlength="150" value="${escape(params.get('q'))}"></label>
      ${select('Show', 'scope', [['all', 'All ratings'], ['reviews', 'Written reviews'], ['spoilers', 'Reviews with spoilers'], ['no-spoilers', 'Spoiler-free reviews']], params.get('scope') || 'all')}
      ${select('Sort by', 'sort', [['date', 'Rating date'], ['review_date', 'Review date'], ['title', 'Title A–Z'], ['rating', 'Highest rated'], ['spoiler', 'Spoilers first']], params.get('sort') || 'date')}
      <button class="button outline" type="submit">Apply</button></form>` : ''}
    ${list ? `<ul class="shelf-list">${list}</ul>` : empty(tab === 'ratings' ? 'No ratings yet' : 'No reading activity yet', '', browseLink)}`;
}

export async function searchHistory(ctx) {
  const { history } = await ctx.api('/me/search-history');
  return `${back('discover', 'Catalogue')}${heading('Search history', 'Your five most recent catalogue searches.', history.length ? '<button class="button outline" data-action="clear-searches" type="button">Clear history</button>' : '')}
    ${history.length ? `<div class="panel history-panel">${historyLinks(history, true)}</div>` : empty('No recent searches', '', browseLink)}`;
}

export function account(ctx) {
  const user = ctx.user;
  return `${heading('Your account', `Signed in as @${user.username}.`, `<a class="button outline" href="${link(`profile/${encodeURIComponent(user.username)}`)}">Public profile</a>`)}
    <section class="panel form-panel"><form class="form-stack" data-form="profile">
      <div class="field-pair"><label>First name<input name="first_name" required maxlength="50" autocomplete="given-name" value="${escape(user.first_name)}"></label>
      <label>Last name<input name="last_name" required maxlength="50" autocomplete="family-name" value="${escape(user.last_name)}"></label></div>
      <label>Email<input name="email" type="email" required maxlength="255" autocomplete="email" value="${escape(user.email)}"></label>
      <label>Avatar URL <span class="optional">Optional</span><input name="avatar" type="url" maxlength="255" value="${escape(user.avatar)}" placeholder="https://"></label>
      <button class="button" type="submit">Save profile</button></form></section>
    <div class="account-links"><a href="${link('history')}">Search history</a><a href="${link('activity')}">Your activity</a><button class="button outline" type="button" data-action="logout">Sign out</button></div>`;
}

export function demoAccount() {
  return `${heading('Demo reader')}
    <section class="panel form-panel"><h2>Your demo activity</h2><p>Try the app as the sample reader. Your shelves, ratings and reviews stay in this browser.</p>
    <div class="account-links"><a href="${link('history')}">Search history</a><a href="${link('activity')}">Reading activity</a>
    <button class="button outline" type="button" data-action="reset-demo">Reset demo</button></div></section>`;
}

export function auth(mode, params) {
  const signup = mode === 'signup';
  const next = params.get('next') || '';
  return `<section class="auth-panel panel"><h1>${signup ? 'Create an account' : 'Sign in'}</h1>
    <form data-form="${mode}" class="form-stack"${signup ? ' novalidate' : ''}><input type="hidden" name="next" value="${escape(next)}">
    ${signup ? `<div class="field-pair"><label>First name<input name="first_name" maxlength="50" autocomplete="given-name" required></label>
      <label>Last name<input name="last_name" maxlength="50" autocomplete="family-name" required></label></div>
      <label>Username<input name="username" minlength="3" maxlength="50" autocomplete="username" required></label>
      <label>Email<input type="email" name="email" maxlength="255" autocomplete="email" required></label>` :
    '<label>Username or email<input name="login" maxlength="255" autocomplete="username" required></label>'}
    <label>Password<input name="password" type="password" minlength="8" maxlength="128" autocomplete="${signup ? 'new-password' : 'current-password'}" required></label>
    <button class="button" type="submit">${signup ? 'Create account' : 'Sign in'}</button></form>
    <p>${signup ? 'Already a reader?' : 'New to PanelPal?'} <a href="${link(signup ? 'login' : 'signup', { next })}">${signup ? 'Sign in' : 'Create an account'}</a></p></section>`;
}
