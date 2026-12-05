import { catalogue, demoReader, exampleRatings, exampleShelves, initialState, publishers, readers, series } from './data.js';

export const demoMode = true;
const storageKey = 'panelpal-static-demo-v1';
const titleById = new Map(catalogue.map(title => [title.title_id, title]));
const genres = [...new Set(catalogue.flatMap(title => title.genres.map(genre => genre.genre_name)))].sort();
const types = [...new Set(catalogue.map(title => title.title_type))];
const statusOptions = ['Plan to Read', 'Reading', 'Completed', 'On Hold', 'Dropped'];
const normalize = value => String(value ?? '').trim().toLowerCase();
const matches = (text, term) => normalize(text).includes(normalize(term));
const titleOrder = (first, second) => first.title_name.localeCompare(second.title_name);
const today = () => new Date().toISOString().slice(0, 10);

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function title(id) {
  return titleById.get(id) || fail(404, 'Demo title not found');
}

function scores(state) {
  return [...exampleRatings, ...Object.entries(state.ratings).map(([title_id, rating]) => ({ ...rating, title_id, username: demoReader.username }))];
}

function average(rows) {
  if (!rows.length) return null;
  return rows.reduce((sum, item) => sum + item.rating_value, 0) / rows.length;
}

function scored(book, ratings) {
  const own = ratings.filter(row => row.title_id === book.title_id);
  return { ...book, rating_count: own.length, average_rating: average(own)?.toFixed(2) ?? null };
}

function scoreOrder(a, b) {
  return (Number(b.average_rating) || 0) - (Number(a.average_rating) || 0) || b.rating_count - a.rating_count || titleOrder(a, b);
}

function page(items, params) {
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const start = (page - 1) * 12;
  return { items: items.slice(start, start + 12), total: items.length, page, pageSize: 12 };
}

function discover(state, params) {
  const term = params.get('q');
  const selected = params.getAll('genre');
  const filters = [['type', 'title_type'], ['publisher', 'publisher_id'], ['year', 't_release_year'], ['status', 'title_status']];
  const results = catalogue.filter(book => {
    const people = book.creators.flatMap(person => [`${person.c_first_name} ${person.c_last_name}`, person.pen_name]);
    const search = [book.title_name, book.series_name, book.publisher_name, ...book.aliases.map(item => item.alternative_title), ...people];
    return search.some(value => matches(value, term))
      && selected.every(genre => book.genres.some(item => normalize(item.genre_name) === normalize(genre)))
      && filters.every(([param, key]) => !params.get(param) || String(book[key]) === params.get(param));
  });
  const sort = params.get('sort');
  const rated = sort === 'rating' ? results.map(book => scored(book, scores(state))).sort(scoreOrder) : results;
  if (sort === 'newest') rated.sort((a, b) => b.t_release_year - a.t_release_year || titleOrder(a, b));
  else if (sort === 'oldest') rated.sort((a, b) => a.t_release_year - b.t_release_year || titleOrder(a, b));
  else if (sort !== 'rating') rated.sort(titleOrder);
  const { items: titles, ...pagination } = page(rated, params);
  return { titles, ...pagination };
}

function reviewRows(state) {
  return scores(state).filter(row => row.review_text).map(row => ({ ...row, title_name: title(row.title_id).title_name }));
}

function shelfDetails(shelf, reading = {}) {
  const titles = Object.entries(shelf.entries).map(([id, date_added]) => ({ ...title(id), ...reading[id], date_added })).sort(titleOrder);
  return { ...shelf, title_count: titles.length, titles };
}

function publicShelves(state) {
  return [...exampleShelves, ...state.shelves.filter(item => item.visibility === 'Public').map(item => ({ ...item, username: demoReader.username }))]
    .map(item => shelfDetails(item)).sort((a, b) => b.created_date.localeCompare(a.created_date));
}

function community(state, path, id, params) {
  const shelves = publicShelves(state);
  if (path === 'shelves') {
    if (id) return shelves.find(item => item.collection_id === id) || fail(404, 'Public shelf not found');
    const term = params.get('q');
    const { items, ...pagination } = page(shelves.filter(item => matches(item.collection_name, term) || matches(item.username, term)
      || item.titles.some(book => matches(book.title_name, term))), params);
    return { shelves: items, ...pagination };
  }
  if (path === 'readers') return { readers: params.get('q') ? readers.filter(reader => matches(reader.username, params.get('q'))) : [] };
  if (path === 'profiles') {
    const reader = readers.find(item => normalize(item.username) === normalize(id)) || fail(404, 'Demo reader not found');
    return { ...reader, shelves: shelves.filter(item => item.username === reader.username), reviews: reviewRows(state).filter(item => item.username === reader.username) };
  }
  const ratings = scores(state);
  const minimum = Number(params.get('minimum') || 2);
  if (!Number.isInteger(minimum) || minimum < 1 || minimum > 10000) fail(400, 'Use a minimum rating count between 1 and 10,000');
  const type = params.get('type');
  const genre = params.get('genre');
  const baseline = average(ratings);
  const titles = catalogue.filter(book => (!type || type === book.title_type) && (!genre || book.genres.some(item => item.genre_name === genre)))
    .map(book => scored(book, ratings)).filter(book => book.rating_count >= minimum && Number(book.average_rating) > baseline).sort(scoreOrder);
  return { titles, minimum };
}

function setStatus(state, id, status) {
  title(id);
  if (status !== null && !statusOptions.includes(status)) fail(400, 'Choose a valid reading status');
  if (status !== 'Completed' && state.ratings[id]) fail(409, 'Remove the rating before changing a completed title to another status');
  if (!status) {
    if (state.shelves.some(item => item.entries[id])) fail(409, 'Remove the title from your shelves before clearing its reading status');
    delete state.reading[id];
    return;
  }
  if (state.reading[id]?.status_name !== status) state.reading[id] = { status_name: status, status_date: today() };
  state.shelves.find(item => item.is_history).entries[id] ||= today();
}

function shelfOptions(body, state, current) {
  const name = String(body.collection_name || '').trim();
  const visibility = body.visibility;
  if (!name || name.length > 100 || !['Private', 'Public'].includes(visibility)) fail(400, 'Enter a shelf name and choose its visibility');
  if (state.shelves.some(item => item !== current && normalize(item.collection_name) === normalize(name))) fail(409, 'You already have a shelf with that name');
  if (current?.is_history && (name !== 'Reading History' || visibility !== 'Private')) fail(400, 'Reading History keeps its name and stays private');
  return { collection_name: name, collection_description: String(body.collection_description || '').trim(), visibility };
}

function shelfRequest(state, id, action, method, params, body) {
  if (!id) {
    if (method === 'POST') {
      const collection_id = `demo-shelf-${state.nextShelf++}`;
      state.shelves.push({ ...shelfOptions(body, state), collection_id, created_date: today(), entries: {} });
      return { collection_id };
    }
    return { shelves: state.shelves.filter(item => matches(item.collection_name, params.get('q'))
      && (!params.get('visibility') || item.visibility === params.get('visibility'))).map(item => shelfDetails(item)) };
  }
  const shelf = state.shelves.find(item => item.collection_id === id) || fail(404, 'Shelf not found');
  if (method === 'GET') {
    const result = shelfDetails(shelf, state.reading);
    if (params.get('status')) result.titles = result.titles.filter(book => book.status_name === params.get('status'));
    return result;
  }
  if (method === 'PATCH') {
    Object.assign(shelf, shelfOptions(body, state, shelf));
    return null;
  }
  if (method === 'DELETE') {
    if (shelf.is_history) fail(400, 'Reading History is your default shelf');
    state.shelves = state.shelves.filter(item => item !== shelf);
    return null;
  }
  const ids = [...new Set(body.title_ids || [])];
  if (!ids.length || ids.length > 100) fail(400, 'Select between 1 and 100 titles');
  if (action === 'titles') {
    let added = 0;
    for (const bookId of ids) {
      title(bookId);
      if (shelf.entries[bookId]) continue;
      if (!state.reading[bookId]) setStatus(state, bookId, 'Plan to Read');
      shelf.entries[bookId] = today();
      added++;
    }
    return { added };
  }
  if (ids.some(bookId => !shelf.entries[bookId])) fail(409, 'The selected titles are no longer all on this shelf');
  const result = { added: 0, removed: 0, updated: 0 };
  const { action: operation } = body;
  if (operation === 'copy' || operation === 'move') {
    const target = state.shelves.find(item => item.collection_id === body.target_id) || fail(404, 'Destination shelf not found');
    if (target === shelf) fail(400, 'Choose a different destination shelf');
    for (const bookId of ids) {
      if (!target.entries[bookId]) {
        target.entries[bookId] = today();
        result.added++;
      }
    }
  }
  if (operation === 'remove' || operation === 'move') {
    for (const bookId of ids) delete shelf.entries[bookId];
    result.removed = ids.length;
  }
  if (operation === 'status') {
    for (const bookId of ids) setStatus(state, bookId, body.status);
    result.updated = ids.length;
  }
  return result;
}

function personalTitle(state, id, action, method, body) {
  title(id);
  const rating = state.ratings[id] || null;
  if (method === 'GET') return { status: state.reading[id] || null, rating,
    shelves: state.shelves.map(item => ({ ...item, has_title: Boolean(item.entries[id]) })) };
  if (action === 'status') setStatus(state, id, body.status);
  if (method === 'DELETE' && action === 'rating') delete state.ratings[id];
  if (method === 'DELETE' && action === 'review' && rating) {
    Object.assign(rating, { review_text: null, review_date: null, contains_spoiler: null, last_modified: null });
  }
  if (method === 'PUT' && action === 'rating') {
    if (state.reading[id]?.status_name !== 'Completed') fail(409, 'Mark this title Completed before rating it');
    const value = body.rating_value;
    if (!Number.isInteger(value) || value < 1 || value > 10) fail(400, 'Choose a rating between 1 and 10');
    const review = body.review_text?.trim() || null;
    if (review && !body.publish_review) fail(400, 'Confirm that you want to publish this written review in the demo');
    const spoiler = review ? Boolean(body.contains_spoiler) : null;
    const edited = rating?.review_text && (review !== rating.review_text || spoiler !== rating.contains_spoiler);
    state.ratings[id] = { rating_value: value, rating_date: rating?.rating_date || today(), review_text: review,
      review_date: review ? rating?.review_date || today() : null, contains_spoiler: spoiler,
      last_modified: review ? (edited ? today() : rating?.last_modified || null) : null };
  }
  return null;
}

function countBy(values, field) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts].map(([name, count]) => ({ [field]: name, count }));
}

function insights(state, params) {
  const tracked = Object.entries(state.reading);
  const year = params.get('year');
  const current = tracked.filter(([, item]) => !year || item.status_date.startsWith(year));
  const completed = current.filter(([, item]) => item.status_name === 'Completed');
  const books = completed.map(([id]) => title(id));
  const volumes = books.flatMap(item => item.volumes);
  const ratings = Object.values(state.ratings);
  const recent = new Date();
  recent.setUTCDate(1);
  recent.setUTCMonth(recent.getUTCMonth() - 11);
  const monthKeys = completed.map(([, item]) => item.status_date.slice(0, 7)).filter(key => year || key >= recent.toISOString().slice(0, 7));
  return {
    year: year ? Number(year) : null, years: [...new Set(tracked.map(([, item]) => Number(item.status_date.slice(0, 4))))], joinDate: demoReader.join_date,
    statusCounts: countBy(current.map(([, item]) => item.status_name), 'status_name'),
    completed: { titles: books.length, volumes: volumes.length, pages: volumes.reduce((sum, volume) => sum + volume.v_page_count, 0) },
    genres: countBy(books.flatMap(item => item.genres.map(genre => genre.genre_name)), 'genre_name').sort((a, b) => b.count - a.count),
    formats: countBy(books.map(item => item.title_type), 'title_type'), months: countBy(monthKeys.sort(), 'month'),
    ratings: { count: ratings.length, reviews: ratings.filter(item => item.review_text).length, average_rating: average(ratings)?.toFixed(2) ?? null },
    shelves: { count: state.shelves.length, public_count: state.shelves.filter(item => item.visibility === 'Public').length }
  };
}

function activity(state, params) {
  const tracked = Object.entries(state.reading).map(([id, status]) => ({ ...title(id), ...status })).sort((a, b) => b.status_date.localeCompare(a.status_date) || titleOrder(a, b));
  const scopes = { reviews: item => Boolean(item.review_text), spoilers: item => Boolean(item.contains_spoiler),
    'no-spoilers': item => Boolean(item.review_text && !item.contains_spoiler) };
  const orders = { title: titleOrder, rating: (a, b) => b.rating_value - a.rating_value, spoiler: (a, b) => Number(b.contains_spoiler) - Number(a.contains_spoiler),
    review_date: (a, b) => (b.review_date || '').localeCompare(a.review_date || '') };
  const filter = scopes[params.get('scope')];
  const order = orders[params.get('sort')] || ((a, b) => b.rating_date.localeCompare(a.rating_date));
  const ratings = Object.entries(state.ratings).map(([id, rating]) => ({ ...title(id), ...rating }))
    .filter(item => matches(item.title_name, params.get('q')) && (!filter || filter(item))).sort((a, b) => order(a, b) || titleOrder(a, b));
  return { tracked, ratings };
}

function searches(state, method, params, body) {
  if (method === 'GET') return { history: state.history };
  if (method === 'DELETE') {
    const at = params.get('at');
    state.history = at ? state.history.filter(row => row.searched_at !== at) : [];
  } else {
    const last = Date.parse(state.history[0]?.searched_at.replace(' ', 'T') + 'Z') || 0;
    const stamp = new Date(Math.max(Date.now(), last + 1)).toISOString().slice(0, 23).replace('T', ' ');
    state.history = [{ search_history_item: body.query, searched_at: stamp }, ...state.history].slice(0, 5);
  }
  return null;
}

export function createDemoApi(storage) {
  let memory = initialState();
  function read() {
    try {
      const saved = storage?.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      storage = null;
    }
    return structuredClone(memory);
  }
  function save(state) {
    memory = state;
    try { storage?.setItem(storageKey, JSON.stringify(state)); } catch { storage = null; }
  }
  return async (path, method = 'GET', body = {}) => {
    const url = new URL(path, 'https://demo.invalid');
    const params = url.searchParams;
    const [section, sub, id, action] = url.pathname.slice(1).split('/').map(decodeURIComponent);
    const state = read();
    if (section === 'demo' && sub === 'reset' && method === 'POST') {
      save(initialState());
      return null;
    }
    if (section === 'session' && !sub) return { user: demoReader };
    if (section === 'catalogue') {
      if (!sub) return discover(state, params);
      return { genres: genres.map(genre_name => ({ genre_name })), publishers, types, titleStatuses: ['Completed', 'Ongoing'],
        years: [...new Set(catalogue.map(item => item.t_release_year))].sort((a, b) => b - a) };
    }
    if (section === 'titles') {
      if (!id) return scored(title(sub), scores(state));
      const order = params.get('sort') === 'rating' ? (a, b) => b.rating_value - a.rating_value : () => 0;
      const rows = reviewRows(state).filter(item => item.title_id === sub && (params.get('scope') !== 'spoiler-free' || !item.contains_spoiler))
        .sort((a, b) => order(a, b) || b.review_date.localeCompare(a.review_date));
      const { items: reviews, ...pagination } = page(rows, params);
      return { reviews, ...pagination };
    }
    if (section === 'series') {
      const entry = series.find(item => item.series_id === sub) || fail(404, 'Series not found');
      return { ...entry, titles: catalogue.filter(book => book.series_id === sub).map(book => scored(book, scores(state))).sort(scoreOrder) };
    }
    if (section === 'community') return community(state, sub, id, params);
    if (section !== 'me') fail(404, 'This action is unavailable in the demo');
    if (sub === 'insights') return insights(state, params);
    if (sub === 'activity') return activity(state, params);
    if (sub === 'persona') return { persona: {
      personality_name: 'The Fantasy Quest Seeker',
      persona_description: 'You look for magic with a cost, friendships forged on the road, and quests that lead to worlds worth getting lost in.',
      last_updated: '2026-12-04'
    } };
    let result;
    if (sub === 'shelves') result = shelfRequest(state, id, action, method, params, body);
    else if (sub === 'titles') result = personalTitle(state, id, action, method, body);
    else if (sub === 'search-history') result = searches(state, method, params, body);
    else fail(404, 'This action is unavailable in the demo');
    if (method !== 'GET') save(state);
    return result;
  };
}

let browserApi;
export function api(...args) {
  if (!browserApi) {
    let storage;
    try { storage = window.localStorage; } catch { storage = null; }
    browserApi = createDemoApi(storage);
  }
  return browserApi(...args);
}
