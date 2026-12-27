'use strict';

const Library = (() => {
  const format = 'pasta-musical';
  const primaryLibrary = { id: 'principal', name: 'Biblioteca principal' };

  function validId(id) {
    return typeof id === 'string' && /^[a-z0-9-]{1,128}$/i.test(id) && !Object.hasOwn(Object.prototype, id);
  }

  function validSource(source) {
    if (typeof source !== 'string') return '';
    try {
      const url = new URL(source);
      return /^(https?:)$/.test(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  function youtube(link) {
    if (typeof link !== 'string' || !link.trim() || link.length > 2048) return null;
    let url;
    try {
      url = new URL(link.trim());
    } catch {
      return null;
    }
    const host = url.hostname;
    const youtubeHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'www.youtube-nocookie.com'];
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port
      || (!youtubeHosts.includes(host) && host !== 'youtu.be')) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    const video = host === 'youtu.be' ? parts[0]
      : url.pathname === '/watch' ? url.searchParams.get('v')
        : ['shorts', 'live', 'embed'].includes(parts[0]) ? parts[1] : '';
    const list = url.searchParams.get('list');
    const validVideo = /^[a-z0-9_-]{11}$/i.test(video ?? '');
    const validPlaylist = /^[a-z0-9_-]{10,120}$/i.test(list ?? '');
    if (!validVideo && !validPlaylist) return null;
    if (!validVideo && !['/playlist', '/watch', '/embed', '/embed/videoseries'].includes(url.pathname)) return null;

    const page = new URL(validVideo ? 'https://www.youtube.com/watch' : 'https://www.youtube.com/playlist');
    const player = new URL(validVideo ? 'https://www.youtube-nocookie.com/embed/' + video : 'https://www.youtube-nocookie.com/embed');
    if (validVideo) page.searchParams.set('v', video);
    if (validPlaylist) {
      page.searchParams.set('list', list);
      player.searchParams.set('listType', 'playlist');
      player.searchParams.set('list', list);
    }
    const time = url.searchParams.get('t') ?? url.searchParams.get('start') ?? '';
    const units = /^(?:(\d{1,3})h)?(?:(\d{1,3})m)?(?:(\d{1,5})s?)?$/.exec(time);
    const seconds = units ? Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0) : 0;
    if (seconds && validVideo) {
      page.searchParams.set('t', String(seconds));
      player.searchParams.set('start', String(seconds));
    }
    player.searchParams.set('autoplay', '1');
    player.searchParams.set('playsinline', '1');
    return { url: page.href, embed: player.href, playlist: !validVideo };
  }

  function validCover(value) {
    return typeof value === 'string' && value.length <= 250_000
      && /^data:image\/jpeg;base64,[a-z0-9+/]+={0,2}$/i.test(value) ? value : '';
  }

  function tempoSettings(settings) {
    return {
      bpm: bounded(settings?.bpm, 30, 300, 84),
      meter: [2, 3, 4, 6].includes(settings?.meter) ? settings.meter : 4
    };
  }

  function normalize(data) {
    if (!Array.isArray(data?.songs) || !Array.isArray(data.folders)) {
      throw new Error('A cópia não contém uma biblioteca válida.');
    }
    const libraries = new Map([[primaryLibrary.id, { ...primaryLibrary }]]);
    if (Array.isArray(data.libraries)) {
      for (const library of data.libraries) {
        if (!validId(library?.id) || typeof library.name !== 'string' || !library.name.trim()) {
          throw new Error('A cópia contém uma biblioteca inválida.');
        }
        libraries.set(library.id, {
          id: library.id, name: library.name.trim().slice(0, 80),
          cover: validCover(library.cover), youtube: youtube(library.youtube)?.url ?? '',
          practice: tempoSettings(library.practice)
        });
      }
    }
    const defaultLibrary = primaryLibrary.id;
    const activeLibraryId = libraries.has(data.activeLibraryId) ? data.activeLibraryId : defaultLibrary;
    const ids = new Set();
    const songs = data.songs.map(song => {
      if (!validId(song?.id) || ids.has(song.id) || typeof song.title !== 'string' || !song.title.trim()
        || typeof song.chart !== 'string' || !/^[A-G][#b♯♭]?m?$/.test(song.key)) {
        throw new Error('A cópia contém uma cifra inválida.');
      }
      ids.add(song.id);
      return {
        id: song.id, libraryId: song.libraryId === null ? null : (libraries.has(song.libraryId) ? song.libraryId : defaultLibrary),
        title: song.title.slice(0, 120), chart: song.chart,
        artist: typeof song.artist === 'string' ? song.artist.slice(0, 120) : '',
        key: song.key,
        originalKey: typeof song.originalKey === 'string' && /^[A-G][#b♯♭]?m?$/.test(song.originalKey) ? song.originalKey : song.key,
        bpm: bounded(song.bpm, 30, 300, 84),
        source: validSource(song.source), youtube: youtube(song.youtube)?.url ?? '', favorite: !!song.favorite, example: !!song.example
      };
    });
    const songLibraries = new Map(songs.map(song => [song.id, song.libraryId]));
    const folderIds = new Set();
    const folders = data.folders.map(folder => {
      if (!validId(folder?.id) || folderIds.has(folder.id) || typeof folder.name !== 'string'
        || !folder.name.trim() || !Array.isArray(folder.songIds)) {
        throw new Error('A cópia contém uma playlist inválida.');
      }
      folderIds.add(folder.id);
      const libraryId = folder.libraryId === null ? null : (libraries.has(folder.libraryId) ? folder.libraryId : defaultLibrary);
      const songIds = [...new Set(folder.songIds.filter(id => songLibraries.has(id)))];
      return { id: folder.id, libraryId, name: folder.name.slice(0, 80), songIds };
    });
    const practice = {};
    for (const song of songs) {
      const settings = data.practice?.[song.id];
      if (!settings || typeof settings !== 'object') continue;
      practice[song.id] = {
        offset: bounded(settings.offset, -11, 11, 0),
        ...(Number.isInteger(settings.splitFont) ? { splitFont: bounded(settings.splitFont, 12, 36, 16) } : {}),
        ...([.25, .5, 1, 2, 4].includes(settings.scrollFactor) ? { scrollFactor: settings.scrollFactor } : {}),
        bpm: bounded(settings.bpm, 30, 300, song.bpm),
        meter: [2, 3, 4, 6].includes(settings.meter) ? settings.meter : 4
      };
    }
    return {
      songs, folders, practice, libraries: [...libraries.values()], activeLibraryId,
      stagePlan: { songIds: [...new Set((Array.isArray(data.stagePlan?.songIds) ? data.stagePlan.songIds : []).filter(id => songLibraries.has(id)))], playlistId: folders.some(folder => folder.id === data.stagePlan?.playlistId) ? data.stagePlan.playlistId : null },
      activeId: songLibraries.has(data.activeId) ? data.activeId
        : songs.find(song => song.libraryId === activeLibraryId)?.id ?? null,
      rehearsal: tempoSettings(data.rehearsal),
      font: bounded(data.font, 12, 36, 16),
      speed: bounded(data.speed, 1, 8, 3),
      showDegrees: Boolean(data.showDegrees),
      display: {
        metronome: data.display?.metronome !== false,
        scroll: data.display?.scroll !== false,
        video: data.display?.video !== false
      }
    };
  }

  function bounded(value, min, max, fallback) {
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  }

  function inspectBackup(text) {
    const document = JSON.parse(text);
    if (document?.format !== format || document.version !== 1) {
      throw new Error('Escolha uma cópia gerada pela Pasta Musical.');
    }
    return normalize(document.state);
  }

  function merge(current, imported) {
    const libraries = new Map(current.libraries.map(library => [library.id, library]));
    for (const library of imported.libraries) {
      const existing = libraries.get(library.id);
      if (!existing) libraries.set(library.id, library);
      else if (!existing.cover || !existing.youtube) {
        libraries.set(library.id, { ...existing, cover: existing.cover || library.cover, youtube: existing.youtube || library.youtube });
      }
    }
    const songs = new Map(current.songs.map(song => [song.id, song]));
    const practice = { ...current.practice };
    for (const song of imported.songs) {
      const existing = songs.get(song.id);
      if (existing && !existing.example) {
        if (!existing.youtube && song.youtube) songs.set(song.id, { ...existing, youtube: song.youtube });
        continue;
      }
      songs.set(song.id, song);
      if (imported.practice[song.id]) practice[song.id] = imported.practice[song.id];
    }

    const folders = new Map(current.folders.map(folder => [folder.id, folder]));
    for (const folder of imported.folders) {
      const existing = folders.get(folder.id);
      const libraryId = existing ? existing.libraryId : folder.libraryId;
      const additions = [...(existing?.songIds ?? []), ...folder.songIds];
      const songIds = [...new Set(additions.filter(id => songs.has(id)))];
      folders.set(folder.id, { ...(existing ?? folder), songIds });
    }

    return { ...current, practice, libraries: [...libraries.values()], songs: [...songs.values()], folders: [...folders.values()] };
  }

  function copy(state) {
    return JSON.stringify({ format, version: 1, state });
  }

  function synchronize({ current, replace, status }) {
    let revision = null;
    let dirty = false;
    let loaded = false;
    let conflict = false;
    let expired = false;
    let generation = 0;
    let timer;
    let checkTask = null;
    let writeTask = null;
    let draftChecked = false;
    const draftKey = 'pasta-musical-pending-acervo-v1';

    function pending() {
      const account = GoogleDrive.accountKey();
      if (!account) return null;
      try {
        const record = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
        if (record?.account === account && (record.revision === null || typeof record.revision === 'string')) {
          return { revision: record.revision, state: inspectBackup(record.data) };
        }
      } catch {}
      return null;
    }

    function persistDraft() {
      if (!dirty) return;
      const account = GoogleDrive.accountKey();
      if (!account) return;
      try {
        sessionStorage.setItem(draftKey, JSON.stringify({ account, revision, data: copy(current()) }));
      } catch {}
    }

    function clearDraft() {
      try {
        const record = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
        if (record?.account === GoogleDrive.accountKey()) sessionStorage.removeItem(draftKey);
      } catch {}
    }

    function expire() {
      expired = true;
      loaded = false;
      persistDraft();
      status('expired');
    }

    function failure(error) {
      loaded = false;
      persistDraft();
      if (error instanceof GoogleDrive.Expired) expire();
      else status('local', error instanceof GoogleDrive.DriveError ? error.message : '');
    }

    function write() {
      if (writeTask) return writeTask;
      if (!loaded || !dirty || checkTask || conflict || expired) return Promise.resolve(!dirty && loaded && !conflict);
      const snapshot = generation;
      status('writing');
      persistDraft();
      writeTask = (async () => {
        try {
          const result = await GoogleDrive.write(revision, current());
          if (result.conflict) {
            conflict = true;
            status('conflict');
            return false;
          }
          revision = result.revision;
          dirty = generation !== snapshot;
          if (dirty) persistDraft(); else clearDraft();
          status(dirty ? 'writing' : 'saved');
          return true;
        } catch (error) {
          failure(error);
          return false;
        }
      })().finally(() => {
        writeTask = null;
        if (loaded && dirty && !conflict && !expired) schedule();
      });
      return writeTask;
    }

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(write, 200);
    }

    function check(discard = false) {
      if (checkTask) return checkTask;
      if (writeTask) return writeTask.then(() => check(discard));
      if (conflict && !discard) return Promise.resolve(loaded);
      status('connecting');
      checkTask = (async () => {
        try {
          const remote = await GoogleDrive.read();
          expired = false;
          if (!draftChecked && !discard && !dirty) {
            draftChecked = true;
            const draft = pending();
            if (draft) {
              if (remote.state && copy(remote.state) === copy(draft.state)) {
                clearDraft();
              } else {
                replace(draft.state);
                revision = draft.revision;
                dirty = true;
                generation++;
                if (remote.revision !== draft.revision) {
                  loaded = true;
                  conflict = true;
                  status('conflict');
                  return true;
                }
              }
            }
          }
          if (!discard && dirty && remote.revision !== revision) {
            conflict = true;
            loaded = true;
            status('conflict');
            return true;
          }
          if (remote.state && (discard || (!dirty && remote.revision !== revision))) replace(remote.state);
          if (discard) {
            dirty = false;
            draftChecked = true;
            clearDraft();
          }
          loaded = true;
          conflict = false;
          revision = remote.revision;
          status(dirty ? 'writing' : revision === null ? 'ready' : 'saved');
          if (dirty) persistDraft();
        } catch (error) {
          failure(error);
        }
        return loaded;
      })().finally(() => {
        checkTask = null;
        if (loaded && dirty && !conflict && !expired) schedule();
      });
      return checkTask;
    }

    function change() {
      generation++;
      dirty = true;
      persistDraft();
      if (expired) status('expired');
      else if (conflict) status('conflict');
      else if (loaded) {
        status('writing');
        schedule();
      } else if (!checkTask) status('local');
    }

    async function saveNow() {
      clearTimeout(timer);
      if (writeTask) await writeTask;
      if (checkTask) await checkTask;
      if (!loaded && !expired && !conflict) await check();
      while (loaded && !expired && !conflict && dirty) {
        clearTimeout(timer);
        if (!(await write())) break;
      }
      return loaded && !dirty && !conflict && !expired;
    }

    return { change, check, expire, saveNow, hasUnsaved: () => dirty, useAccount: () => check(true) };
  }

  return { normalize, synchronize, copy, merge, inspectBackup, validSource, validCover, youtube };
})();
