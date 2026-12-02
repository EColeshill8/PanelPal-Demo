import * as screens from './screens.js';
import { avatar, empty, escape, link, shelfOptions } from './views.js';
import { api, demoMode } from './api.js';

const main = document.querySelector('#main');
const accountNav = document.querySelector('#account-nav');
const notice = document.querySelector('#notice');
let user = null;
let optionsPromise;
let shelvesPromise;
let renderVersion = 0;
let noticeTimeout;

function catalogueOptions() {
  optionsPromise ||= api('/catalogue/options').catch(error => {
    optionsPromise = null;
    throw error;
  });
  return optionsPromise;
}

function announce(message, isError = false) {
  clearTimeout(noticeTimeout);
  notice.textContent = message;
  notice.classList.toggle('error-notice', isError);
  notice.classList.add('visible');
  noticeTimeout = setTimeout(() => notice.classList.remove('visible'), 4400);
}

function renderNav(section) {
  for (const anchor of document.querySelectorAll('[data-section]')) {
    if (anchor.dataset.section === section) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  }
  accountNav.innerHTML = user
    ? `<a class="account-link" href="${link('account')}">${avatar(user)}<span>${demoMode ? 'Demo reader' : escape(user.username)}</span></a>`
    : `<a class="button small pale" href="${link('login')}">Sign in</a>`;
}

async function refreshSession() {
  ({ user } = await api('/session'));
  shelvesPromise = null;
}

function currentRoute() {
  const fragment = location.hash.startsWith('#/') ? location.hash.slice(2) : 'discover';
  const [path, rawQuery = ''] = fragment.split('?');
  const parts = path.split('/').map(decodeURIComponent);
  return { fragment, parts, params: new URLSearchParams(rawQuery) };
}

function viewFor(ctx, parts, params) {
  const [section, sub, id] = parts;
  if (demoMode && ['account', 'login', 'signup'].includes(section)) return screens.demoAccount();
  if (section === 'discover') return screens.discover(ctx, params);
  if (section === 'title' && sub) return screens.titleDetail(ctx, sub, params);
  if (section === 'series' && sub) return screens.seriesDetail(ctx, sub);
  if (section === 'shelves') return sub === 'new' ? screens.editShelf(ctx) : screens.shelves(ctx, params);
  if (section === 'shelf' && sub) return id === 'edit' ? screens.editShelf(ctx, sub) : screens.shelfDetail(ctx, sub, params);
  if (section === 'community') return sub === 'shelf' && id ? screens.publicShelf(ctx, id) : screens.community(ctx, sub, params);
  if (section === 'profile' && sub) return screens.profile(ctx, sub);
  if (section === 'insights') return screens.insights(ctx, params);
  if (section === 'activity') return screens.activity(ctx, params);
  if (section === 'history') return screens.searchHistory(ctx);
  if (section === 'account') return screens.account(ctx);
  if (section === 'login' || section === 'signup') return screens.auth(section, params);
  return empty('Page not found', '', `<a class="button" href="${link('discover')}">Go to the catalogue</a>`);
}

async function render({ preserve = false, focus = false } = {}) {
  const version = ++renderVersion;
  if (!preserve) main.innerHTML = '<p class="loading" role="status">Loading…</p>';
  main.setAttribute('aria-busy', 'true');
  try {
    const { fragment, parts, params } = currentRoute();
    const section = parts[0];
    const primarySection = ({ title: 'discover', series: 'discover', shelf: 'shelves', profile: 'community', activity: 'insights' })[section] || section;
    renderNav(primarySection);
    const needsSession = ['shelves', 'shelf', 'insights', 'activity', 'history', 'account'].includes(section);
    const html = needsSession && !user
      ? empty('Sign in to continue', 'Your shelves, search history, and reading activity are tied to your account.',
        `<a class="button" href="${link('login', { next: fragment })}">Sign in</a> <a class="button outline" href="${link('signup', { next: fragment })}">Create an account</a>`)
      : await viewFor({ api, user, catalogueOptions }, parts, params);
    if (version !== renderVersion) return;
    main.innerHTML = html;
    document.title = `${main.querySelector('h1, h2')?.textContent.replace(/\s+/g, ' ') || 'Catalogue'} · PanelPal`;
    if (focus) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  } catch (error) {
    if (version !== renderVersion) return;
    main.innerHTML = empty(error.status === 404 ? 'Page not found' : 'Couldn’t load this page', error.message,
      `<button class="button outline" type="button" data-action="retry">Try again</button> <a class="button outline" href="${link('discover')}">Go to the catalogue</a>`);
  } finally {
    if (version === renderVersion) main.setAttribute('aria-busy', 'false');
  }
}

function navigate(route) {
  if (location.hash === route) return render({ preserve: true });
  location.hash = route;
}

async function runSearch(query, filters = {}, record = true) {
  const cleaned = query.trim();
  if (cleaned && user && record) await api('/me/search-history', 'POST', { query: cleaned });
  await navigate(link('discover', { ...filters, q: cleaned, browse: 1 }));
}

function catalogueSearch(form, record) {
  const data = new FormData(form);
  const { q, ...filters } = Object.fromEntries(data);
  filters.genre = data.getAll('genre');
  if (filters.sort === 'name') delete filters.sort;
  return runSearch(q, filters, record);
}

function selection() {
  return [...main.querySelectorAll('input[name="title"]:checked')].map(input => input.value);
}

async function updateSelection() {
  const chosen = selection().length;
  const all = main.querySelectorAll('input[name="title"]').length;
  const counter = main.querySelector('[data-selection-count]');
  if (counter) counter.textContent = `${chosen} selected`;
  const selectPage = main.querySelector('[data-action="select-page"]');
  if (selectPage) selectPage.textContent = chosen === all ? 'Clear selection' : 'Select page';
  const bulk = main.querySelector('[data-form="bulk"]');
  if (bulk) {
    const toggle = bulk.querySelector('[data-action="toggle-all"]');
    toggle.checked = chosen === all;
    toggle.indeterminate = chosen > 0 && chosen < all;
    const action = bulk.elements.action.value;
    const targetVisible = action === 'copy' || action === 'move';
    const statusVisible = action === 'status';
    bulk.querySelector('[data-action-field="target"]').hidden = !targetVisible;
    bulk.querySelector('[data-action-field="status"]').hidden = !statusVisible;
    bulk.elements.target_id.required = targetVisible;
    bulk.elements.status.required = statusVisible;
    bulk.querySelector('button[type="submit"]').disabled = !action || !chosen;
  }
  const add = main.querySelector('[data-form="catalogue-add"]');
  if (add) {
    add.hidden = !chosen;
    if (chosen && add.elements.shelf.options.length === 1) {
      shelvesPromise ||= api('/me/shelves').catch(error => {
        shelvesPromise = null;
        throw error;
      });
      const { shelves } = await shelvesPromise;
      if (add.isConnected) add.elements.shelf.innerHTML = shelfOptions(shelves);
    }
  }
}

function setSelection(checked) {
  for (const item of main.querySelectorAll('input[name="title"]')) item.checked = checked;
  return updateSelection();
}

function formError(form, message) {
  let error = form.querySelector('.form-error');
  if (!error) {
    error = document.createElement('p');
    error.className = 'form-error';
    error.setAttribute('role', 'alert');
    form.prepend(error);
  }
  error.textContent = message;
}

function signupError(input, message) {
  const label = input.closest('label');
  let error = label.querySelector('.field-error');
  if (!message) {
    if (error) {
      error.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    return;
  }
  if (!error) {
    error = document.createElement('span');
    error.className = 'field-error';
    error.id = `signup-${input.name}-error`;
    label.append(error);
  }
  error.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', error.id);
}

function validateSignup(form) {
  let firstInvalid;
  for (const input of form.querySelectorAll('input:not([type="hidden"])')) {
    let message = input.validationMessage;
    const value = input.value.trim();
    if (input.name === 'username' && value.includes('@')) {
      message = 'Use a username without @. Put your email in the Email field.';
    } else if (input.name === 'username' && value && !/^[a-z0-9_.-]{3,50}$/i.test(value)) {
      message = 'Use 3 to 50 letters, numbers, periods, underscores or hyphens.';
    }
    signupError(input, message);
    if (message) firstInvalid ||= input;
  }
  firstInvalid?.focus();
  return !firstInvalid;
}

async function saveForm(form, submitter) {
  const kind = form.dataset.form;
  const id = encodeURIComponent(form.dataset.id || '');
  const fields = Object.fromEntries(new FormData(form));
  if (kind === 'search') {
    return catalogueSearch(form, !submitter?.hasAttribute('data-filter-submit'));
  }
  const filters = {
    picks: 'community/picks', 'public-search': 'community/shelves', 'reader-search': 'community/readers',
    'title-reviews': `title/${id}`, 'own-shelf-search': 'shelves', 'shelf-filter': `shelf/${id}`,
    'insights-filter': 'insights', 'activity-filter': 'activity'
  };
  if (kind === 'activity-filter') fields.tab = 'ratings';
  if (filters[kind]) return navigate(link(filters[kind], fields));
  if (kind === 'signup' || kind === 'login') {
    const { next, ...credentials } = fields;
    await api(`/session/${kind}`, 'POST', credentials);
    await refreshSession();
    announce(kind === 'signup' ? 'Your account is ready' : 'Signed in');
    return navigate(next && !next.startsWith('/') ? `#/${next}` : link(kind === 'signup' ? 'shelves' : 'discover'));
  }
  if (kind === 'create-shelf' || kind === 'edit-shelf') {
    const created = await api(kind === 'create-shelf' ? '/me/shelves' : `/me/shelves/${id}`, kind === 'create-shelf' ? 'POST' : 'PATCH', fields);
    shelvesPromise = null;
    announce(kind === 'create-shelf' ? 'Shelf created' : 'Shelf updated');
    return navigate(link(`shelf/${created ? encodeURIComponent(created.collection_id) : id}`));
  }
  if (kind === 'add-title' || kind === 'catalogue-add') {
    const title_ids = kind === 'add-title' ? [form.dataset.id] : selection();
    const result = await api(`/me/shelves/${encodeURIComponent(fields.shelf)}/titles`, 'POST', { title_ids });
    announce(result.added ? `${result.added} ${result.added === 1 ? 'title' : 'titles'} added to shelf` : 'These titles are already on the shelf');
  }
  if (kind === 'bulk') {
    const { added, removed, updated } = await api(`/me/shelves/${id}/bulk`, 'POST', { ...fields, title_ids: selection() });
    if (fields.action === 'copy') announce(added ? `${added} ${added === 1 ? 'title' : 'titles'} copied` : 'These titles are already on the destination shelf');
    if (fields.action === 'move') announce(`${removed} ${removed === 1 ? 'title' : 'titles'} moved`);
    if (fields.action === 'remove') announce(`${removed} ${removed === 1 ? 'title' : 'titles'} removed from shelf`);
    if (fields.action === 'status') announce(`Reading status saved for ${updated} ${updated === 1 ? 'title' : 'titles'}`);
  }
  if (kind === 'status') {
    await api(`/me/titles/${id}/status`, 'PUT', { status: fields.status || null });
    announce('Reading status saved');
  }
  if (kind === 'rating') {
    await api(`/me/titles/${id}/rating`, 'PUT', { rating_value: Number(fields.rating_value), review_text: fields.review_text,
      contains_spoiler: Boolean(fields.contains_spoiler), publish_review: Boolean(fields.publish_review) });
    announce(fields.review_text.trim() ? 'Rating saved and review published' : 'Private rating saved');
  }
  if (kind === 'profile') {
    await api('/me/profile', 'PATCH', fields);
    await refreshSession();
    announce('Profile saved');
  }
  return render({ preserve: true });
}

const clicks = {
  retry: () => render(),
  'reset-demo': async () => {
    if (!window.confirm('Reset the demo? This clears the changes made in this browser.')) return;
    await api('/demo/reset', 'POST', {});
    shelvesPromise = null;
    announce('Demo reset');
    return navigate(link('discover'));
  },
  'select-page': () => setSelection(selection().length !== main.querySelectorAll('input[name="title"]').length),
  'run-search': button => runSearch(button.dataset.query),
  'delete-search': async button => {
    await api(`/me/search-history?${new URLSearchParams({ at: button.dataset.at })}`, 'DELETE');
    announce('Search removed');
    return render({ preserve: true });
  },
  'clear-searches': async () => {
    if (!window.confirm('Clear your five most recent searches?')) return;
    await api('/me/search-history', 'DELETE');
    announce('Search history cleared');
    return render({ preserve: true });
  },
  'delete-shelf': async button => {
    if (!window.confirm('Delete this shelf and its title list?')) return;
    await api(`/me/shelves/${encodeURIComponent(button.dataset.id)}`, 'DELETE');
    shelvesPromise = null;
    announce('Shelf deleted');
    return navigate(link('shelves'));
  },
  'delete-rating': async button => {
    if (!window.confirm('Delete your rating and any written review for this title?')) return;
    await api(`/me/titles/${encodeURIComponent(button.dataset.id)}/rating`, 'DELETE');
    announce('Rating deleted');
    return render({ preserve: true });
  },
  'delete-review': async button => {
    if (!window.confirm('Remove your public review and keep the rating?')) return;
    await api(`/me/titles/${encodeURIComponent(button.dataset.id)}/review`, 'DELETE');
    announce('Review removed. Your rating was kept.');
    return render({ preserve: true });
  },
  logout: async () => {
    await api('/session/logout', 'POST', {});
    await refreshSession();
    announce('Signed out');
    return navigate(link('discover'));
  }
};

document.addEventListener('submit', async event => {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  if (form.dataset.saving) return;
  form.querySelector('.form-error')?.remove();
  const signup = form.dataset.form === 'signup';
  if (signup && !validateSignup(form)) return;
  form.dataset.saving = 'true';
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    await saveForm(form, event.submitter);
  } catch (error) {
    const input = signup && error.field ? form.elements.namedItem(error.field) : null;
    if (input instanceof HTMLInputElement) {
      signupError(input, error.message);
      input.focus();
    } else {
      formError(form, error.message);
      announce(error.message, true);
    }
  } finally {
    delete form.dataset.saving;
    if (button) button.disabled = false;
  }
});

document.addEventListener('input', event => {
  if (event.target.matches('[data-form="signup"] input[aria-invalid="true"]')) signupError(event.target, '');
});

document.addEventListener('click', async event => {
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    main.focus();
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button || !clicks[button.dataset.action] || button.disabled) return;
  button.disabled = true;
  try {
    await clicks[button.dataset.action](button);
  } catch (error) {
    announce(error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.addEventListener('change', async event => {
  try {
    if (event.target.matches('[data-action="toggle-all"]')) await setSelection(event.target.checked);
    else if (event.target.matches('input[name="title"], [data-form="bulk"] select[name="action"]')) await updateSelection();
    else if (event.target.matches('.filters select')) await catalogueSearch(event.target.form, false);
  } catch (error) {
    announce(error.message, true);
  }
});

window.addEventListener('hashchange', () => render({ focus: true }));
try {
  await refreshSession();
} catch (error) {
  announce(error.message, true);
}
await render();
