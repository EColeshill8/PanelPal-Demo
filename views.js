export const statuses = ['Plan to Read', 'Reading', 'Completed', 'On Hold', 'Dropped'];
export const formats = ['Comic', 'Manga', 'Manhwa', 'Manhua'];

export function escape(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

export function link(page, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const entry of [value].flat()) {
      if (entry !== '' && entry != null) query.append(key, entry);
    }
  }
  return `#/${page}${query.size ? `?${query}` : ''}`;
}

export function options(values, selected) {
  return values.map(item => {
    const [value, label] = Array.isArray(item) ? item : [item, item];
    return `<option value="${escape(value)}"${String(value) === String(selected) ? ' selected' : ''}>${escape(label)}</option>`;
  }).join('');
}

export function date(value) {
  if (!value) return '—';
  const parsed = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? escape(value) : new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium' }).format(parsed);
}

export function number(value) {
  return new Intl.NumberFormat('en-CA').format(Number(value) || 0);
}

export function empty(title, message = '', action = '') {
  return `<div class="empty"><span class="empty-mark" aria-hidden="true"></span><h2>${escape(title)}</h2>
    ${message ? `<p>${escape(message)}</p>` : ''}${action}</div>`;
}

export function heading(title, description = '', action = '') {
  return `<div class="page-heading"><div><h1>${escape(title)}</h1>${description ? `<p>${escape(description)}</p>` : ''}</div>${action}</div>`;
}

export function tag(text, kind = '') {
  return `<span class="tag ${escape(kind)}">${escape(text)}</span>`;
}

export function statusTag(status) {
  return tag(status || 'Untracked', status === 'Completed' ? 'green' : 'quiet');
}

export function cover(title, compact = false) {
  const hash = [...title.title_id.toLowerCase()].reduce((sum, char) => (31 * sum + char.charCodeAt(0)) >>> 0, 0);
  const words = title.title_name.trim().split(/\s+/);
  const initials = (words.length > 1 ? `${[...words[0]][0]}${[...words[1]][0]}` : [...words[0]].slice(0, 2).join('')).toUpperCase();
  return `<div class="cover theme-${hash % 8} pattern-${Math.floor(hash / 8) % 4}${compact ? ' compact-cover' : ''}" aria-hidden="true">
    <span class="cover-type">${escape(title.title_type)}</span><span class="cover-letter">${escape(initials)}</span><span class="cover-line"></span></div>`;
}

export function titleCards(titles, { selectable = false, ranked = false } = {}) {
  return `<div class="title-grid">${titles.map((title, i) => `<article class="title-card">
    ${selectable ? `<label class="select-title"><input type="checkbox" name="title" value="${escape(title.title_id)}" aria-label="Select ${escape(title.title_name)}"></label>` : ''}
    <a class="title-card-link" href="${link(`title/${encodeURIComponent(title.title_id)}`)}">
      ${cover(title)}
      <div class="title-card-info">
        <p class="title-kicker">${ranked ? `#${i + 1} · ` : ''}${escape(title.title_type)}${title.t_release_year ? ` · ${escape(title.t_release_year)}` : ''}</p>
        <h3>${escape(title.title_name)}</h3>
        ${title.average_rating != null ? `<p class="score">${escape(title.average_rating)}/10 · ${number(title.rating_count)} ${title.rating_count === 1 ? 'rating' : 'ratings'}</p>` : ''}
      </div>
    </a>
  </article>`).join('')}</div>`;
}

export function shelfCards(shelves, isPublic = false) {
  return `<div class="shelf-grid">${shelves.map(shelf => {
    const route = `${isPublic ? 'community/shelf' : 'shelf'}/${encodeURIComponent(shelf.collection_id)}`;
    return `<article class="shelf-card">
      <div class="shelf-card-top"><span class="shelf-mark" aria-hidden="true"></span>${tag(isPublic ? 'Public' : shelf.visibility, isPublic || shelf.visibility === 'Public' ? 'green' : 'quiet')}</div>
      <h2><a href="${link(route)}">${escape(shelf.collection_name)}</a></h2>
      ${shelf.collection_description ? `<p>${escape(shelf.collection_description)}</p>` : ''}
      <div class="shelf-card-foot">${number(shelf.title_count)} ${shelf.title_count === 1 ? 'title' : 'titles'}${isPublic ? ` <span aria-hidden="true">·</span> <a href="${link(`profile/${encodeURIComponent(shelf.username)}`)}">@${escape(shelf.username)}</a>` : ''}</div>
    </article>`;
  }).join('')}</div>`;
}

export function pagination(page, total, pageSize, route, params) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 && page === 1) return '';
  return `<nav class="pagination" aria-label="Results pages">
    ${page > 1 ? `<a class="button outline small" href="${link(route, { ...params, page: page - 1 })}">Previous</a>` : '<span></span>'}
    <span>Page ${number(page)} of ${number(last)}</span>
    ${page < last ? `<a class="button outline small" href="${link(route, { ...params, page: page + 1 })}">Next</a>` : '<span></span>'}</nav>`;
}

export function shelfForm(shelf = {}) {
  const history = shelf.is_history;
  return `<form class="form-stack" data-form="${shelf.collection_id ? 'edit-shelf' : 'create-shelf'}" data-id="${escape(shelf.collection_id)}">
    <label>Shelf name<input name="collection_name" required maxlength="100" value="${escape(shelf.collection_name)}" ${history ? 'readonly' : ''}></label>
    <label>Description <span class="optional">Optional</span><textarea name="collection_description" rows="3" maxlength="2000">${escape(shelf.collection_description)}</textarea></label>
    ${history ? '<input type="hidden" name="visibility" value="Private"><p class="muted">Reading History is your private default shelf.</p>' :
    `<label>Visibility<select name="visibility">${options(['Private', 'Public'], shelf.visibility || 'Private')}</select></label>`}
    <button class="button" type="submit">${shelf.collection_id ? 'Save changes' : 'Create shelf'}</button>
  </form>`;
}

export function shelfOptions(shelves, defaultText = 'Choose a shelf') {
  return options([['', defaultText], ...shelves.map(shelf => [shelf.collection_id, `${shelf.collection_name}${shelf.has_title ? ' (already added)' : ''}`])]);
}

export function avatar(user) {
  const initials = `${[...(user.first_name || user.username)][0]}${[...(user.last_name || '')][0] || ''}`.toUpperCase();
  const url = URL.canParse(user.avatar || '') && new URL(user.avatar);
  const photo = url && url.protocol === 'https:' && !url.username && !url.password;
  return `<span class="avatar" aria-hidden="true"><span>${escape(initials)}</span>${photo ? `<img src="${escape(url.href)}" alt="" referrerpolicy="no-referrer">` : ''}</span>`;
}

export function bars(entries, nameKey, total, message) {
  if (!entries.length) return `<p class="muted">${escape(message)}</p>`;
  return `<ul class="bars">${entries.map(row => `<li><div><span>${escape(row[nameKey])}</span><strong>${number(row.count)}</strong></div>
    <meter min="0" max="${Math.max(total, 1)}" value="${Number(row.count)}" aria-label="${escape(row[nameKey])}"></meter></li>`).join('')}</ul>`;
}

export function reviewList(reviews, showTitle = false) {
  if (!reviews.length) return '<p class="muted">No written reviews to show.</p>';
  return `<ul class="review-list">${reviews.map(review => `<li>
    <div class="review-meta"><a href="${showTitle ? link(`title/${encodeURIComponent(review.title_id)}`) : link(`profile/${encodeURIComponent(review.username)}`)}">${escape(showTitle ? review.title_name : `@${review.username}`)}</a>
    ${tag(`${review.rating_value}/10`, 'green')}<span>${date(review.review_date)}</span></div>
    ${review.contains_spoiler ? `<details><summary>Reveal spoiler review</summary><p class="long-text">${escape(review.review_text)}</p></details>` :
      `<p class="long-text">${escape(review.review_text)}</p>`}</li>`).join('')}</ul>`;
}
