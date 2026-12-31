'use strict';

const icons = {
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  music: '<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  library: '<path d="M4 5h4v14H4zM10 5h4v14h-4zM16 6l3-1 3 13-3 1z"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8m-8 4h5"/>',
  heart: '<path d="M20.8 8.7c0 4.5-8.8 9.9-8.8 9.9S3.2 13.2 3.2 8.7a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  edit: '<path d="m13.5 6.5 4 4M5 19l4.5-.9 10-10a2.8 2.8 0 0 0-4-4l-10 10z"/>',
  play: '<path d="M8 5.5v13L19 12z" fill="currentColor" stroke-width="1.2"/>',
  pause: '<path d="M9 6v12m6-12v12" stroke-width="2.6"/>',
  metronome: '<path d="M6 21h12a1 1 0 0 0 1-1.25L14.5 4h-5L5 19.75A1 1 0 0 0 6 21ZM8 17h8m-4 0 7-10"/>',
  scroll: '<rect x="6" y="3" width="12" height="18" rx="5"/><path d="M12 7v4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  columns: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14m6-14v14"/>',
  'chevron-up': '<path d="m6 15 6-6 6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16M6.5 8h4m-4 4h4m-4 4h4"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  collapse: '<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
  cloud: '<path d="M7 16h10a4 4 0 0 0 .4-8 5.4 5.4 0 0 0-10.1.9A3.6 3.6 0 0 0 7 16Z"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4m-11 5v4h14v-4"/>',
  upload: '<path d="M12 15V3m-4 4 4-4 4 4m-11 9v4h14v-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>'
};

const find = id => document.getElementById(id);
const mobileLayout = window.matchMedia('(max-width: 680px)');
const shell = {
  songs: find('songs'), folders: find('folders'), library: find('library'), search: find('search'),
  player: find('player'), chart: find('chart'), beats: find('beats'), tempo: find('tempo'),
  meter: find('meter'), speed: find('speed'), songForm: find('song-form'), folderForm: find('folder-form'),
  songDialog: find('song-dialog'), folderDialog: find('folder-dialog'), confirmDialog: find('confirm-dialog')
};
const starter = {
  songs: Music.demoSongs, folders: Music.demoFolders, activeId: Music.demoSongs[0].id,
  font: 16, speed: 3, showDegrees: false, practice: {}
};
let state = Library.normalize(starter);
const allLibraries = '*';
let libraryScope = allLibraries;
let readingId = null;
let stage = false;
let stageDraft = [];
let stageDraftLibrary = null;
let collection = 'all';
let editingSong = null;
let editorDirty = false;
let editingFolder = null;
let quickPlaylistSongId = null;
let playlistAddId = null;
let playlistAddDraft = [];
let editingLibrary = null;
let coverDraft = '';
let coverRevision = 0;
let editingVideo = null;
let mountedVideo = '';
let folderOrder = [];
let splitIds = [];
let splitDraft = [];
let deletion = null;
let toastTimer;
let driveOpen = false;
let leaving = false;

const sync = Library.synchronize({
  current: () => state,
  replace: remote => {
    stopPractice();
    state = remote;
    if (libraryScope !== allLibraries && !state.libraries.some(library => library.id === libraryScope && library.id !== 'principal')) libraryScope = allLibraries;
    if (collection !== 'all' && collection !== 'favorites' && !libraryPlaylists().some(folder => folder.id === collection)) {
      collection = 'all';
    }
    if (readingId && !activeSong()) setReadingSong(null);
    leaveSplit();
    updateSpeed();
    renderLibrary();
    renderPlayer();
  },
  status: showSyncStatus
});

function saveLibrary() {
  sync.change();
}

const syncLabels = {
  connecting: ['Conectando…', 'Conferindo seu acervo no Google Drive.'],
  writing: ['Salvando…', 'Enviando as alterações para o Google Drive.'],
  ready: ['Drive conectado', 'O arquivo do acervo será criado quando você fizer a primeira alteração.'],
  saved: ['Salvo no Drive', 'O acervo no Google Drive está atualizado.'],
  local: ['Alterações pendentes', 'Tente sincronizar novamente ou baixe uma cópia.'],
  offline: ['Modo offline', 'Use as cifras neste aparelho. O Drive será sincronizado quando a conexão voltar.'],
  expired: ['Reconecte o Drive', 'Reconecte sua conta para enviar alterações pendentes.'],
  conflict: ['Revisar versões', 'O Drive e esta aba têm versões diferentes. Ao salvar a versão atual, a versão anterior será copiada primeiro.']
};

function showSyncStatus(type, detail) {
  const [label, description] = syncLabels[type];
  find('sync-status').textContent = label;
  const saveButton = find('save-now');
  saveButton.dataset.saveState = type;
  saveButton.setAttribute('aria-busy', String(type === 'writing' || type === 'connecting'));
  saveButton.title = (type === 'offline' ? 'Salvar neste aparelho — ' : 'Salvar alterações no Google Drive — ') + label;
  find('save-now-label').textContent = type === 'writing' ? 'Salvando…' : type === 'expired' ? 'Reconectar' : 'Salvar';
  find('save-now-feedback').textContent = type === 'saved' ? 'Salvo no Drive' : type === 'writing' ? 'Salvando…' : type === 'conflict' ? 'Versões diferentes' : type === 'expired' ? 'Reconectar' : type === 'local' ? 'Pendente' : type === 'offline' ? 'Offline · neste aparelho' : '';
  find('save-now-feedback').dataset.state = type;
  find('open-data').dataset.sync = type;
  find('sync-description').textContent = detail || description;
  find('retry-sync').hidden = type !== 'local' || !navigator.onLine;
  find('google-reconnect').hidden = !navigator.onLine || (type !== 'expired' && type !== 'local');
  find('use-account').hidden = type !== 'conflict';
  find('save-current-version').hidden = type !== 'conflict';
  const link = find('google-file');
  const fileUrl = GoogleDrive.openFile();
  link.hidden = !fileUrl;
  if (fileUrl) link.href = fileUrl;
  if (!driveOpen) find('google-login-status').textContent = detail || description;
}

function notify(message) {
  const toast = find('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function setIcon(node, name) {
  node.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + icons[name] + '</svg>';
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  if (tag === 'button') node.type = 'button';
  return node;
}

function icon(name, className) {
  const node = element('span', className);
  node.dataset.icon = name;
  setIcon(node, name);
  return node;
}

function initEditorResize() {
  const grip = find('editor-resize');
  const panes = find('editor-panes');
  const key = 'pasta-musical-editor-width';
  let share = 50;
  try {
    const saved = Number(localStorage.getItem(key));
    if (saved >= 25 && saved <= 75) share = saved;
  } catch {}
  function apply(value, persist = false) {
    share = Math.min(75, Math.max(25, value));
    panes.style.setProperty('--editor-left', share + '%');
    grip.setAttribute('aria-valuenow', String(Math.round(share)));
    if (persist) try { localStorage.setItem(key, String(share)); } catch {}
  }
  let drag = null;
  grip.addEventListener('pointerdown', event => {
    if (event.button !== 0 || window.innerWidth <= 780) return;
    event.preventDefault();
    grip.focus();
    drag = { id: event.pointerId, x: event.clientX, share, width: Math.max(1, panes.clientWidth - 14) };
    grip.setPointerCapture(event.pointerId);
  });
  grip.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) apply(drag.share + (event.clientX - drag.x) * 100 / drag.width);
  });
  const finish = event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
    apply(share, true);
  };
  for (const type of ['pointerup','pointercancel','lostpointercapture']) grip.addEventListener(type, finish);
  grip.addEventListener('dblclick', () => apply(50, true));
  grip.addEventListener('keydown', event => {
    const value = ({ ArrowLeft: share - 2, ArrowRight: share + 2, Home: 25, End: 75 })[event.key];
    if (value === undefined) return;
    event.preventDefault();
    apply(value, true);
  });
  apply(share);
}
function initLibraryResize() {
  const grip = find('library-resize');
  const key = 'pasta-musical-sidebar-width';
  const root = document.documentElement;
  const min = 180;
  const limit = () => Math.max(min, Math.min(480, Math.floor(window.innerWidth * .45), window.innerWidth - 350));
  const clamp = value => Math.round(Math.min(limit(), Math.max(min, value)));
  const width = () => shell.library.getBoundingClientRect().width || 244;
  let drag = null;
  const updateAria = () => {
    grip.setAttribute('aria-valuemax', String(limit()));
    grip.setAttribute('aria-valuenow', String(clamp(width())));
  };
  const setWidth = (value, persist = false) => {
    const next = clamp(value);
    root.style.setProperty('--sidebar-width', next + 'px');
    updateAria();
    if (persist) try { localStorage.setItem(key, String(next)); } catch {}
  };
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isFinite(saved) && saved >= min) setWidth(saved);
  } catch {}
  grip.addEventListener('pointerdown', event => {
    if (event.button !== 0 || mobileLayout.matches) return;
    event.preventDefault();
    grip.focus();
    drag = { id: event.pointerId, startX: event.clientX, startWidth: width() };
    grip.setPointerCapture(event.pointerId);
    document.body.classList.add('resizing-library');
  });
  grip.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) setWidth(drag.startWidth + event.clientX - drag.startX);
  });
  const finish = event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    document.body.classList.remove('resizing-library');
    if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
    setWidth(width(), true);
  };
  grip.addEventListener('pointerup', finish);
  grip.addEventListener('pointercancel', finish);
  grip.addEventListener('lostpointercapture', finish);
  grip.addEventListener('dblclick', () => {
    root.style.removeProperty('--sidebar-width');
    try { localStorage.removeItem(key); } catch {}
    updateAria();
  });
  grip.addEventListener('keydown', event => {
    const target = { ArrowLeft: width() - 16, ArrowRight: width() + 16, Home: min, End: limit() }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setWidth(target, true);
  });
  window.addEventListener('resize', updateAria);
  grip.addEventListener('focus', updateAria);
  updateAria();
}

function newId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint32Array(4)), number => number.toString(36)).join('-');
}

function libraryName(id) {
  return state.libraries.find(library => library.id === id)?.name ?? '';
}

function songLibraryName(id) {
  return !id || id === 'principal' ? 'Sem biblioteca' : libraryName(id);
}

function songLibraries(song) {
  return song.libraryIds ?? (song.libraryId && song.libraryId !== 'principal' ? [song.libraryId] : []);
}
function songLibraryLabel(song) {
  return songLibraries(song).map(libraryName).filter(Boolean).join(' · ') || 'Sem biblioteca';
}
function concreteLibrary(id) {
  return id && id !== allLibraries && id !== 'principal' && libraryName(id) ? id : null;
}
function currentContext() {
  return stage ? concreteLibrary(state.stagePlan?.libraryId) : concreteLibrary(libraryScope);
}
function preferencesFor(context) {
  return state.libraries.find(library => library.id === context && context !== 'principal') ?? state;
}
function viewPreferences() {
  return preferencesFor(currentContext());
}
function chartViewMode() {
  return viewPreferences().viewMode ?? (viewPreferences().showDegrees ? 'both' : 'chords');
}
function librarySongs(scope = libraryScope) {
  if (scope === allLibraries) return state.songs;
  const library = state.libraries.find(item => item.id === scope);
  const assigned = state.songs.filter(song => songLibraries(song).includes(scope));
  if (!library) return assigned;
  const byId = new Map(assigned.map(song => [song.id, song]));
  const ids = [...new Set([...(library.songOrder ?? []).filter(id => byId.has(id)), ...assigned.map(song => song.id)])];
  library.songOrder = ids;
  return ids.map(id => byId.get(id));
}

function libraryPlaylists(scope = libraryScope) {
  return scope === allLibraries ? [] : state.folders.filter(folder => folder.libraryId === scope);
}

function activeSong() {
  return state.songs.find(song => song.id === readingId);
}

function setReadingSong(id) {
  if (readingId !== id) shell.chart.scrollTop = 0;
  readingId = id;
  state.activeId = id;
  const song = activeSong();
  if (song && currentContext()) state.activeLibraryId = currentContext();
}

function stageSongs() {
  const byId = new Map(state.songs.map(song => [song.id, song]));
  return (state.stagePlan?.songIds ?? []).map(id => byId.get(id)).filter(Boolean);
}

function availableSplitSongs() {
  const songs = stage ? stageSongs() : librarySongs(libraryScope || allLibraries);
  const song = activeSong();
  return song && !songs.includes(song) ? [song, ...songs] : songs;
}

function toneLabel(song) {
  return 'Tom ' + Music.label(Music.transposeKey(song.key, songPractice(song).offset ?? 0));
}

function songPractice(song, context = currentContext()) {
  const base = state.practice[song.id] ??= { offset: 0, bpm: song.bpm, meter: 4 };
  if (!context) return base;
  const byLibrary = state.practiceByLibrary[context] ??= {};
  return byLibrary[song.id] ??= { ...base };
}

function practice() {
  const song = activeSong();
  if (song) return songPractice(song);
  const library = state.libraries.find(item => item.id === libraryScope);
  if (library) return library.practice ??= { bpm: 84, meter: 4 };
  return state.rehearsal;
}

function isLibraryHome() {
  return Boolean(libraryScope && !activeSong());
}

function workingLibrary(song = activeSong()) {
  return state.libraries.find(library => library.id === currentContext());
}

function inCollection() {
  const songs = librarySongs();
  if (collection === 'all') return songs;
  if (collection === 'favorites') return songs.filter(song => song.favorite);
  const folder = libraryPlaylists().find(item => item.id === collection);
  const songsById = new Map(state.songs.map(song => [song.id, song]));
  return (folder?.songIds ?? []).map(id => songsById.get(id)).filter(Boolean);
}

function searchable(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
}

function navButton({ id, label, symbol, count, detail }) {
  const button = element('button', 'nav-item');
  button.dataset.collection = id;
  button.setAttribute('aria-current', String(collection === id));
  const text = element('span', 'label', label);
  if (detail) text.append(element('small', '', detail));
  button.append(icon(symbol), text, element('span', 'nav-count', count));
  button.addEventListener('click', () => selectCollection(id, true));
  return button;
}

function renderLibrary() {
  const libraryChoice = find('library-choice');
  libraryChoice.replaceChildren(
    new Option('Todas as cifras', allLibraries),
    ...state.libraries.filter(library => library.id !== 'principal').map(library => new Option(library.name, library.id))
  );
  libraryChoice.value = libraryScope;
  const selectedName = libraryChoice.selectedOptions[0]?.textContent ?? 'Todas as cifras';
  find('library-scope-title').textContent = selectedName;
  find('edit-library').hidden = !libraryName(libraryScope);
  find('open-data').hidden = !libraryScope;
  const nav = find('library-nav');
  const songs = librarySongs();
  const folders = libraryPlaylists();
  find('library-playlists-section').hidden = libraryScope === allLibraries;
  nav.replaceChildren(
    navButton({ id: 'all', label: 'Todas as cifras', symbol: 'library', count: songs.length }),
    ...(libraryScope === allLibraries ? [] : [navButton({ id: 'favorites', label: 'Favoritas', symbol: 'heart', count: songs.filter(song => song.favorite).length })])
  );
  shell.folders.replaceChildren(...folders.map(folder =>
    navButton({
      id: folder.id, label: folder.name, symbol: 'folder', count: folder.songIds.length,
      detail: libraryScope === allLibraries ? songLibraryName(folder.libraryId) : ''
    })
  ));
  if (!folders.length) shell.folders.append(element('p', 'sidebar-empty', 'Nenhuma playlist criada.'));
  const folder = folders.find(item => item.id === collection);
  const playing = activeSong();
  const showingOutsideCollection = playing && !inCollection().some(song => song.id === playing.id);
  document.querySelector('.breadcrumb').hidden = !libraryScope && !playing;
  find('active-library-name').textContent = showingOutsideCollection ? songLibraryLabel(playing) : selectedName;
  find('collection-name').textContent = showingOutsideCollection ? 'Cifra'
    : folder?.name ?? (collection === 'favorites' ? 'Favoritas' : 'Todas as cifras');
  find('edit-folder').hidden = !folder || !!showingOutsideCollection;
  find('add-playlist-songs-reader').hidden = !folder || !playing || !!showingOutsideCollection;
  find('delete-active-playlist').hidden = !folder || !!showingOutsideCollection;
  updatePlaylistNav();
  renderSongs();
  renderGlobalSearch();
}

function showSongFromMenu(song, focusChart = false) {
  if (!exitInlineEditor()) return;
  leaveSplit();
  stopPractice();
  setReadingSong(song.id);
  saveLibrary();
  renderLibrary();
  renderPlayer();
  if (shell.library.classList.contains('is-open')) {
    showLibrary(false);
    find('toggle-library').focus();
  } else if (focusChart) {
    find('sheet-title').focus({ preventScroll: true });
  } else {
    shell.library.querySelector('[data-song="' + CSS.escape(song.id) + '"][aria-current="true"]')?.focus();
  }
  window.scrollTo(0, 0);
}

function quickPlaylistButton(song) {
  const button = element('button', 'icon-button small quick-playlist-trigger');
  const label = 'Adicionar à playlist: ' + song.title;
  button.setAttribute('aria-label', label);
  button.title = 'Adicionar à playlist';
  setIcon(button, 'plus');
  button.addEventListener('click', () => openQuickPlaylist(song.id));
  return button;
}

function quickSongRow(button, song, className = 'quick-song-row') {
  const row = element('div', className);
  row.append(button, quickPlaylistButton(song));
  return row;
}

function openQuickPlaylist(id) {
  const song = state.songs.find(item => item.id === id);
  if (!song) return;
  stopScroll();
  showLibrary(false);
  quickPlaylistSongId = id;
  const dialog = find('quick-playlist-dialog');
  find('quick-playlist-song').textContent = song.title;
  const folders = songEligibleFolders(song.libraryId);
  const list = find('quick-playlist-choices');
  list.replaceChildren();
  for (const folder of folders) {
    const label = element('label');
    const input = element('input');
    const exists = folder.songIds.includes(id);
    Object.assign(input, { type: 'checkbox', name: 'playlist', value: folder.id, checked: exists, disabled: exists });
    label.append(input, element('span', '', folder.name + (exists ? ' (já adicionada)' : '')));
    list.append(label);
  }
  find('quick-playlist-empty').hidden = folders.length > 0;
  find('quick-playlist-submit').disabled = !folders.some(folder => !folder.songIds.includes(id));
  dialog.showModal();
}

function addSongToPlaylists(id, playlistIds) {
  const song = state.songs.find(item => item.id === id);
  if (!song) return 0;
  let added = 0;
  for (const folder of songEligibleFolders(song.libraryId)) {
    if (playlistIds.includes(folder.id) && !folder.songIds.includes(id)) {
      folder.songIds.push(id);
      added++;
    }
  }
  if (added) saveLibrary();
  return added;
}

function appendPlaylistSongs(existing, picked, validIds) {
  return [...new Set([...existing, ...picked.filter(id => validIds.has(id))])];
}
function renderPlaylistAdd() {
  const folder = state.folders.find(item => item.id === playlistAddId);
  if (!folder) return;
  const query = searchable(find('playlist-add-search').value.trim());
  const existing = new Set(folder.songIds);
  const visible = state.songs.filter(song => searchable(song.title + ' ' + song.artist + ' ' + songLibraryLabel(song)).includes(query));
  const list = find('playlist-add-choices');
  list.replaceChildren(...visible.map(song => {
    const label = element('label', 'playlist-add-choice');
    const input = element('input');
    const already = existing.has(song.id);
    Object.assign(input, { type:'checkbox', value:song.id, checked:already || playlistAddDraft.includes(song.id), disabled:already });
    const description = element('span');
    description.append(element('strong', '', song.title), element('small', '', already ? 'Já está na playlist' : (song.artist || songLibraryLabel(song))));
    label.append(input, description);
    return label;
  }));
  if (!visible.length) list.append(element('p', 'field-help', 'Nenhuma cifra encontrada.'));
  const count = playlistAddDraft.filter(id => !existing.has(id)).length;
  find('playlist-add-count').textContent = count + (count === 1 ? ' selecionada' : ' selecionadas');
  find('playlist-add-submit').disabled = count === 0;
}
function openPlaylistAdd() {
  if (!exitInlineEditor()) return;
  const folder = libraryPlaylists().find(item => item.id === collection);
  if (!folder) return;
  playlistAddId = folder.id;
  playlistAddDraft = [];
  find('playlist-add-name').textContent = 'Playlist: ' + folder.name;
  find('playlist-add-search').value = '';
  renderPlaylistAdd();
  find('playlist-add-dialog').showModal();
  find('playlist-add-search').focus();
}
function submitPlaylistAdd(event) {
  event.preventDefault();
  const folder = state.folders.find(item => item.id === playlistAddId);
  if (!folder) { find('playlist-add-dialog').close(); notify('Playlist não encontrada.'); return; }
  const before = folder.songIds.length;
  folder.songIds = appendPlaylistSongs(folder.songIds, playlistAddDraft, new Set(state.songs.map(song => song.id)));
  const count = folder.songIds.length - before;
  find('playlist-add-dialog').close();
  playlistAddId = null;
  playlistAddDraft = [];
  if (count > 0) {
    saveLibrary();
    renderLibrary();
    if (isLibraryHome()) renderOverview();
    notify(count === 1 ? 'Cifra adicionada à playlist.' : count + ' cifras adicionadas à playlist.');
  }
}
function renderGlobalSearch() {
  const query = searchable(shell.search.value.trim());
  const results = find('global-search-results');
  results.hidden = !query;
  find('library-scope-content').hidden = !libraryScope || !!query;
  results.replaceChildren();
  if (!query) return;

  for (const song of state.songs) {
    if (!searchable(song.title + ' ' + song.artist).includes(query)) continue;
    const button = element('button', 'song-item');
    button.dataset.song = song.id;
    button.setAttribute('aria-current', String(readingId === song.id));
    const label = element('span');
    label.append(element('strong', '', song.title), element('small', '', songLibraryLabel(song) + ' · ' + toneLabel(song)));
    button.append(icon('music', 'song-thumb'), label);
    button.addEventListener('click', () => showSongFromMenu(song));
    results.append(quickSongRow(button, song));
  }
  if (!results.children.length) results.append(element('p', 'sidebar-empty', 'Nenhuma cifra encontrada.'));
}

function renderSongs() {
  const playlist = libraryPlaylists().find(folder => folder.id === collection);
  const order = inCollection();
  const libraryOrder = !playlist && collection === 'all' && concreteLibrary(libraryScope) ? state.libraries.find(item => item.id === libraryScope)?.songOrder : null;
  const positions = new Map(order.map((song, index) => [song.id, index]));
  find('song-count').textContent = order.length;
  shell.songs.replaceChildren(...order.map(song => {
    const button = element('button', 'song-item');
    button.dataset.song = song.id;
    button.setAttribute('aria-current', String(readingId === song.id));
    const label = element('span');
    const tone = toneLabel(song);
    const position = positions.get(song.id);
    const description = libraryScope === allLibraries ? songLibraryLabel(song) + ' · ' + tone
      : playlist ? tone : song.example ? 'Cifra de exemplo' : song.artist || tone;
    label.append(element('strong', '', song.title), element('small', '', description));
    if (playlist) {
      button.classList.add('ordered-song');
      button.append(element('span', 'track-number', position + 1));
      button.setAttribute('aria-label', (position + 1) + '. ' + song.title + ', ' + description);
    } else {
      button.append(icon('music', 'song-thumb'));
    }
    button.append(label);
    button.addEventListener('click', () => showSongFromMenu(song));
    if (!playlist && !libraryOrder) return quickSongRow(button, song);
    const row = element('div', 'playlist-track quick-playlist-track');
    row.append(button, quickPlaylistButton(song), trackOrderControls(playlist ?? { songIds: libraryOrder }, song));
    return row;
  }));
  if (!order.length) shell.songs.append(element('p', 'sidebar-empty', 'Nenhuma cifra nesta coleção.'));
}

const orderDirections = [[-1, 'chevron-up', 'Subir'], [1, 'chevron-down', 'Descer']];

function trackOrderControls(playlist, song) {
  const group = element('div', 'playlist-track-order');
  const position = playlist.songIds.indexOf(song.id);
  for (const [step, symbol, action] of orderDirections) {
    const button = element('button', 'icon-button small');
    const label = action + ' ' + song.title;
    const next = position + step;
    button.dataset.move = action;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.disabled = next < 0 || next >= playlist.songIds.length;
    setIcon(button, symbol);
    button.addEventListener('click', () => {
      [playlist.songIds[position], playlist.songIds[next]] = [playlist.songIds[next], playlist.songIds[position]];
      saveLibrary();
      renderSongs();
      updatePlaylistNav();
      const updated = shell.songs.querySelector('[data-song="' + CSS.escape(song.id) + '"]').parentElement;
      const controls = Array.from(updated.querySelectorAll('[data-move]:not(:disabled)'));
      (controls.find(control => control.dataset.move === action) ?? controls[0])?.focus();
    });
    group.append(button);
  }
  return group;
}

function selectCollection(id, fromLibrary = false) {
  if (!exitInlineEditor()) return;
  const mobile = shell.library.classList.contains('is-open');
  leaveSplit();
  const focusWasOnNav = document.activeElement?.classList.contains('nav-item');
  if (collection !== id || readingId) {
    stopPractice();
    collection = id;
    setReadingSong(null);
    renderPlayer();
    window.scrollTo(0, 0);
  }
  renderLibrary();
  if (fromLibrary && mobile) {
    showLibrary(false);
    find('toggle-library').focus();
  } else if (focusWasOnNav) {
    shell.library.querySelector('.nav-item[aria-current="true"]')?.focus();
  }
}

function showLibrary(open) {
  if (open) stopScroll();
  shell.library.classList.toggle('is-open', open);
  find('overlay').hidden = !open;
  updateLibraryToggle();
}

function updateLibraryToggle() {
  const mobile = mobileLayout.matches;
  const visible = mobile
    ? shell.library.classList.contains('is-open')
    : !document.body.classList.contains('library-collapsed');
  const button = find('toggle-library');
  const label = visible ? 'Fechar biblioteca' : 'Abrir biblioteca';
  button.setAttribute('aria-expanded', String(visible));
  button.setAttribute('aria-label', label);
  button.title = label;
  setIcon(button, mobile && visible ? 'close' : 'menu');
}

function renderOverview() {
  const folder = libraryPlaylists().find(item => item.id === collection);
  find('overview-title').textContent = folder?.name ?? (collection === 'favorites' ? 'Favoritas' : 'Cifras');
  find('add-playlist-songs').hidden = !folder;
  const songs = inCollection();
  const list = find('overview-songs');
  list.replaceChildren(...songs.map(song => {
    const button = element('button', 'song-item overview-song');
    const label = element('span');
    const detail = libraryScope === allLibraries ? songLibraryLabel(song) + ' · ' + toneLabel(song) : toneLabel(song);
    label.append(element('strong', '', song.title), element('small', '', detail));
    button.append(icon('music', 'song-thumb'), label, icon('chevron-right', 'overview-chevron'));
    button.addEventListener('click', () => showSongFromMenu(song, true));
    return quickSongRow(button, song, 'quick-song-row overview-track');
  }));
  if (!songs.length) list.append(element('p', 'sidebar-empty',
    collection === 'favorites' ? 'Nenhuma cifra favorita neste acervo.' : 'Nenhuma cifra nesta lista.'));
}

function renderPlayer() {
  const song = activeSong();
  const overview = isLibraryHome();
  const library = workingLibrary(song);
  const hasPage = Boolean(song || overview);
  if (!song && stage) setStage(false);
  shell.player.hidden = !hasPage || splitIds.length > 0;
  document.body.classList.toggle('is-library-home', overview);
  find('empty-workspace').hidden = hasPage;
  find('song-paper').hidden = !song;
  find('library-overview').hidden = !overview;
  find('favorite').hidden = !song;
  find('edit-library-cover').hidden = !overview || !library;
  find('hero-meta').hidden = !song;
  const cover = Library.validCover(library?.cover);
  const hero = document.querySelector('.hero');
  if (cover) hero.style.setProperty('--library-cover', 'url("' + cover + '")');
  else hero.style.removeProperty('--library-cover');
  hero.classList.toggle('custom-cover', Boolean(cover));
  updatePlaylistNav();
  renderVideo();
  positionTools();
  if (!hasPage) {
    find('empty-title').textContent = 'Todas as cifras';
    find('empty-message').textContent = 'Você também pode buscar uma cifra em todo o acervo.';
    find('empty-new').hidden = true;
    return;
  }

  shell.meter.value = practice().meter;
  updateSpeed();
  refreshTempo();
  showBeats();
  const category = find('song-category');
  category.hidden = !overview && !song?.example;
  category.textContent = overview ? 'Biblioteca' : 'Cifra de exemplo';
  const artist = find('song-artist');
  artist.hidden = !song?.artist || (song.example && song.artist === 'Estúdio Pasta Musical');
  artist.textContent = song?.artist ?? '';

  if (overview) {
    find('song-title').textContent = library?.name ?? 'Todas as cifras';
    renderOverview();
    return;
  }

  find('song-title').textContent = song.title;
  find('sheet-label').textContent = stage ? song.title : 'Cifra';
  find('original-key').textContent = 'Tom original · ' + Music.label(Music.transposeKey(song.originalKey ?? song.key));
  const source = find('song-source');
  source.hidden = !song.source;
  if (song.source) source.href = song.source;
  fillKeys(find('key-value'), song);
  find('open-split').disabled = availableSplitSongs().length < 2;
  updateFavorite();
  updateTypography();
  renderChart();
}

function updateFavorite() {
  const button = find('favorite');
  const favorite = activeSong().favorite;
  const action = favorite ? 'Remover dos favoritos' : 'Favoritar cifra';
  button.setAttribute('aria-pressed', String(favorite));
  button.setAttribute('aria-label', action);
  button.title = action;
}

function fillKeys(picker, song) {
  const minor = song.key.endsWith('m') ? 'm' : '';
  const original = Music.transposeKey(song.key);
  const originalGroup = element('optgroup');
  originalGroup.label = 'Tom original';
  originalGroup.append(new Option(Music.label(original), 0));
  const group = element('optgroup');
  group.label = 'Transpor para';
  for (const note of Music.keyOptions) {
    const key = note + minor;
    if (key !== original) group.append(new Option(Music.label(key), Music.keyOffset(song.key, key)));
  }
  picker.replaceChildren(originalGroup, group);
  updateKeyPicker(picker, song);
}

function updateKeyPicker(picker, song) {
  const offset = songPractice(song).offset;
  picker.value = (offset + 12) % 12;
}

function renderChart() {
  const song = activeSong();
  updateKeyPicker(find('key-value'), song);
  const mode = chartViewMode();
  find('toggle-degrees').value = mode;
  find('split-degrees').value = mode;
  find('degrees-note').hidden = mode === 'chords';
  renderSongChart(shell.chart, song);
}

function renderSongChart(target, song, settings = songPractice(song)) {
  const fragment = document.createDocumentFragment();
  const mode = chartViewMode();
  const both = mode === 'both';
  target.classList.toggle('with-degrees', both);
  const { offset } = settings;
  let lines = Music.parseChart(song.chart, song.key, offset, mode !== 'chords');
  if (mode === 'degrees') {
    lines = lines.map(line => line.kind === 'chords'
      ? { ...line, chords: line.chords.map(token => token.chord ? { ...token, text: token.degree.padEnd(token.columns, ' '), degree: '' } : token) }
      : line.kind === 'inline' ? { ...line, pieces: line.pieces.map(piece => piece.chord ? { ...piece, chord: piece.degree, degree: '' } : piece) }
      : line);
  }
  if (target.classList.contains('split-chart')) {
    target.splitLines = lines;
    target.splitLayoutKey = null;
    target.fitSplitChart?.();
    return;
  }
  for (const line of lines) {
    const row = element('div', 'chart-line');
    if (line.kind === 'section') {
      row.classList.add('section');
      row.textContent = line.text;
    } else if (line.kind === 'chords') {
      for (const token of line.chords) {
        row.append(' '.repeat(token.padding));
        if (both) {
          const block = element('span', 'degree-piece');
          block.style.minWidth = token.columns + 'ch';
          block.append(element('span', 'degree', token.degree), element('span', token.chord ? 'chord' : '', token.text));
          row.append(block);
        } else {
          row.append(token.chord ? element('span', 'chord', token.text) : token.text);
        }
      }
    } else if (line.kind === 'inline') {
      for (const piece of line.pieces) {
        if (!piece.chord && !piece.text) continue;
        const block = element('span', 'inline-piece');
        if (both) block.append(element('span', 'degree', piece.degree));
        block.append(element('span', 'chord', piece.chord), element('span', '', piece.text));
        row.append(block);
      }
    } else {
      row.textContent = line.text;
    }
    fragment.append(row);
  }
  target.replaceChildren(fragment);
}

function changeKey(delta) {
  const settings = practice();
  settings.offset = (settings.offset + delta) % 12;
  saveLibrary();
  renderChart();
  renderSongs();
  renderGlobalSearch();
}

function updatePlaylistNav() {
  const nav = find('playlist-nav');
  const inPlaylist = libraryPlaylists().some(folder => folder.id === collection);
  const songs = stage ? stageSongs() : (inPlaylist ? inCollection() : []);
  const index = songs.findIndex(song => song.id === readingId);
  const jump = find('stage-jump');
  jump.hidden = !stage;
  if (stage) {
    jump.replaceChildren(...songs.map((song, idx) => new Option((idx + 1) + '. ' + song.title, song.id)));
    jump.value = readingId ?? '';
  }
  nav.hidden = index === -1;
  if (index === -1) return;
  find('playlist-position').textContent = (index + 1) + ' de ' + songs.length;
  find('playlist-prev').disabled = index === 0;
  find('playlist-next').disabled = index === songs.length - 1;
}

function navigatePlaylist(delta) {
  const songs = stage ? stageSongs() : inCollection();
  const index = songs.findIndex(song => song.id === readingId);
  const song = songs[index + delta];
  if (!song || index === -1) return;
  stopPractice();
  setReadingSong(song.id);
  saveLibrary();
  renderSongs();
  renderPlayer();
  window.scrollTo(0, 0);
}

function leaveSplit() {
  if (!splitIds.length) return;
  stopScroll();
  splitIds = [];
  document.body.classList.remove('is-split');
  applyDisplay();
  find('split-view').hidden = true;
  const panels = find('split-panels');
  for (const chart of panels.querySelectorAll('.split-chart')) splitFitObserver?.unobserve(chart);
  if (panels.refreshSplitLayout) mobileLayout.removeEventListener('change', panels.refreshSplitLayout);
  panels.refreshSplitLayout = null;
  panels.resetSplitLayout = null;
  panels.replaceChildren();
  renderPlayer();
}

function renderSplitChoices() {
  const query = searchable(find('split-search').value.trim());
  const collectionSongs = inCollection();
  const candidates = stage ? availableSplitSongs() : [...new Set([...collectionSongs, ...availableSplitSongs()])];
  const visible = candidates.filter(song => searchable(song.title + ' ' + song.artist).includes(query));
  fillChecks(find('split-choices'), visible.map(song => ({ id: song.id, text: libraryName(libraryScope) === '' ? song.title + ' · ' + songLibraryLabel(song) : song.title })), splitDraft, 'split');
  if (!visible.length) find('split-choices').append(element('p', 'field-help', 'Nenhuma cifra encontrada.'));
  updateSplitChoices();
}

function updateSplitChoices() {
  const count = splitDraft.length;
  find('split-count').textContent = count + '/3';
  find('show-split').disabled = !count;
  find('show-split').textContent = count === 1 ? 'Abrir cifra' : 'Abrir cifras';
  for (const box of find('split-choices').querySelectorAll('input')) {
    box.disabled = count >= 3 && !box.checked;
  }
}

function openSplitPicker() {
  stopScroll();
  splitDraft = splitIds.length ? [...splitIds] : [readingId];
  find('split-search').value = '';
  renderSplitChoices();
  find('split-dialog').showModal();
}

function openSingleSong(id) {
  stopPractice();
  if (!inCollection().some(song => song.id === id)) collection = 'all';
  setReadingSong(id);
  leaveSplit();
  renderLibrary();
  renderPlayer();
  saveLibrary();
  window.scrollTo(0, 0);
}

// A wrap point applies to the chord line and its lyric line together.
// This keeps the character columns aligned instead of scaling or breaking a chord.
function wrapChartRanges(text, tokens, columns) {
  const total = Math.max(text.length, ...tokens.map(token => token.start + token.columns), 0);
  const result = [];
  const limit = Math.max(1, Math.floor(columns));
  const crossing = cut => tokens.find(token => token.start < cut && cut < token.start + token.columns);
  for (let start = 0; start < total;) {
    let end = Math.min(total, start + limit);
    if (end < total) {
      let natural = 0;
      for (let cut = end; cut > start; cut--) {
        // Prefer a space or a complete chord boundary over breaking a word.
        const whitespace = /\s/.test(text[cut - 1] ?? '') || /\s/.test(text[cut] ?? '');
        const chordBoundary = cut >= text.length && tokens.some(token => token.start === cut || token.start + token.columns === cut);
        if (cut >= start + Math.ceil(limit / 3) && (whitespace || chordBoundary) && !crossing(cut)) {
          natural = cut;
          break;
        }
      }
      if (natural) end = natural;
      else {
        const token = crossing(end);
        if (token) end = token.start > start ? token.start : token.start + token.columns;
      }
    }
    if (end <= start) end = Math.min(total, start + limit);
    result.push({ start, end });
    start = end;
  }
  return result.length ? result : [{ start: 0, end: 0 }];
}

function chartChordColumns(chords) {
  let cursor = 0;
  return chords.map(token => {
    cursor += token.padding;
    const positioned = { ...token, start: cursor };
    cursor += token.columns;
    return positioned;
  });
}

function chartInlineColumns(pieces) {
  let text = '';
  const tokens = [];
  for (const piece of pieces) {
    const columns = Math.max(piece.chord.length, piece.degree.length);
    const start = text.length;
    if (piece.chord) tokens.push({ start, columns, text: piece.chord, degree: piece.degree, chord: true });
    text += piece.text.padEnd(Math.max(columns, piece.text.length), ' ');
  }
  return { text, tokens };
}

function buildWrappedChart(lines, columns, degrees) {
  const out = [];
  const add = (kind, line, start, text, tokens = []) => out.push({ kind, line, start, text, tokens });
  const addPair = (text, tokens, chordLine, lyricLine) => {
    for (const range of wrapChartRanges(text, tokens, columns)) {
      const positioned = tokens.filter(t => t.start >= range.start && t.start < range.end)
        .map(t => ({ ...t, start: t.start - range.start }));
      if (positioned.length) add('chords', chordLine, range.start, '', positioned);
      if (lyricLine !== null && range.start < text.length) add('lyrics', lyricLine, range.start, text.slice(range.start, range.end));
    }
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.kind === 'section') add('section', index, 0, line.text);
    else if (line.kind === 'inline') {
      const { text, tokens } = chartInlineColumns(line.pieces);
      addPair(text, tokens, index, index);
    } else if (line.kind === 'chords') {
      const next = lines[index + 1];
      const paired = next?.kind === 'lyrics' && next.text.trim() !== '';
      addPair(paired ? next.text : '', chartChordColumns(line.chords), index, paired ? index + 1 : null);
      if (paired) index++;
    } else {
      for (const range of wrapChartRanges(line.text, [], columns)) {
        add('lyrics', index, range.start, line.text.slice(range.start, range.end));
      }
    }
  }
  return out;
}

function reflowSplitChart(chart) {
  if (!chart.isConnected || chart.clientWidth <= 0 || !chart.splitLines) return;
  const style = getComputedStyle(chart);
  const probe = element('span', 'split-column-probe');
  chart.append(probe);
  const charWidth = probe.getBoundingClientRect().width / 20;
  probe.remove();
  if (!(charWidth > 0)) return;
  const space = chart.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const columns = Math.max(1, Math.floor((space - 3) / charWidth));
  const degrees = chart.classList.contains('with-degrees');
  const layoutKey = columns + ':' + style.fontSize + ':' + degrees;
  if (chart.splitLayoutKey === layoutKey) return;
  chart.splitLayoutKey = layoutKey;
  const oldTop = chart.scrollTop;
  const previous = [...chart.children].find(row => row.offsetTop + row.offsetHeight > oldTop && row.dataset.sourceLine !== undefined);
  const anchor = previous ? { line: previous.dataset.sourceLine, start: Number(previous.dataset.sourceStart), kind: previous.dataset.sourceKind,
    delta: oldTop - previous.offsetTop } : null;
  const fragment = document.createDocumentFragment();
  for (const value of buildWrappedChart(chart.splitLines, columns, degrees)) {
    const row = element('div', 'chart-line');
    row.dataset.sourceLine = String(value.line);
    row.dataset.sourceStart = String(value.start);
    row.dataset.sourceKind = value.kind;
    if (value.kind === 'section') {
      row.classList.add('section');
      row.textContent = value.text;
    } else if (value.kind === 'chords') {
      let cursor = 0;
      for (const token of value.tokens) {
        row.append(' '.repeat(Math.max(0, token.start - cursor)));
        if (degrees) {
          const block = element('span', 'degree-piece');
          block.style.minWidth = token.columns + 'ch';
          block.append(element('span', 'degree', token.degree), element('span', token.chord ? 'chord' : '', token.text));
          row.append(block);
        } else row.append(token.chord ? element('span', 'chord', token.text) : token.text);
        cursor = token.start + token.columns;
      }
    } else row.textContent = value.text;
    fragment.append(row);
  }
  chart.replaceChildren(fragment);
  if (oldTop > 0 && anchor) {
    const rows = [...chart.children].filter(row => row.dataset.sourceLine === anchor.line && row.dataset.sourceKind === anchor.kind &&
      Number(row.dataset.sourceStart) <= anchor.start);
    const match = rows.at(-1);
    chart.scrollTop = match ? Math.max(0, match.offsetTop + anchor.delta) : oldTop;
  } else chart.scrollTop = 0;
}

const splitFitObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver(entries => { for (const entry of entries) entry.target.fitSplitChart?.(); })
  : null;
let splitFitFrame = 0;
function queueSplitFit() {
  if (splitFitFrame) return;
  splitFitFrame = requestAnimationFrame(() => {
    splitFitFrame = 0;
    for (const chart of find('split-panels').querySelectorAll('.split-chart')) chart.fitSplitChart?.();
  });
}

function splitFontControls(song, chart) {
  const settings = songPractice(song);
  const stepper = element('div', 'stepper split-font');
  const smaller = element('button', '', 'A−');
  const larger = element('button', '', 'A+');
  const size = element('output');
  smaller.setAttribute('aria-label', 'Diminuir letra de ' + song.title);
  larger.setAttribute('aria-label', 'Aumentar letra de ' + song.title);
  size.setAttribute('aria-label', 'Tamanho da letra de ' + song.title);
  stepper.append(smaller, size, larger);

  function update() {
    const value = settings.splitFont ?? viewPreferences().font;
    chart.style.setProperty('--chart-size', value + 'px');
    size.value = value;
    size.title = 'Tamanho da letra: ' + value + ' px';
    smaller.disabled = value <= 12;
    larger.disabled = value >= 36;
    reflowSplitChart(chart);
  }
  chart.fitSplitChart = update;

  function change(delta) {
    settings.splitFont = Music.clamp((settings.splitFont ?? viewPreferences().font) + delta, 12, 36);
    saveLibrary();
    update();
  }

  smaller.addEventListener('click', () => change(-2));
  larger.addEventListener('click', () => change(2));
  update();
  return stepper;
}

// Ratios are local display preferences, not changes to the chart or playlist.
function resizedSplitShares(shares, index, delta) {
  const next = [...shares];
  const min = .12;
  // The nearest shrinking panel gives up space first; the next panel can
  // also give up space once that neighbor reaches its minimum.
  const shrinkIndices = delta >= 0
    ? next.slice(index + 1).map((_, i) => index + 1 + i)
    : next.slice(0, index + 1).map((_, i) => index - i);
  const grow = delta >= 0 ? index : index + 1;
  let remaining = Math.abs(delta);
  for (const i of shrinkIndices) {
    const taken = Math.min(remaining, Math.max(0, next[i] - min));
    next[i] -= taken;
    next[grow] += taken;
    remaining -= taken;
    if (remaining <= 1e-9) break;
  }
  return next;
}

function mountSplitPanels(panels) {
  const container = find('split-panels');
  const count = panels.length;
  const grips = [];
  const gripSize = 14;
  const key = () => 'pasta-musical-split-full-' + count + (mobileLayout.matches ? '-rows' : '-columns');
  const equal = () => Array(count).fill(1 / count);
  function readShares() {
    try {
      const values = JSON.parse(localStorage.getItem(key()));
      if (Array.isArray(values) && values.length === count && values.every(v => Number.isFinite(v) && v >= .1)) {
        const sum = values.reduce((a, b) => a + b, 0);
        if (Math.abs(sum - 1) < .01) return values.map(v => v / sum);
      }
    } catch {}
    return equal();
  }
  let shares = readShares();
  function apply(next, persist = false) {
    shares = next;
    container.style.setProperty('--split-tracks', shares.map(v => 'minmax(0,' + (v * 100) + 'fr)').join(' ' + gripSize + 'px '));
    for (const [index, grip] of grips.entries()) {
      grip.setAttribute('aria-orientation', mobileLayout.matches ? 'horizontal' : 'vertical');
      grip.setAttribute('aria-valuenow', String(Math.round(shares.slice(0, index + 1).reduce((sum, value) => sum + value, 0) * 100)));
      grip.setAttribute('aria-valuemin', String(12 * (index + 1)));
      grip.setAttribute('aria-valuemax', String(100 - 12 * (count - index - 1)));
    }
    if (persist) try { localStorage.setItem(key(), JSON.stringify(shares)); } catch {}
    queueSplitFit();
  }
  function gripAt(index) {
    const grip = element('div', 'split-resize');
    grip.tabIndex = 0;
    grip.setAttribute('role', 'separator');
    grip.setAttribute('aria-label', 'Redimensionar painel ' + (index + 1) + ' e ' + (index + 2));
    grip.setAttribute('aria-valuemin', '0');
    grip.setAttribute('aria-valuemax', '100');
    grip.title = 'Arraste para redimensionar; dê dois cliques para igualar';
    let drag = null;
    grip.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      grip.focus({ preventScroll: true });
      const vertical = mobileLayout.matches;
      const rect = container.getBoundingClientRect();
      drag = { id: event.pointerId, vertical, start: vertical ? event.clientY : event.clientX,
        size: Math.max(1, (vertical ? rect.height : rect.width) - gripSize * (count - 1)), shares: [...shares] };
      grip.setPointerCapture(event.pointerId);
      grip.classList.add('dragging');
    });
    grip.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const pos = drag.vertical ? event.clientY : event.clientX;
      apply(resizedSplitShares(drag.shares, index, (pos - drag.start) / drag.size));
    });
    const finish = event => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      grip.classList.remove('dragging');
      if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
      apply(shares, true);
    };
    grip.addEventListener('pointerup', finish);
    grip.addEventListener('pointercancel', finish);
    grip.addEventListener('lostpointercapture', finish);
    grip.addEventListener('dblclick', () => apply(equal(), true));
    grip.addEventListener('keydown', event => {
      const before = mobileLayout.matches ? 'ArrowUp' : 'ArrowLeft';
      const after = mobileLayout.matches ? 'ArrowDown' : 'ArrowRight';
      const delta = ({ [before]: -.025, [after]: .025, Home: -1, End: 1 })[event.key];
      if (delta === undefined) return;
      event.preventDefault();
      apply(resizedSplitShares(shares, index, delta), true);
    });
    grips.push(grip);
    return grip;
  }
  const nodes = [];
  for (const [index, panel] of panels.entries()) {
    if (index) nodes.push(gripAt(index - 1));
    nodes.push(panel);
  }
  for (const chart of container.querySelectorAll('.split-chart')) splitFitObserver?.unobserve(chart);
  container.replaceChildren(...nodes);
  for (const chart of container.querySelectorAll('.split-chart')) splitFitObserver?.observe(chart);
  container.style.setProperty('--panels', count);
  apply(shares);
  // Replace the previous orientation callback on every mount.
  if (container.refreshSplitLayout) mobileLayout.removeEventListener('change', container.refreshSplitLayout);
  container.resetSplitLayout = () => apply(equal(), true);
  container.refreshSplitLayout = () => apply(readShares());
  mobileLayout.addEventListener('change', container.refreshSplitLayout);
}

function splitPanel(song) {
  const panel = element('section', 'split-panel');
  panel.dataset.song = song.id;
  panel.setAttribute('aria-label', song.title);
  const header = element('div', 'split-panel-header');
  const title = element('h2', '', song.title);
  const controls = element('div', 'split-panel-controls');
  const picker = element('select', 'split-key');
  picker.setAttribute('aria-label', 'Tom de ' + song.title);
  fillKeys(picker, song);
  const close = element('button', 'icon-button small');
  setIcon(close, 'close');
  close.setAttribute('aria-label', 'Fechar ' + song.title);
  controls.append(picker, close);
  header.append(title, controls);
  const chart = element('div', 'chart split-chart');
  chart.tabIndex = 0;
  chart.setAttribute('aria-label', 'Acordes e letra de ' + song.title);
  controls.prepend(splitFontControls(song, chart));
  if (viewPreferences().display.scroll) {
    const scrollControls = element('div', 'split-scroll-controls');
    const factor = element('select', 'scroll-factor');
    factor.setAttribute('aria-label', 'Multiplicador da rolagem de ' + song.title);
    fillScrollFactors(factor, songPractice(song).scrollFactor);
    const bpm = element('span', 'scroll-bpm');
    const updateBpm = () => { bpm.textContent = formatScrollBpm(songPractice(song)) + ' BPM'; };
    factor.addEventListener('change', () => {
      songPractice(song).scrollFactor = Number(factor.value);
      updateBpm();
      if (activeSong()?.id === song.id) updateScrollTempo();
      saveLibrary();
    });
    const button = element('button', 'button reading-button split-scroll-button', 'Rolar');
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'Rolar ' + song.title);
    button.addEventListener('click', () => toggleChartScroll(chart, () => songPractice(song), running => {
      button.textContent = running ? 'Pausar' : 'Rolar';
      button.setAttribute('aria-pressed', String(running));
      button.setAttribute('aria-label', (running ? 'Pausar ' : 'Rolar ') + song.title);
    }));
    updateBpm();
    scrollControls.append(factor, bpm, button);
    header.append(scrollControls);
  }
  panel.append(header, chart);
  renderSongChart(chart, song);
  picker.addEventListener('change', () => {
    songPractice(song).offset = Number(picker.value);
    saveLibrary();
    renderSongChart(chart, song);
  });
  close.addEventListener('click', () => {
    const remaining = splitIds.filter(id => id !== song.id);
    if (remaining.length === 1) {
      openSingleSong(remaining[0]);
      find('open-split').focus();
      return;
    }
    splitIds = remaining;
    stopChartScroll(chart);
    mountSplitPanels([...find('split-panels').querySelectorAll('.split-panel')].filter(node => node !== panel));
    find('change-split').focus();
  });
  return panel;
}

function openSplit(event) {
  event.preventDefault();
  if (!splitDraft.length) return;
  const ids = [...splitDraft];
  find('split-dialog').close();
  if (ids.length === 1) {
    openSingleSong(ids[0]);
    return;
  }
  stopPractice();
  stopVideo();
  splitIds = ids;
  document.body.classList.add('is-split');
  applyDisplay();
  const songsById = new Map(state.songs.map(song => [song.id, song]));
  const panels = find('split-panels');
  mountSplitPanels(ids.map(id => splitPanel(songsById.get(id))));
  shell.player.hidden = true;
  find('split-view').hidden = false;
  find('change-split').focus();
  window.scrollTo(0, 0);
}

function updateTypography() {
  shell.chart.style.setProperty('--chart-size', viewPreferences().font + 'px');
  find('font-value').value = viewPreferences().font;
  find('smaller-text').disabled = viewPreferences().font <= 12;
  find('larger-text').disabled = viewPreferences().font >= 36;
}

function changeFont(delta) {
  viewPreferences().font = Music.clamp(viewPreferences().font + delta, 12, 36);
  saveLibrary();
  updateTypography();
}

function fillChecks(container, options, selected, field) {
  container.replaceChildren(...options.map(({ id, text }) => {
    const label = element('label');
    const input = element('input');
    Object.assign(input, { type: 'checkbox', name: field, value: id, checked: selected.includes(id) });
    label.append(input, text);
    return label;
  }));
}

function prepareOwnerPicker(picker, owner) {
  const activePlaylist = libraryPlaylists().find(folder => folder.id === collection);
  const concrete = libraryName(libraryScope) ? libraryScope : state.activeLibraryId;
  picker.replaceChildren(...state.libraries.map(library => new Option(library.name, library.id)));
  picker.value = owner ?? activePlaylist?.libraryId ?? concrete;
  picker.disabled = Boolean(owner);
  picker.closest('label').hidden = Boolean(libraryName(libraryScope) && (!owner || owner === libraryScope));
}

function songEligibleFolders(libraryId) {
  return state.folders;
}

function renderSongMembership(members = []) {
  const folders = songEligibleFolders();
  find('membership').hidden = !folders.length;
  fillChecks(find('song-folders'), folders.map(({ id, name }) => ({ id, text: name })), members, 'folders');
}

function renderPlaylistMembers(members = []) {
  const songs = state.songs;
  find('folder-membership').hidden = !songs.length;
  const validIds = new Set(songs.map(song => song.id));
  folderOrder = members.filter(id => validIds.has(id));
  fillChecks(find('folder-songs'), songs.map(({ id, title }) => ({ id, text: title })), folderOrder, 'songs');
  renderFolderOrder();
}

function inlineEditorOpen() {
  return !find('inline-song-editor').hidden;
}
function closeSongEditor() {
  if (inlineEditorOpen()) {
    find('inline-song-editor').hidden = true;
    document.body.classList.remove('editing-song');
    shell.songDialog.append(shell.songForm);
  } else if (shell.songDialog.open) shell.songDialog.close();
  editorDirty = false;
  editingSong = null;
}
function exitInlineEditor() {
  if (!inlineEditorOpen()) return true;
  if (editorDirty && !window.confirm('Sair da edição sem salvar as alterações?')) return false;
  closeSongEditor();
  return true;
}
function openSong(song) {
  if (!exitInlineEditor()) return;
  stopScroll();
  showLibrary(false);
  editingSong = song?.id ?? null;
  shell.songForm.reset();
  find('song-form-title').textContent = song ? 'Editar cifra' : 'Nova cifra';
  find('delete-song').hidden = !song;
  const fields = shell.songForm.elements;
  fields.title.value = song?.title ?? '';
  fields.artist.value = song?.artist ?? '';
  fields.key.value = song ? Music.transposeKey(song.key) : '';
  fields.originalKey.value = song ? Music.transposeKey(song.originalKey ?? song.key) : '';
  find('song-paste-step').hidden = Boolean(song);
  find('song-edit-fields').hidden = !song;
  find('song-paste-text').value = '';
  find('song-paste-status').textContent = 'Ao colar, os campos serão preenchidos para você revisar.';
  find('song-import-file').value = '';
  find('song-import-status').textContent = 'Arquivos TXT e ChordPro. Revise título, artista e tonalidade após importar.';
  find('edit-transpose').open = false;
  editorDirty = false;
  fields.source.value = song?.source ?? '';
  fields.bpm.value = song?.bpm ?? 84;
  fields.chart.value = song?.chart ?? '';
  fillChecks(find('song-library'), state.libraries.filter(library => library.id !== 'principal').map(library => ({ id: library.id, text: library.name })), song ? songLibraries(song) : [], 'libraries');
  find('song-library-empty').hidden = state.libraries.some(library => library.id !== 'principal');
  const members = song ? songEligibleFolders().filter(folder => folder.songIds.includes(song.id)).map(folder => folder.id) : [];
  renderSongMembership(members);
  fillEditorTargets();
  if (song) {
    find('inline-song-editor').append(shell.songForm);
    find('inline-song-editor').hidden = false;
    document.body.classList.add('editing-song');
    window.scrollTo(0, 0);
  } else {
    shell.songDialog.append(shell.songForm);
    shell.songDialog.showModal();
  }
  updateEditorPreview();
  (song ? fields.title : find('song-paste-text')).focus({ preventScroll: true });
}

function openFolder(folder, initialSongId = null) {
  if (!exitInlineEditor()) return;
  stopScroll();
  showLibrary(false);
  editingFolder = folder?.id ?? null;
  shell.folderForm.reset();
  find('folder-form-title').textContent = folder ? 'Editar playlist' : 'Nova playlist';
  find('delete-folder').hidden = !folder;
  shell.folderForm.elements.name.value = folder?.name ?? '';
  const picker = find('playlist-library');
  const choices = state.libraries.filter(library => library.id !== 'principal');
  picker.replaceChildren(new Option('Selecione uma biblioteca', ''), ...choices.map(library => new Option(library.name, library.id)));
  picker.value = folder?.libraryId ?? (libraryScope !== allLibraries ? libraryScope : '');
  picker.disabled = false;
  picker.closest('label').hidden = false;
  renderPlaylistMembers(folder?.songIds ?? (initialSongId ? [initialSongId] : []));
  shell.folderDialog.showModal();
  shell.folderForm.elements.name.focus();
}

function selectLibrary(id) {
  if (!exitInlineEditor()) { find('library-choice').value = libraryScope; return; }
  if (id === libraryScope || (id && id !== allLibraries && !libraryName(id))) return;
  stopPractice();
  leaveSplit();
  libraryScope = id;
  if (libraryName(id)) state.activeLibraryId = id;
  collection = 'all';
  setReadingSong(null);
  shell.search.value = '';
  saveLibrary();
  renderLibrary();
  renderPlayer();
  window.scrollTo(0, 0);
}

const coverInstructions = 'Use JPG, PNG ou WebP, até 12 MB. Imagens horizontais funcionam melhor.';

function showCoverDraft() {
  const preview = find('library-cover-preview');
  preview.hidden = !coverDraft;
  if (coverDraft) preview.src = coverDraft;
  else preview.removeAttribute('src');
  find('remove-library-cover').hidden = !coverDraft;
}

async function updateCoverDraft(event) {
  const file = event.target.files[0];
  if (!file) return;
  const revision = ++coverRevision;
  const save = find('save-library');
  const help = find('library-cover-help');
  help.textContent = 'Preparando a imagem…';
  save.disabled = true;
  let bitmap;
  try {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12_000_000) {
      throw new Error(coverInstructions);
    }
    bitmap = await createImageBitmap(file);
    if (revision !== coverRevision || !find('library-dialog').open) return;
    const canvas = element('canvas');
    canvas.width = 1440;
    canvas.height = 480;
    const context = canvas.getContext('2d');
    const scale = Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height);
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    context.fillStyle = '#181818';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    let image = '';
    for (const quality of [0.84, 0.7, 0.56, 0.4]) {
      image = Library.validCover(canvas.toDataURL('image/jpeg', quality));
      if (image) break;
    }
    if (!image) throw new Error('Escolha uma imagem menor para a capa.');
    coverDraft = image;
    showCoverDraft();
    help.textContent = 'Prévia pronta. Salve a biblioteca para usar esta capa.';
  } catch (error) {
    if (revision !== coverRevision) return;
    event.target.value = '';
    help.textContent = error instanceof DOMException ? 'Não foi possível abrir essa imagem.' : error.message;
  } finally {
    bitmap?.close();
    if (revision === coverRevision) save.disabled = false;
  }
}

function openLibraryEditor(library) {
  if (!exitInlineEditor()) return;
  stopScroll();
  showLibrary(false);
  editingLibrary = library?.id ?? null;
  const form = find('library-form');
  find('library-form-title').textContent = library ? 'Editar biblioteca' : 'Nova biblioteca';
  form.elements.name.value = library?.name ?? '';
  coverRevision++;
  coverDraft = Library.validCover(library?.cover);
  find('library-cover-file').value = '';
  find('library-cover-help').textContent = coverInstructions;
  find('save-library').disabled = false;
  showCoverDraft();
  find('library-dialog').showModal();
  form.elements.name.focus();
}

function saveLibraryName(event) {
  event.preventDefault();
  if (find('save-library').disabled) return;
  const input = event.currentTarget.elements.name;
  if (!validateTrimmed([input])) return;
  const name = input.value.trim();
  const current = state.libraries.find(library => library.id === editingLibrary);
  find('library-dialog').close();
  if (current) {
    current.name = name;
    current.cover = coverDraft;
    saveLibrary();
    renderLibrary();
    renderPlayer();
  } else {
    const id = newId();
    state.libraries.push({ id, name, cover: coverDraft, youtube: '', practice: { bpm: 84, meter: 4 }, songOrder: [],
      font: state.font, speed: state.speed, viewMode: state.viewMode, showDegrees: state.showDegrees, display: { ...state.display } });
    selectLibrary(id);
  }
  notify('Biblioteca salva.');
}

function videoOwner() {
  const song = activeSong();
  if (song) {
    const context = currentContext();
    return { song: true, record: song, context, settings: context ? songPractice(song, context) : song };
  }
  const library = workingLibrary();
  return library ? { song: false, record: library } : null;
}

function currentVideo() {
  const owner = videoOwner();
  const own = Library.youtube((owner?.settings ?? owner?.record)?.youtube);
  if (own) return { ...own, inherited: false };
  if (!owner?.song) return null;
  const inherited = Library.youtube(owner.context ? owner.record.youtube : null) ?? Library.youtube(workingLibrary()?.youtube);
  return inherited ? { ...inherited, inherited: true } : null;
}

function stopVideo() {
  if (!mountedVideo) return;
  mountedVideo = '';
  const slot = find('video-slot');
  slot.replaceChildren();
  slot.hidden = true;
  const button = find('toggle-video');
  setIcon(button.firstElementChild, 'play');
  find('toggle-video-label').textContent = 'Reproduzir';
}

function renderVideo() {
  const reference = currentVideo();
  const owner = videoOwner();
  if (mountedVideo && mountedVideo !== reference?.url) stopVideo();
  const details = find('video-description');
  details.textContent = reference ? (reference.inherited ? 'Referência da biblioteca.' : reference.playlist ? 'Playlist de ensaio.' : 'Vídeo de ensaio.')
    : 'Adicione um vídeo ou uma playlist para tocar junto.';
  const link = find('open-video');
  link.hidden = !reference;
  if (reference) link.href = reference.url;
  else link.removeAttribute('href');
  find('toggle-video').hidden = !reference;
  const edit = find('edit-video');
  edit.hidden = !owner;
  edit.textContent = (owner?.settings ?? owner?.record)?.youtube ? 'Editar link' : 'Adicionar link';
}

function toggleVideo() {
  if (mountedVideo) {
    stopVideo();
    return;
  }
  const reference = currentVideo();
  if (!reference) return;
  const player = element('iframe');
  player.title = 'Player de ensaio do YouTube';
  player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  player.allowFullscreen = true;
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  player.src = reference.embed;
  const slot = find('video-slot');
  slot.replaceChildren(player);
  slot.hidden = false;
  mountedVideo = reference.url;
  const button = find('toggle-video');
  setIcon(button.firstElementChild, 'close');
  find('toggle-video-label').textContent = 'Fechar vídeo';
}

function editVideo() {
  const owner = videoOwner();
  if (!owner) return;
  editingVideo = { song: owner.song, id: owner.record.id, context: owner.context ?? null };
  const input = find('video-form').elements.link;
  input.value = (owner.settings ?? owner.record).youtube ?? '';
  find('video-owner').textContent = owner.song ? owner.record.title + (owner.context ? ' · ' + libraryName(owner.context) : '') : owner.record.name;
  find('video-form-help').textContent = owner.song
    ? 'Deixe o campo vazio para usar a referência da biblioteca.'
    : 'O link fica disponível nas cifras que usarem a referência da biblioteca.';
  find('video-dialog').showModal();
  input.focus();
}

function saveVideo(event) {
  event.preventDefault();
  if (!editingVideo) return;
  const records = editingVideo.song ? state.songs : state.libraries;
  const owner = records.find(item => item.id === editingVideo.id);
  if (!owner) {
    find('video-dialog').close();
    notify('A biblioteca ou cifra não está mais disponível.');
    return;
  }
  const value = event.currentTarget.elements.link.value.trim();
  const reference = Library.youtube(value);
  if (value && !reference) {
    find('video-form-help').textContent = 'Cole o endereço de um vídeo ou playlist do YouTube.';
    return;
  }
  const target = editingVideo.song && editingVideo.context ? songPractice(owner, editingVideo.context) : owner;
  target.youtube = reference?.url ?? '';
  find('video-dialog').close();
  saveLibrary();
  renderVideo();
  notify('Referência do YouTube salva.');
}

function updateEditorPreview() {
  if (!shell.songForm.elements.key.value) {
    find('editor-preview-key').textContent = 'Selecione o tom dos acordes para ver a prévia.';
    const preview = find('editor-chart');
    preview.splitLines = null;
    preview.splitLayoutKey = null;
    preview.replaceChildren();
    return;
  }
  const fields = shell.songForm.elements;
  find('editor-preview-key').textContent = 'Tom original · ' + Music.label(fields.originalKey.value)
    + ' · Texto em ' + Music.label(fields.key.value);
  const preview = find('editor-chart');
  preview.style.setProperty('--chart-size', viewPreferences().font + 'px');
  renderSongChart(preview, { key: fields.key.value, chart: fields.chart.value }, { offset: 0 });
}

function preparePastedSong() {
  try {
    applyImportedChart(find('song-paste-text').value);
    find('song-paste-step').hidden = true;
    find('song-edit-fields').hidden = false;
    shell.songForm.elements.title.focus();
  } catch (error) {
    find('song-paste-status').textContent = error.message;
  }
}

function applyImportedChart(text) {
  const imported = Music.importChartText(text);
  if (inlineEditorOpen()) editorDirty = true;
  const fields = shell.songForm.elements;
  fields.chart.value = imported.chart;
  if (imported.title) fields.title.value = imported.title.slice(0, 120);
  if (imported.artist) fields.artist.value = imported.artist.slice(0, 120);
  if (imported.key) {
    fields.key.value = imported.key;
    fields.originalKey.value = imported.key;
  }
  if (imported.bpm) fields.bpm.value = imported.bpm;
  fillEditorTargets();
  updateEditorPreview();
  find('song-import-status').textContent = 'Texto importado para edição. '
    + (imported.key ? 'Tom identificado · ' + Music.label(imported.key) + '. ' : 'Confirme o tom dos acordes e o tom original. ')
    + 'Revise os campos e clique em Salvar cifra para enviar ao Drive.';
}

async function importSongFile(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const status = find('song-import-status');
  if (file.size > 500_000 || !/\.(?:txt|cho|chordpro|pro)$/i.test(file.name)) {
    status.textContent = 'Escolha um arquivo TXT ou ChordPro de até 500 KB.';
    return;
  }
  if (shell.songForm.elements.chart.value.trim()
    && !window.confirm('Substituir o texto atual do editor pelo arquivo?')) return;
  const editorId = editingSong;
  const previousText = shell.songForm.elements.chart.value;
  try {
    const text = await file.text();
    if ((!shell.songDialog.open && !inlineEditorOpen()) || editorId !== editingSong || previousText !== shell.songForm.elements.chart.value) {
      status.textContent = 'O editor mudou durante a leitura. Selecione o arquivo novamente.';
      return;
    }
    applyImportedChart(text);
  } catch (error) {
    status.textContent = error.message || 'Não foi possível ler a cifra.';
  }
}

function fillEditorTargets() {
  const { key } = shell.songForm.elements;
  const picker = find('edit-target-key');
  const original = key.value;
  if (!original) {
    picker.replaceChildren(new Option('Selecione o tom do texto primeiro', ''));
    find('apply-song-transpose').disabled = true;
    return;
  }
  const suffix = original.endsWith('m') ? 'm' : '';
  const options = Music.keyOptions.map(note => note + suffix).filter(note => note !== original);
  picker.replaceChildren(new Option('Escolher tonalidade', ''), ...options.map(note => new Option(Music.label(note), note)));
  find('apply-song-transpose').disabled = true;
  find('edit-transpose-status').textContent = 'O tom dos acordes informa a tonalidade atual do texto. Aplicar transpõe os acordes para o destino escolhido.';
}

function applyEditorTransposition() {
  const { key, chart } = shell.songForm.elements;
  const target = find('edit-target-key').value;
  if (!target || !validateTrimmed([chart])) return;
  const text = Music.transposeChartText(chart.value, key.value, Music.keyOffset(key.value, target));
  if (text === chart.value) {
    find('edit-transpose-status').textContent = 'Use linhas de acordes ou acordes entre colchetes para aplicar a transposição.';
    return;
  }
  chart.value = text;
  key.value = target;
  if (inlineEditorOpen()) editorDirty = true;
  updateEditorPreview();
  fillEditorTargets();
  find('edit-transpose-status').textContent = 'Acordes transpostos para ' + Music.label(target) + '. Salve a cifra para guardar a mudança.';
}

function renderFolderOrder() {
  const list = find('folder-order');
  find('folder-order-block').hidden = !folderOrder.length;
  const songsById = new Map(state.songs.map(song => [song.id, song]));
  list.replaceChildren(...folderOrder.map((id, index) => {
    const label = songsById.get(id).title;
    const item = element('li');
    const row = element('div', 'order-row');
    row.append(element('span', '', label));
    for (const [step, symbol, action] of orderDirections) {
      const button = element('button', 'icon-button small');
      const next = index + step;
      button.setAttribute('aria-label', action + ' ' + label);
      button.disabled = next < 0 || next >= folderOrder.length;
      setIcon(button, symbol);
      button.addEventListener('click', () => {
        [folderOrder[index], folderOrder[next]] = [folderOrder[next], folderOrder[index]];
        renderFolderOrder();
        const controls = list.children[next].querySelectorAll('button');
        const preferred = controls[step < 0 ? 0 : 1];
        (preferred.disabled ? controls[step < 0 ? 1 : 0] : preferred).focus();
      });
      row.append(button);
    }
    item.append(row);
    return item;
  }));
}

function validateTrimmed(fields) {
  const invalid = fields.find(field => !field.value.trim());
  if (!invalid) return true;
  invalid.setCustomValidity('Preencha este campo.');
  invalid.reportValidity();
  invalid.addEventListener('input', () => invalid.setCustomValidity(''), { once: true });
  return false;
}

function saveSong(event) {
  event.preventDefault();
  const fields = shell.songForm.elements;
  if (!validateTrimmed([fields.title, fields.chart])) return;
  const data = new FormData(shell.songForm);
  const sourceInput = data.get('source').trim();
  const source = Library.validSource(sourceInput);
  if (sourceInput && !source) {
    fields.source.setCustomValidity('Use um link que comece com https:// ou http://.');
    fields.source.reportValidity();
    fields.source.addEventListener('input', () => fields.source.setCustomValidity(''), { once: true });
    return;
  }
  const current = state.songs.find(song => song.id === editingSong);
  const id = current?.id ?? newId();
  const song = {
    id,
    libraryIds: data.getAll('libraries').filter(id => concreteLibrary(id)),
    libraryId: data.getAll('libraries').find(id => concreteLibrary(id)) ?? null,
    title: data.get('title').trim(),
    artist: data.get('artist').trim(),
    key: data.get('key'),
    originalKey: data.get('originalKey'),
    source,
    youtube: current?.youtube ?? '',
    bpm: Number(data.get('bpm')),
    chart: data.get('chart').replace(/\s+$/, ''),
    favorite: current?.favorite ?? false,
    example: Boolean(current?.example && current.title === data.get('title').trim() && current.chart === data.get('chart').replace(/\s+$/, ''))
  };

  leaveSplit();
  stopPractice();
  if (current) {
    const adjust = settings => {
      if (!settings) return;
      // Preserve the target key of each arrangement when the underlying chord text is transposed.
      if (Music.transposeKey(current.key) !== Music.transposeKey(song.key)) {
        const target = Music.transposeKey(current.key, settings.offset ?? 0);
        settings.offset = Music.keyOffset(song.key, target);
      }
      if (current.bpm !== song.bpm && settings.bpm === current.bpm) settings.bpm = song.bpm;
    };
    adjust(state.practice[id]);
    for (const settings of Object.values(state.practiceByLibrary)) adjust(settings[id]);
  }
  state.songs = current ? state.songs.map(item => item.id === id ? song : item) : [song, ...state.songs];
  const members = data.getAll('folders');
  for (const folder of state.folders) {
    const belongs = members.includes(folder.id);
    if (belongs && !folder.songIds.includes(id)) folder.songIds.push(id);
    if (!belongs) folder.songIds = folder.songIds.filter(songId => songId !== id);
  }
  if (libraryScope !== allLibraries && !songLibraries(song).includes(libraryScope) && !inCollection().some(item => item.id === id)) {
    libraryScope = allLibraries;
    collection = 'all';
  }
  setReadingSong(id);
  if (librarySongs().some(item => item.id === id) && !inCollection().some(item => item.id === id)) collection = 'all';
  shell.search.value = '';
  closeSongEditor();
  saveLibrary();
  renderLibrary();
  renderPlayer();
  window.scrollTo(0, 0);
  notify('Cifra salva.');
}

function saveFolder(event) {
  event.preventDefault();
  if (!validateTrimmed([shell.folderForm.elements.name])) return;
  const data = new FormData(shell.folderForm);
  const libraryId = find('playlist-library').value;
  if (!libraryId || libraryId === 'principal' || !libraryName(libraryId)) { notify('Escolha a biblioteca da playlist.'); return; }
  const allowed = new Set(state.songs.map(song => song.id));
  const folder = { id: editingFolder ?? newId(), libraryId, name: data.get('name').trim(), songIds: folderOrder.filter(id => allowed.has(id)) };
  state.folders = editingFolder ? state.folders.map(item => item.id === folder.id ? folder : item) : [...state.folders, folder];
  shell.folderDialog.close();
  shell.search.value = '';
  libraryScope = libraryId;
  selectCollection(folder.id);
  saveLibrary();
  notify('Playlist salva.');
}

function askDeletion(type, id) {
  if (!id) return;
  deletion = { type, id };
  const isSong = type === 'song';
  const record = isSong ? state.songs.find(item => item.id === id) : state.folders.find(item => item.id === id);
  find('confirm-title').textContent = isSong ? 'Excluir cifra?' : 'Excluir playlist?';
  find('confirm-message').textContent = isSong
    ? '“' + record.title + '” será removida de todas as bibliotecas e playlists.'
    : '“' + record.name + '” será removida. Suas cifras continuam na biblioteca.';
  shell.confirmDialog.returnValue = '';
  shell.confirmDialog.showModal();
}

function finishDeletion() {
  if (shell.confirmDialog.returnValue !== 'delete' || !deletion) return;
  const { type, id } = deletion;
  deletion = null;
  stopPractice();
  if (type === 'song') {
    if (shell.songDialog.open || inlineEditorOpen()) closeSongEditor();
    state.songs = state.songs.filter(song => song.id !== id);
    for (const folder of state.folders) folder.songIds = folder.songIds.filter(songId => songId !== id);
    delete state.practice[id];
    for (const settings of Object.values(state.practiceByLibrary)) delete settings[id];
    for (const library of state.libraries) if (library.songOrder) library.songOrder = library.songOrder.filter(songId => songId !== id);
    for (const plan of [state.stagePlan, state.generalStagePlan, ...Object.values(state.stagePlansByLibrary)]) if (plan?.songIds) plan.songIds = plan.songIds.filter(songId => songId !== id);
    saveLibrary();
    selectCollection(collection);
    notify('Cifra excluída.');
  } else {
    if (shell.folderDialog.open) shell.folderDialog.close();
    state.folders = state.folders.filter(folder => folder.id !== id);
    saveLibrary();
    selectCollection('all');
    notify('Playlist excluída.');
  }
}

const chartScrolls = new Map();
const scrollFactors = [[.25, '¼×'], [.5, '½×'], [1, '1×'], [2, '2×'], [4, '4×']];
const scrollFactor = settings => scrollFactors.some(([value]) => value === settings?.scrollFactor) ? settings.scrollFactor : 1;

function setRunning(button, label, running, offText, onText) {
  button.setAttribute('aria-pressed', String(running));
  setIcon(button.firstElementChild, running ? 'pause' : 'play');
  label.textContent = running ? onText : offText;
}

function fillScrollFactors(select, value) {
  select.replaceChildren(...scrollFactors.map(([factor, label]) => new Option(label, String(factor))));
  select.value = String(scrollFactor({ scrollFactor: value }));
}
function formatScrollBpm(settings) {
  return Number((settings.bpm * scrollFactor(settings)).toFixed(2)).toLocaleString('pt-BR');
}
function updateScrollTempo() {
  const settings = practice();
  find('scroll-factor').value = String(scrollFactor(settings));
  find('scroll-bpm').textContent = formatScrollBpm(settings) + ' BPM';
  find('reader-scroll').title = 'Rolagem em ' + formatScrollBpm(settings) + ' BPM';
}
function updateSpeed() {
  shell.speed.value = viewPreferences().speed;
  find('speed-value').value = viewPreferences().speed + ' / 8';
  shell.speed.setAttribute('aria-valuetext', viewPreferences().speed + ' de 8');
}
function scrollPixelsPerSecond(settings, speed, lineHeight) {
  return settings.bpm * scrollFactor(settings) / 60 * lineHeight * speed / 6;
}
function chartEnd(chart) {
  return Math.max(0, chart.scrollHeight - chart.clientHeight);
}
function stepChartScroll(chart, job, time) {
  if (chartScrolls.get(chart) !== job) return;
  if (!chart.isConnected || chart.clientHeight < 1) return stopChartScroll(chart);
  const elapsed = job.time === null ? 0 : Math.min(time - job.time, 80);
  job.time = time;
  if (Math.abs(chart.scrollTop - job.last) >= 2) job.target = chart.scrollTop;
  const end = chartEnd(chart);
  if (chart.scrollTop >= end - 1) return stopChartScroll(chart);
  const lineHeight = parseFloat(getComputedStyle(chart).lineHeight) || 25;
  job.target = Math.min(end, job.target + elapsed * scrollPixelsPerSecond(job.settings(), viewPreferences().speed, lineHeight) / 1000);
  chart.scrollTop = job.target;
  job.last = chart.scrollTop;
  job.frame = requestAnimationFrame(next => stepChartScroll(chart, job, next));
}
function stopChartScroll(chart) {
  const job = chartScrolls.get(chart);
  if (!job) return;
  chartScrolls.delete(chart);
  cancelAnimationFrame(job.frame);
  job.update(false);
}
function stopScroll() {
  for (const chart of [...chartScrolls.keys()]) stopChartScroll(chart);
}
function toggleChartScroll(chart, settings, update) {
  if (chartScrolls.has(chart)) return stopChartScroll(chart);
  if (chart.scrollTop >= chartEnd(chart) - 1) {
    notify('Você chegou ao fim da cifra.');
    return;
  }
  const job = { time: null, target: chart.scrollTop, last: chart.scrollTop, settings, update, frame: 0 };
  chartScrolls.set(chart, job);
  update(true);
  job.frame = requestAnimationFrame(time => stepChartScroll(chart, job, time));
}
function toggleScroll() {
  if (!stage || !activeSong() || splitIds.length) return;
  toggleChartScroll(shell.chart, practice, running => {
    document.body.classList.toggle('is-scrolling', running);
    setRunning(find('reader-scroll'), find('reader-scroll-label'), running, 'Rolar', 'Pausar');
    setRunning(find('toggle-scroll'), find('scroll-label'), running, 'Iniciar rolagem', 'Pausar rolagem');
  });
}

let audio;
let audioOutput;
let metroRunning = false;
let metroStarting = false;
let metroRevision = 0;
let metroTimer = 0;
let nextTick = 0;
let nextBeat = 0;
let visualTimers = new Set();
let tapTimes = [];

function refreshTempo() {
  const bpm = practice().bpm;
  shell.tempo.value = bpm;
  find('song-tempo').textContent = bpm + ' BPM';
  find('slower-tempo').disabled = bpm <= 30;
  find('faster-tempo').disabled = bpm >= 300;
  updateScrollTempo();
}

function changeTempo(value, fromTap = false) {
  const settings = practice();
  const number = Number(value);
  settings.bpm = Number.isFinite(number) && number > 0 ? Music.clamp(Math.round(number), 30, 300) : settings.bpm;
  if (!fromTap) tapTimes = [];
  refreshTempo();
  saveLibrary();
}

function showBeats() {
  const count = Number(shell.meter.value);
  shell.beats.replaceChildren(...Array.from({ length: count }, (_, index) => element('span', index === 0 ? 'beat first' : 'beat')));
}

function playTick(time, beat) {
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const downbeat = beat === 0;
  oscillator.frequency.value = downbeat ? 1450 : 980;
  volume.gain.setValueAtTime(downbeat ? .24 : .15, time);
  volume.gain.exponentialRampToValueAtTime(.001, time + .05);
  oscillator.connect(volume).connect(audioOutput);
  oscillator.start(time);
  oscillator.stop(time + .052);
  const timer = setTimeout(() => {
    visualTimers.delete(timer);
    for (const [index, dot] of Array.from(shell.beats.children).entries()) {
      dot.classList.toggle('active', index === beat);
    }
  }, Math.max(0, (time - audio.currentTime) * 1000));
  visualTimers.add(timer);
}

function scheduleTicks() {
  const { bpm, meter } = practice();
  if (nextTick < audio.currentTime - .15) nextTick = audio.currentTime + .02;
  while (nextTick < audio.currentTime + .095) {
    playTick(Math.max(audio.currentTime, nextTick), nextBeat);
    nextTick += 60 / bpm;
    nextBeat = (nextBeat + 1) % meter;
  }
}

async function toggleMetronome() {
  if (metroRunning || metroStarting) {
    stopMetronome();
    return;
  }
  const revision = ++metroRevision;
  metroStarting = true;
  try {
    if (!audio) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error('AudioContext indisponível.');
      audio = new AudioContext();
    }
    await audio.resume();
    if (revision !== metroRevision) return;
    audioOutput = audio.createGain();
    audioOutput.connect(audio.destination);
    nextTick = audio.currentTime + .02;
    nextBeat = 0;
    metroRunning = true;
    scheduleTicks();
    metroTimer = setInterval(scheduleTicks, 25);
    setRunning(find('toggle-metro'), find('metro-label'), true, 'Iniciar', 'Pausar');
  } catch {
    if (revision !== metroRevision) return;
    stopMetronome();
    notify('O navegador não conseguiu iniciar o áudio.');
  } finally {
    if (revision === metroRevision) metroStarting = false;
  }
}

function stopMetronome() {
  metroRevision++;
  metroStarting = metroRunning = false;
  clearInterval(metroTimer);
  if (audioOutput) {
    audioOutput.disconnect();
    audioOutput = null;
  }
  for (const timer of visualTimers) clearTimeout(timer);
  visualTimers.clear();
  for (const dot of shell.beats.children) dot.classList.remove('active');
  setRunning(find('toggle-metro'), find('metro-label'), false, 'Iniciar', 'Pausar');
}

function tapTempo() {
  const now = performance.now();
  if (now - (tapTimes.at(-1) ?? 0) > 2300) tapTimes = [];
  tapTimes.push(now);
  if (tapTimes.length > 6) tapTimes.shift();
  if (tapTimes.length < 2) return;
  const interval = (now - tapTimes[0]) / (tapTimes.length - 1);
  if (interval > 0) changeTempo(60000 / interval, true);
}

function stopPractice() {
  stopScroll();
  stopMetronome();
  tapTimes = [];
}

function applyDisplay() {
  const { metronome, scroll, video } = viewPreferences().display;
  const overview = isLibraryHome();
  const hasSong = Boolean(activeSong());
  const stageTools = stage && hasSong && !splitIds.length;
  const showMetronome = stageTools && metronome;
  const showScrollPanel = stageTools && scroll;
  const showVideo = stageTools && video && Boolean(videoOwner());
  find('display-metro').checked = metronome;
  find('display-scroll').checked = scroll;
  find('display-video').checked = video;
  find('open-display').hidden = !stage;
  find('open-split').hidden = !stageTools;
  document.querySelector('.metronome').hidden = !showMetronome;
  document.querySelector('.scroll-card').hidden = !showScrollPanel;
  find('scroll-overview-tip').hidden = !overview;
  find('toggle-scroll').disabled = !hasSong;
  find('reader-scroll').hidden = !showScrollPanel;
  find('practice-tools').hidden = !showMetronome && !showScrollPanel;
  find('mobile-tools').hidden = !stageTools || (!showMetronome && !showScrollPanel);
  find('video-card').hidden = !showVideo;
  if (!showVideo) stopVideo();
  if (!showScrollPanel) stopChartScroll(shell.chart);
  if (!scroll || !stage) stopScroll();
  if (!showMetronome) stopMetronome();
  const inlineTools = !mobileLayout.matches;
  find('practice-side').hidden = !showVideo && (!inlineTools || (!showMetronome && !showScrollPanel));
  document.body.classList.toggle('without-tools', !showMetronome && !showScrollPanel && !showVideo);
}

function renderStagePlanner() {
  const query = searchable(find('stage-plan-search').value.trim());
  const visible = state.songs.filter(song => searchable(song.title + ' ' + song.artist).includes(query));
  fillChecks(find('stage-plan-choices'), visible.map(song => ({ id: song.id, text: song.title + ' · ' + songLibraryLabel(song) })), stageDraft, 'stage-song');
  if (!visible.length) find('stage-plan-choices').append(element('p', 'field-help', 'Nenhuma cifra encontrada.'));
  const byId = new Map(state.songs.map(song => [song.id, song]));
  stageDraft = stageDraft.filter(id => byId.has(id));
  const order = find('stage-plan-order');
  order.replaceChildren(...stageDraft.map((id, index) => {
    const item = element('li');
    const row = element('div', 'stage-order-row');
    const title = byId.get(id).title;
    row.append(element('span', '', (index + 1) + '. ' + title));
    for (const [delta, symbol, label] of orderDirections) {
      const button = element('button', 'icon-button small');
      const target = index + delta;
      setIcon(button, symbol);
      button.title = label + ' ' + title;
      button.setAttribute('aria-label', button.title);
      button.disabled = target < 0 || target >= stageDraft.length;
      button.addEventListener('click', () => {
        [stageDraft[index], stageDraft[target]] = [stageDraft[target], stageDraft[index]];
        renderStagePlanner();
      });
      row.append(button);
    }
    const remove = element('button', 'icon-button small');
    remove.title = 'Remover da sequência: ' + title;
    remove.setAttribute('aria-label', remove.title);
    setIcon(remove, 'close');
    remove.addEventListener('click', () => {
      stageDraft = stageDraft.filter(songId => songId !== id);
      find('stage-plan-source').value = '';
      renderStagePlanner();
    });
    row.append(remove);
    item.append(row);
    return item;
  }));
  const selected = state.folders.find(folder => folder.id === find('stage-plan-source').value);
  const changed = Boolean(selected && sameStageMembers(selected.songIds, stageDraft) && !sameStageOrder(selected.songIds, stageDraft));
  find('stage-plan-save-order-row').hidden = !changed;
  find('stage-plan-library').disabled = Boolean(selected);
  if (!changed) find('stage-plan-save-order').checked = false;
  find('stage-plan-empty').hidden = stageDraft.length > 0;
  find('stage-plan-start').disabled = stageDraft.length === 0;
}

function sameStageMembers(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every(id => b.includes(id));
}
function sameStageOrder(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((id, i) => id === b[i]);
}
function updateStageToolChoices() {
  const prefs = preferencesFor(stageDraftLibrary);
  find('stage-plan-metro').checked = prefs.display.metronome;
  find('stage-plan-scroll').checked = prefs.display.scroll;
  find('stage-plan-video').checked = prefs.display.video;
  find('stage-plan-library').value = stageDraftLibrary ?? '';
}
function openStagePlanner() {
  if (!exitInlineEditor()) return;
  stopScroll();
  showLibrary(false);
  stageDraftLibrary = currentContext();
  const savedPlan = stage ? state.stagePlan : stageDraftLibrary ? state.stagePlansByLibrary[stageDraftLibrary] : state.generalStagePlan;
  const linkedPlaylist = state.folders.find(folder => folder.id === savedPlan?.playlistId);
  const saved = savedPlan?.songIds ?? [];
  stageDraft = [...(linkedPlaylist && !sameStageMembers(linkedPlaylist.songIds, saved) ? linkedPlaylist.songIds : saved)];
  find('stage-plan-save-order').checked = false;
  const source = find('stage-plan-source');
  find('stage-plan-library').replaceChildren(new Option('Sem biblioteca', ''), ...state.libraries.filter(library => library.id !== 'principal').map(library => new Option(library.name, library.id)));
  source.replaceChildren(new Option('Sequência personalizada', ''), ...state.folders.map(folder => new Option(folder.name + ' · ' + songLibraryName(folder.libraryId), folder.id)));
  source.value = savedPlan?.playlistId ?? '';
  if (linkedPlaylist) stageDraftLibrary = concreteLibrary(linkedPlaylist.libraryId);
  find('stage-plan-search').value = '';
  updateStageToolChoices();
  find('stage-plan-start').textContent = stage ? 'Aplicar repertório' : 'Iniciar palco';
  renderStagePlanner();
  find('stage-plan-dialog').showModal();
}

function applyStagePlan(event) {
  event.preventDefault();
  const valid = new Set(state.songs.map(song => song.id));
  const songIds = [...new Set(stageDraft.filter(id => valid.has(id)))];
  if (!songIds.length) return;
  const target = stage && songIds.includes(readingId) ? readingId : songIds[0];
  const selected = state.folders.find(folder => folder.id === find('stage-plan-source').value);
  const selectedPlaylist = selected && sameStageMembers(selected.songIds, songIds) ? selected : null;
  if (selectedPlaylist && find('stage-plan-save-order').checked && !find('stage-plan-save-order-row').hidden) {
    selectedPlaylist.songIds = [...songIds];
  }
  const context = concreteLibrary(selectedPlaylist?.libraryId) ?? stageDraftLibrary;
  state.stagePlan = { songIds, playlistId: selectedPlaylist?.id ?? null, libraryId: context };
  if (context) state.stagePlansByLibrary[context] = { ...state.stagePlan, songIds: [...songIds] };
  else state.generalStagePlan = { ...state.stagePlan, songIds: [...songIds] };
  preferencesFor(context).display = { metronome: find('stage-plan-metro').checked, scroll: find('stage-plan-scroll').checked, video: find('stage-plan-video').checked };
  leaveSplit();
  stopPractice();
  libraryScope = allLibraries;
  collection = 'all';
  setReadingSong(target);
  find('stage-plan-dialog').close();
  setStage(true);
  saveLibrary();
  renderLibrary();
  renderPlayer();
}

function setStage(enabled) {
  const previousContext = currentContext();
  stage = Boolean(enabled && activeSong());
  if (stage && currentContext()) state.activeLibraryId = currentContext();
  showLibrary(false);
  document.body.classList.toggle('is-stage', stage);
  find('toggle-stage').hidden = !stage;
  find('stage-plan-edit').hidden = !stage;
  find('toggle-stage').setAttribute('aria-pressed', String(stage));
  find('sheet-label').textContent = stage ? activeSong().title : 'Cifra';
  if (!stage) {
    if (previousContext) libraryScope = previousContext;
    stopPractice();
    if (find('tools-dialog').open) find('tools-dialog').close();
  }
  positionTools();
  updatePlaylistNav();
  if (activeSong()) { renderLibrary(); renderPlayer(); }
  window.scrollTo(0, 0);
}

function exportLibrary() {
  const contents = new Blob([Library.copy(state)], { type: 'application/json' });
  const url = URL.createObjectURL(contents);
  const link = element('a');
  link.href = url;
  link.download = 'pasta-musical-' + new Date().toLocaleDateString('sv-SE') + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function importLibrary(event) {
  const input = event.target;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 24_000_000) throw new Error('A cópia é grande demais para importar.');
    const imported = Library.inspectBackup(await file.text());
    state = Library.merge(state, imported);
      saveLibrary();
    leaveSplit();
    renderLibrary();
    renderPlayer();
    find('data-dialog').close();
    notify('Cópia importada.');
  } catch (error) {
    notify(error instanceof SyntaxError ? 'O arquivo não é uma cópia válida.' : error.message);
  }
}

function applyTheme(theme) {
  const light = theme === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  for (const button of document.querySelectorAll('[data-theme-toggle]')) {
    const label = light ? 'Modo escuro' : 'Modo claro';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.querySelector('.theme-symbol').textContent = light ? '☾' : '☀';
    button.querySelector('.theme-label').textContent = label;
  }
}
try { applyTheme(localStorage.getItem('pasta-musical-theme')); } catch { applyTheme('dark'); }
for (const button of document.querySelectorAll('[data-theme-toggle]')) {
  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try { localStorage.setItem('pasta-musical-theme', next); } catch {}
    queueSplitFit();
  });
}
for (const node of document.querySelectorAll('[data-icon]')) setIcon(node, node.dataset.icon);
for (const [label, suffix] of [['Maior', ''], ['Menor', 'm']]) {
  const group = element('optgroup');
  group.label = label;
  group.append(...Music.keyOptions.map(key => new Option(Music.label(key + suffix), key + suffix)));
  find('song-key').append(group);
  find('song-original-key').append(group.cloneNode(true));
}
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => {
    if (button.dataset.close === 'song-dialog') {
      if (inlineEditorOpen()) exitInlineEditor();
      else closeSongEditor();
    } else find(button.dataset.close).close();
  });
}

find('home').addEventListener('click', () => {
  shell.search.value = '';
  showLibrary(false);
  selectCollection('all');
  window.scrollTo(0, 0);
});
find('toggle-library').addEventListener('click', () => {
  if (mobileLayout.matches) {
    showLibrary(!shell.library.classList.contains('is-open'));
  } else {
    document.body.classList.toggle('library-collapsed');
    updateLibraryToggle();
  }
});
find('overlay').addEventListener('click', () => {
  showLibrary(false);
  find('toggle-library').focus();
});
function positionTools() {
  const tools = find('practice-tools');
  const destination = mobileLayout.matches && !isLibraryHome() ? find('mobile-tool-slot') : find('practice-side');
  if (tools.parentElement !== destination) {
    const dialog = find('tools-dialog');
    if (dialog.open) dialog.close();
    destination.prepend(tools);
  }
  applyDisplay();
}

window.addEventListener('resize', queueSplitFit);
mobileLayout.addEventListener('change', () => {
  showLibrary(false);
  positionTools();
});
find('mobile-tools').addEventListener('click', () => {
  if (!stage || !activeSong()) {
    notify('Abra uma cifra para usar as ferramentas.');
    return;
  }
  showLibrary(false);
  applyDisplay();
  find('tools-dialog').showModal();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (shell.library.classList.contains('is-open')) {
    showLibrary(false);
    find('toggle-library').focus();
  } else {
    stopScroll();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopScroll();
});
shell.search.addEventListener('input', renderGlobalSearch);
find('library-choice').addEventListener('change', event => selectLibrary(event.target.value));
find('new-library').addEventListener('click', () => openLibraryEditor());
find('edit-library').addEventListener('click', () => openLibraryEditor(state.libraries.find(library => library.id === libraryScope)));
find('library-form').addEventListener('submit', saveLibraryName);
find('library-cover-file').addEventListener('change', updateCoverDraft);
find('remove-library-cover').addEventListener('click', () => {
  coverRevision++;
  coverDraft = '';
  find('library-cover-file').value = '';
  find('library-cover-help').textContent = coverInstructions;
  find('save-library').disabled = false;
  showCoverDraft();
});
find('edit-library-cover').addEventListener('click', () => openLibraryEditor(workingLibrary()));
find('edit-video').addEventListener('click', editVideo);
find('toggle-video').addEventListener('click', toggleVideo);
find('video-form').addEventListener('submit', saveVideo);
find('song-key').addEventListener('change', () => {
  fillEditorTargets();
  updateEditorPreview();
});
find('song-original-key').addEventListener('change', updateEditorPreview);
find('prepare-pasted-song').addEventListener('click', preparePastedSong);
find('song-paste-text').addEventListener('paste', event => {
  const text = event.clipboardData?.getData('text/plain');
  if (!text) return;
  event.preventDefault();
  find('song-paste-text').value = text;
  preparePastedSong();
});
find('manual-song').addEventListener('click', () => {
  find('song-paste-step').hidden = true;
  find('song-edit-fields').hidden = false;
  updateEditorPreview();
  shell.songForm.elements.title.focus();
});
shell.songForm.addEventListener('input', event => {
  if (inlineEditorOpen()) editorDirty = true;
  if (['chart', 'key', 'originalKey'].includes(event.target.name)) updateEditorPreview();
});
shell.songForm.addEventListener('change', () => { if (inlineEditorOpen()) editorDirty = true; });
shell.songDialog.addEventListener('close', () => { if (!inlineEditorOpen()) { editorDirty = false; editingSong = null; } });
find('import-song-file').addEventListener('click', () => find('song-import-file').click());
find('song-import-file').addEventListener('change', importSongFile);
find('organize-song-text').addEventListener('click', () => {
  try {
    applyImportedChart(shell.songForm.elements.chart.value);
  } catch (error) {
    find('song-import-status').textContent = error.message;
  }
});
// Library membership is independent of playlist membership.
find('song-library').addEventListener('change', () => { if (inlineEditorOpen()) editorDirty = true; });
find('playlist-library').addEventListener('change', () => renderPlaylistMembers(folderOrder));
find('edit-target-key').addEventListener('change', event => {
  find('apply-song-transpose').disabled = !event.target.value;
});
find('apply-song-transpose').addEventListener('click', applyEditorTransposition);
find('new-song').addEventListener('click', () => openSong());
find('empty-new').addEventListener('click', () => openSong());
find('edit-song').addEventListener('click', () => openSong(activeSong()));
find('quick-playlist-reader').addEventListener('click', () => openQuickPlaylist(activeSong()?.id));
find('add-playlist-songs').addEventListener('click', openPlaylistAdd);
find('add-playlist-songs-reader').addEventListener('click', openPlaylistAdd);
find('playlist-add-search').addEventListener('input', renderPlaylistAdd);
find('playlist-add-choices').addEventListener('change', event => {
  const input = event.target;
  if (input.tagName !== 'INPUT' || input.disabled) return;
  if (input.checked && !playlistAddDraft.includes(input.value)) playlistAddDraft.push(input.value);
  if (!input.checked) playlistAddDraft = playlistAddDraft.filter(id => id !== input.value);
  renderPlaylistAdd();
  [...find('playlist-add-choices').querySelectorAll('input')].find(box => box.value === input.value)?.focus();
});
find('playlist-add-form').addEventListener('submit', submitPlaylistAdd);
find('quick-playlist-form').addEventListener('submit', event => {
  event.preventDefault();
  const added = addSongToPlaylists(quickPlaylistSongId, new FormData(event.currentTarget).getAll('playlist'));
  find('quick-playlist-dialog').close();
  quickPlaylistSongId = null;
  if (added) { renderLibrary(); if (isLibraryHome()) renderOverview(); notify('Cifra adicionada à playlist.'); }
});
find('quick-new-playlist').addEventListener('click', () => {
  const id = quickPlaylistSongId;
  quickPlaylistSongId = null;
  find('quick-playlist-dialog').close();
  openFolder(undefined, id);
});
find('delete-reading-song').addEventListener('click', () => askDeletion('song', activeSong()?.id));
find('new-folder').addEventListener('click', () => openFolder());
find('edit-folder').addEventListener('click', () => openFolder(libraryPlaylists().find(item => item.id === collection)));
find('delete-active-playlist').addEventListener('click', () => askDeletion('folder', libraryPlaylists().find(item => item.id === collection)?.id));
find('delete-song').addEventListener('click', () => askDeletion('song', editingSong));
find('delete-folder').addEventListener('click', () => askDeletion('folder', editingFolder));
shell.confirmDialog.addEventListener('close', finishDeletion);
shell.songForm.addEventListener('submit', saveSong);
shell.folderForm.addEventListener('submit', saveFolder);
find('favorite').addEventListener('click', () => {
  const song = activeSong();
  song.favorite = !song.favorite;
  if (collection === 'favorites' && !song.favorite && librarySongs().includes(song)) {
    selectCollection('favorites');
  } else {
    saveLibrary();
    updateFavorite();
    renderLibrary();
  }
});
find('lower-key').addEventListener('click', () => changeKey(-1));
find('raise-key').addEventListener('click', () => changeKey(1));
find('key-value').addEventListener('change', event => {
  practice().offset = Number(event.target.value);
  saveLibrary();
  renderChart();
  renderSongs();
  renderGlobalSearch();
});
function toggleDegrees(event) {
  const mode = event.target.value;
  if (!['chords', 'both', 'degrees'].includes(mode)) return;
  viewPreferences().viewMode = mode;
  viewPreferences().showDegrees = mode !== 'chords';
  saveLibrary();
  renderChart();
  const songsById = new Map(state.songs.map(song => [song.id, song]));
  for (const panel of find('split-panels').querySelectorAll('.split-panel')) {
    renderSongChart(panel.querySelector('.split-chart'), songsById.get(panel.dataset.song));
  }
}
find('toggle-degrees').addEventListener('change', toggleDegrees);
find('split-degrees').addEventListener('change', toggleDegrees);
find('open-split').addEventListener('click', () => { if (stage) openSplitPicker(); });
find('change-split').addEventListener('click', openSplitPicker);
find('reset-split').addEventListener('click', () => find('split-panels').resetSplitLayout?.());
find('exit-split').addEventListener('click', () => {
  openSingleSong(splitIds.includes(readingId) ? readingId : splitIds[0]);
  find('open-split').focus();
});
find('split-form').addEventListener('submit', openSplit);
find('split-search').addEventListener('input', renderSplitChoices);
find('split-choices').addEventListener('change', event => {
  const input = event.target;
  if (input.checked && splitDraft.length < 3) splitDraft.push(input.value);
  if (!input.checked) splitDraft = splitDraft.filter(id => id !== input.value);
  updateSplitChoices();
});
find('playlist-prev').addEventListener('click', () => navigatePlaylist(-1));
find('playlist-next').addEventListener('click', () => navigatePlaylist(1));
find('folder-songs').addEventListener('change', event => {
  const input = event.target;
  if (input.checked) folderOrder.push(input.value);
  else folderOrder = folderOrder.filter(id => id !== input.value);
  renderFolderOrder();
});
find('smaller-text').addEventListener('click', () => changeFont(-2));
find('larger-text').addEventListener('click', () => changeFont(2));
fillScrollFactors(find('scroll-factor'), 1);
find('scroll-factor').addEventListener('change', () => {
  if (!activeSong()) return;
  practice().scrollFactor = Number(find('scroll-factor').value);
  updateScrollTempo();
  saveLibrary();
});
find('reader-scroll').addEventListener('click', toggleScroll);
find('toggle-scroll').addEventListener('click', () => {
  if (find('tools-dialog').open) find('tools-dialog').close();
  toggleScroll();
});
shell.speed.addEventListener('input', () => {
  viewPreferences().speed = Number(shell.speed.value);
  updateSpeed();
  saveLibrary();
});
find('slower-tempo').addEventListener('click', () => changeTempo(practice().bpm - 1));
find('faster-tempo').addEventListener('click', () => changeTempo(practice().bpm + 1));
shell.tempo.addEventListener('change', () => changeTempo(shell.tempo.value));
shell.tempo.addEventListener('keydown', event => {
  if (event.key === 'Enter') shell.tempo.blur();
});
shell.meter.addEventListener('change', () => {
  practice().meter = Number(shell.meter.value);
  nextBeat = 0;
  showBeats();
  saveLibrary();
});
find('tap').addEventListener('click', tapTempo);
find('toggle-metro').addEventListener('click', toggleMetronome);

find('open-display').addEventListener('click', () => { if (stage) find('display-dialog').showModal(); });
find('menu-stage').addEventListener('click', openStagePlanner);
find('stage-plan-edit').addEventListener('click', openStagePlanner);
find('toggle-stage').addEventListener('click', () => { setStage(false); renderLibrary(); renderPlayer(); });
find('stage-plan-search').addEventListener('input', renderStagePlanner);
find('stage-plan-source').addEventListener('change', event => {
  find('stage-plan-save-order').checked = false;
  const playlist = state.folders.find(folder => folder.id === event.target.value);
  if (playlist) {
    stageDraft = [...playlist.songIds];
    stageDraftLibrary = concreteLibrary(playlist.libraryId);
    updateStageToolChoices();
  }
  renderStagePlanner();
});
find('stage-plan-library').addEventListener('change', event => {
  if (find('stage-plan-source').value) return;
  stageDraftLibrary = concreteLibrary(event.target.value);
  updateStageToolChoices();
});
find('stage-plan-choices').addEventListener('change', event => {
  if (event.target.name !== 'stage-song') return;
  const id = event.target.value;
  if (event.target.checked && !stageDraft.includes(id)) stageDraft.push(id);
  else if (!event.target.checked) stageDraft = stageDraft.filter(songId => songId !== id);
  find('stage-plan-source').value = '';
  renderStagePlanner();
});
find('stage-plan-form').addEventListener('submit', applyStagePlan);
find('stage-jump').addEventListener('change', event => {
  if (!stage || !stageSongs().some(song => song.id === event.target.value)) return;
  openSingleSong(event.target.value);
});
for (const [id, name] of [['display-metro', 'metronome'], ['display-scroll', 'scroll'], ['display-video', 'video']]) {
  find(id).addEventListener('change', event => {
    viewPreferences().display[name] = event.target.checked;
    if (name === 'metronome' && !viewPreferences().display.metronome) stopMetronome();
    if (name === 'video') renderVideo();
    applyDisplay();
    saveLibrary();
  });
}
find('open-data').addEventListener('click', () => find('data-dialog').showModal());
async function saveDirectly() {
  const button = find('save-now');
  if (button.disabled) return;
  button.disabled = true;
  try {
    if (inlineEditorOpen() && editorDirty) {
      if (!shell.songForm.reportValidity()) return;
      saveSong({preventDefault(){}});
      if (inlineEditorOpen()) return;
    }
    if (button.dataset.saveState === 'expired' && navigator.onLine) {
      await sync.saveLocal();
      authorizeDrive();
      return;
    }
    if (!navigator.onLine) {
      const saved = await sync.saveLocal();
      notify(saved ? 'Salvo neste aparelho. O Drive será sincronizado quando a conexão voltar.' : 'Não foi possível salvar neste aparelho. Baixe uma cópia antes de sair.');
      return;
    }
    if (await sync.saveNow()) {
      notify('Salvo no Drive.');
      return;
    }
    const status = button.dataset.saveState;
    if (status === 'conflict') {
      if (window.confirm('O Drive tem outra versão. Quer salvar esta versão como a principal, mantendo uma cópia de segurança da versão anterior?')) {
        if (await sync.useCurrent()) {
          notify('Salvo no Drive. A versão anterior foi preservada.');
          return;
        }
      }
      notify(find('sync-description').textContent || 'As versões precisam ser revisadas. Nenhuma cifra foi apagada.');
    } else if (status === 'expired') {
      notify('A autorização do Google expirou. Reconecte o Drive para salvar.');
    } else {
      notify(find('sync-description').textContent || 'Ainda não foi salvo. Tente novamente.');
    }
  } finally {
    button.disabled = false;
  }
}
find('save-now').addEventListener('click', saveDirectly);
find('save-current-version').addEventListener('click', async () => {
  find('data-dialog').close();
  await saveDirectly();
});
find('google-menu').addEventListener('click', () => {
  if (!find('data-dialog').open) find('data-dialog').showModal();
});
function authorizeDrive() {
  if (!navigator.onLine) { notify('Você está offline. Conecte à internet para acessar o Google Drive.'); return; }
  if (GoogleDrive.connect()) {
    if (!driveOpen) {
      find('google-connect').disabled = true;
      find('google-login-status').textContent = 'Conclua a autorização na janela do Google.';
    }
  } else if (driveOpen) notify('Tente reconectar o Google Drive de novo.');
}
find('google-connect').addEventListener('click', authorizeDrive);
find('google-reconnect').addEventListener('click', authorizeDrive);
find('google-disconnect').addEventListener('click', () => {
  if ((sync.hasUnsaved() || (inlineEditorOpen() && editorDirty)) && !window.confirm('Há alterações ainda não salvas. Quer sair mesmo assim?')) return;
  leaving = true;
  OfflineLibrary.disable();
  GoogleDrive.disconnect();
  window.location.reload();
});
find('retry-sync').addEventListener('click', () => sync.check());
find('use-account').addEventListener('click', () => {
  if (window.confirm('Carregar a versão do Drive descarta alterações pendentes desta aba. Tem certeza de que você guardou uma cópia?')) sync.useAccount();
});
find('export-library').addEventListener('click', exportLibrary);
find('import-library').addEventListener('click', () => find('import-file').click());
find('import-file').addEventListener('change', importLibrary);
window.addEventListener('beforeunload', event => {
  if (leaving || (!sync.hasUnsaved() && !(inlineEditorOpen() && editorDirty))) return;
  event.preventDefault();
  event.returnValue = '';
});
window.addEventListener('pageshow', event => {
  if (event.persisted && driveOpen) sync.check();
});
window.addEventListener('offline', () => { if (driveOpen) sync.offline(); });
window.addEventListener('online', () => {
  if (driveOpen) sync.check();
});
document.addEventListener('visibilitychange', () => {
  if (driveOpen && !document.hidden && navigator.onLine) sync.check();
});

initLibraryResize();
initEditorResize();
find('editor-chart').fitSplitChart = () => reflowSplitChart(find('editor-chart'));
splitFitObserver?.observe(find('editor-chart'));
positionTools();
updateSpeed();
renderLibrary();
renderPlayer();
async function openCachedLibrary() {
  const account = OfflineLibrary.active();
  if (!account) return;
  GoogleDrive.localAccount(account);
  if (!(await sync.restoreLocal(account))) { GoogleDrive.disconnect(); return; }
  driveOpen = true;
  document.body.classList.remove('google-locked');
  find('google-login').hidden = true;
  positionTools();
}

async function startDrive() {
  await openCachedLibrary();
  GoogleDrive.start({
  ready() {
    if (driveOpen) { if (navigator.onLine) sync.expire(); else sync.offline(); }
    find('google-login-status').textContent = navigator.onLine ? 'Conecte a conta Google que vai guardar seu acervo.' : 'Abra e conecte este aparelho à internet pelo menos uma vez para preparar o acervo offline.';
    find('google-connect').disabled = false;
  },
  notice(message, canRetry = true) {
    if (driveOpen) notify(message);
    else {
      find('google-login-status').textContent = message;
      find('google-connect').disabled = !canRetry;
    }
  },
  async connected(user) {
    const connected = await sync.check();
    find('google-connect').disabled = false;
    if (!connected) return;
    OfflineLibrary.enable(user.permissionId);
    updateOfflineReady();
    const firstConnection = !driveOpen;
    driveOpen = true;
    document.body.classList.remove('google-locked');
    find('google-login').hidden = true;
    const name = find('google-account-name');
    name.textContent = user.emailAddress || '';
    name.hidden = !name.textContent;
    positionTools();
    if (firstConnection) find('home').focus();
  },
  expired: sync.expire
  });
}

let shellCached = false;
function updateOfflineReady() {
  const node = find('offline-ready');
  if (!node) return;
  node.hidden = !(shellCached && sync.cacheAvailable() && OfflineLibrary.active());
}
window.addEventListener('pasta-offline-saved', updateOfflineReady);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then(() => navigator.serviceWorker.ready).then(() => {
    shellCached = true;
    updateOfflineReady();
  }).catch(() => {});
}
startDrive();
