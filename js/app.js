// ── DOM refs ────────────────────────────────────────────────────────────
const pages      = { list: qs('#page-list'), detail: qs('#page-detail'), form: qs('#page-form') };
const herbGrid   = qs('#herb-grid');
const emptyState = qs('#empty-state');
const searchIn   = qs('#search-input');
const pageTitle  = qs('#page-title');
const btnBack    = qs('#btn-back');
const btnAdd     = qs('#btn-add');
const btnSave    = qs('#btn-save');
const btnEdit    = qs('#btn-edit');
const btnDelete  = qs('#btn-delete');
const herbForm   = qs('#herb-form');
const photoInput = qs('#photo-input');
const photoPrev  = qs('#photo-previews');
const detailPhotos = qs('#detail-photos');
const detailBody = qs('#detail-body');
const toast      = qs('#toast');

function qs(sel) { return document.querySelector(sel); }

// ── State ────────────────────────────────────────────────────────────────
let herbs      = [];   // all herbs cached in memory
let filteredHerbs = [];
let currentId  = null; // herb being viewed/edited
let editMode   = false;

// ── Router ───────────────────────────────────────────────────────────────
function showPage(name, title) {
  Object.values(pages).forEach((p) => p.classList.remove('active'));
  pages[name].classList.add('active');
  pageTitle.textContent = title || 'Herb Catalog';
  btnBack.classList.toggle('hidden', name === 'list');
  btnAdd.classList.toggle('hidden', name !== 'list');
  window.scrollTo(0, 0);
}

// ── Toast ────────────────────────────────────────────────────────────────
let _toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.remove('hidden', 'fade');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => {
    toast.classList.add('fade');
    setTimeout(() => toast.classList.add('hidden'), 400);
  }, 2200);
}

// ── List page ─────────────────────────────────────────────────────────────
function renderList(list) {
  herbGrid.innerHTML = '';
  const show = list ?? filteredHerbs;
  emptyState.classList.toggle('hidden', show.length > 0 || searchIn.value);

  show.forEach((h) => {
    const card = document.createElement('div');
    card.className = 'herb-card';
    card.dataset.id = h.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    const imgEl = h.photos && h.photos.length
      ? `<img src="${h.photos[0].dataUrl}" alt="${esc(h.name)}" class="herb-card__img" loading="lazy" />`
      : `<div class="herb-card__img placeholder">🌿</div>`;

    const tagsHtml = (h.tags || []).slice(0, 3)
      .map((t) => `<span class="tag">${esc(t)}</span>`).join('');

    card.innerHTML = `
      ${imgEl}
      <div class="herb-card__body">
        <div class="herb-card__name">${esc(h.name)}</div>
        ${h.latin ? `<div class="herb-card__latin">${esc(h.latin)}</div>` : ''}
        ${tagsHtml ? `<div class="herb-card__tags">${tagsHtml}</div>` : ''}
      </div>`;

    card.addEventListener('click', () => openDetail(h.id));
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openDetail(h.id); });
    herbGrid.appendChild(card);
  });
}

function applySearch(q) {
  const lower = q.toLowerCase().trim();
  if (!lower) { filteredHerbs = [...herbs]; }
  else {
    filteredHerbs = herbs.filter((h) =>
      h.name?.toLowerCase().includes(lower) ||
      h.latin?.toLowerCase().includes(lower) ||
      (h.tags || []).some((t) => t.toLowerCase().includes(lower))
    );
  }
  renderList();
}

// ── Detail page ───────────────────────────────────────────────────────────
async function openDetail(id) {
  const h = await HerbDB.get(id);
  if (!h) return;
  currentId = id;

  // Photos
  detailPhotos.innerHTML = '';
  (h.photos || []).forEach((p) => {
    const img = document.createElement('img');
    img.src = p.dataUrl;
    img.alt = esc(h.name);
    detailPhotos.appendChild(img);
  });

  // Body
  detailBody.innerHTML = `
    <p class="detail-name">${esc(h.name)}</p>
    ${h.latin   ? `<p class="detail-latin">${esc(h.latin)}</p>` : ''}
    ${h.family  ? `<p style="color:var(--text-muted);font-size:.85rem;margin-bottom:10px">${esc(h.family)}</p>` : ''}
    ${(h.tags||[]).length ? `<div class="detail-tags">${h.tags.map((t)=>`<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}

    ${section('How to recognize it', [
      h.recognition && `<p class="value">${esc(h.recognition)}</p>`,
      h.season   && row('Season', h.season),
      h.habitat  && row('Habitat', h.habitat),
    ])}
    ${section('Properties', [h.properties && `<p class="value">${esc(h.properties)}</p>`])}
    ${section('Uses',       [h.uses        && `<p class="value">${esc(h.uses)}</p>`])}
    ${h.cautions ? `
      <div class="detail-section">
        <h2>Cautions / lookalikes</h2>
        <div class="caution-box">${esc(h.cautions)}</div>
      </div>` : ''}
    ${section('Where found', [
      h.location && row('Location', h.location),
      h.date     && row('Date', formatDate(h.date)),
      h.notes    && `<p class="value" style="margin-top:4px">${esc(h.notes)}</p>`,
    ])}`;

  showPage('detail', h.name);
}

function section(title, parts) {
  const inner = parts.filter(Boolean).join('');
  if (!inner) return '';
  return `<div class="detail-section"><h2>${title}</h2>${inner}</div>`;
}
function row(label, val) {
  return `<p class="value"><strong>${label}:</strong> ${esc(val)}</p>`;
}
function formatDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

// ── Form page ─────────────────────────────────────────────────────────────
function openForm(herb = null) {
  editMode = !!herb;
  herbForm.reset();
  Photos.reset();
  photoPrev.innerHTML = '';

  if (herb) {
    qs('#f-name').value        = herb.name        || '';
    qs('#f-latin').value       = herb.latin       || '';
    qs('#f-family').value      = herb.family      || '';
    qs('#f-tags').value        = (herb.tags || []).join(', ');
    qs('#f-recognition').value = herb.recognition || '';
    qs('#f-season').value      = herb.season      || '';
    qs('#f-habitat').value     = herb.habitat     || '';
    qs('#f-properties').value  = herb.properties  || '';
    qs('#f-uses').value        = herb.uses        || '';
    qs('#f-cautions').value    = herb.cautions    || '';
    qs('#f-location').value    = herb.location    || '';
    qs('#f-date').value        = herb.date        || '';
    qs('#f-notes').value       = herb.notes       || '';
    Photos.load(herb.photos || []);
    Photos.renderPreviews(photoPrev, null);
  }

  showPage('form', editMode ? 'Edit herb' : 'New herb');
}

// ── Save ──────────────────────────────────────────────────────────────────
herbForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nameEl = qs('#f-name');
  if (!nameEl.value.trim()) {
    nameEl.classList.add('invalid');
    nameEl.focus();
    return;
  }
  nameEl.classList.remove('invalid');
  btnSave.disabled = true;

  const tags = qs('#f-tags').value
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const herb = {
    ...(editMode && currentId ? { id: currentId } : {}),
    name:        nameEl.value.trim(),
    latin:       qs('#f-latin').value.trim(),
    family:      qs('#f-family').value.trim(),
    tags,
    recognition: qs('#f-recognition').value.trim(),
    season:      qs('#f-season').value.trim(),
    habitat:     qs('#f-habitat').value.trim(),
    properties:  qs('#f-properties').value.trim(),
    uses:        qs('#f-uses').value.trim(),
    cautions:    qs('#f-cautions').value.trim(),
    location:    qs('#f-location').value.trim(),
    date:        qs('#f-date').value,
    notes:       qs('#f-notes').value.trim(),
    photos:      Photos.get(),
    updatedAt:   Date.now(),
    createdAt:   editMode ? (herbs.find((h) => h.id === currentId)?.createdAt || Date.now()) : Date.now(),
  };

  try {
    const saved = await HerbDB.save(herb);
    await refreshHerbs();
    currentId = saved.id;
    showToast(editMode ? 'Herb updated!' : 'Herb saved!');
    await openDetail(saved.id);
  } catch (err) {
    console.error(err);
    showToast('Error saving. Please try again.');
  } finally {
    btnSave.disabled = false;
  }
});

// ── Delete ────────────────────────────────────────────────────────────────
btnDelete.addEventListener('click', async () => {
  if (!currentId) return;
  if (!confirm('Delete this herb? This cannot be undone.')) return;
  await HerbDB.delete(currentId);
  await refreshHerbs();
  currentId = null;
  showToast('Herb deleted.');
  goBack();
});

// ── Navigation ────────────────────────────────────────────────────────────
btnBack.addEventListener('click', goBack);
btnAdd.addEventListener('click',  () => openForm());
btnEdit.addEventListener('click', async () => {
  const h = await HerbDB.get(currentId);
  if (h) openForm(h);
});

function goBack() {
  const active = document.querySelector('.page.active');
  if (active === pages.form && editMode) {
    openDetail(currentId);
  } else {
    showPage('list', 'Herb Catalog');
    renderList();
  }
}

// ── Photo input ───────────────────────────────────────────────────────────
photoInput.addEventListener('change', async () => {
  if (!photoInput.files.length) return;
  await Photos.addFiles(Array.from(photoInput.files), photoPrev, null);
  photoInput.value = '';
});

// ── Search ────────────────────────────────────────────────────────────────
searchIn.addEventListener('input', () => applySearch(searchIn.value));

// ── Helpers ───────────────────────────────────────────────────────────────
function esc(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function refreshHerbs() {
  herbs = await HerbDB.getAll();
  herbs.sort((a, b) => a.name.localeCompare(b.name));
  filteredHerbs = [...herbs];
}

// ── Boot ──────────────────────────────────────────────────────────────────
(async () => {
  await refreshHerbs();
  renderList();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(console.warn);
  }
})();
