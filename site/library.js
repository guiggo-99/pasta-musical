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

  function performanceSettings(settings, song) {
    return {
      offset: bounded(settings?.offset, -11, 11, 0),
      ...(Number.isInteger(settings?.splitFont) ? { splitFont: bounded(settings.splitFont, 12, 36, 16) } : {}),
      ...([.25, .5, 1, 2, 4].includes(settings?.scrollFactor) ? { scrollFactor: settings.scrollFactor } : {}),
      ...(typeof settings?.youtube === 'string' ? { youtube: youtube(settings.youtube)?.url ?? '' } : {}),
      bpm: bounded(settings?.bpm, 30, 300, song.bpm),
      meter: [2, 3, 4, 6].includes(settings?.meter) ? settings.meter : 4
    };
  }

  function viewSettings(data, fallback = {}) {
    const viewMode = ['chords', 'both', 'degrees'].includes(data?.viewMode) ? data.viewMode
      : typeof data?.showDegrees === 'boolean' ? (data.showDegrees ? 'both' : 'chords')
      : ['chords', 'both', 'degrees'].includes(fallback.viewMode) ? fallback.viewMode : fallback.showDegrees ? 'both' : 'chords';
    const display = data?.display ?? fallback.display ?? {};
    return {
      font: bounded(data?.font, 12, 36, bounded(fallback.font, 12, 36, 16)),
      speed: bounded(data?.speed, 1, 8, bounded(fallback.speed, 1, 8, 3)),
      viewMode, showDegrees: viewMode !== 'chords',
      display: { metronome: display.metronome !== false, scroll: display.scroll !== false, video: display.video !== false }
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
          practice: tempoSettings(library.practice),
          ...viewSettings(library, data),
          songOrder: Array.isArray(library.songOrder) ? [...new Set(library.songOrder.filter(validId))] : []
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
      const membership = Array.isArray(song.libraryIds) ? song.libraryIds : [song.libraryId];
      const libraryIds = [...new Set(membership.filter(id => id !== defaultLibrary && libraries.has(id)))];
      return {
        id: song.id, libraryIds, libraryId: libraryIds[0] ?? null,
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
      practice[song.id] = performanceSettings(settings, song);
    }
    const practiceByLibrary = {};
    const plansByLibrary = {};
    const normalizePlan = (plan, context = null) => {
      const playlist = folders.find(folder => folder.id === plan?.playlistId);
      const libraryId = playlist?.libraryId ?? plan?.libraryId ?? context;
      return {
        songIds: [...new Set((Array.isArray(plan?.songIds) ? plan.songIds : []).filter(id => songLibraries.has(id)))],
        playlistId: playlist?.id ?? null,
        libraryId: libraries.has(libraryId) && libraryId !== defaultLibrary ? libraryId : null
      };
    };
    const stagePlan = normalizePlan(data.stagePlan);
    for (const library of libraries.values()) {
      if (library.id === defaultLibrary) continue;
      const assigned = songs.filter(song => song.libraryIds.includes(library.id));
      const assignedIds = new Set(assigned.map(song => song.id));
      library.songOrder = [...new Set([...(library.songOrder ?? []).filter(id => assignedIds.has(id)), ...assigned.map(song => song.id)])];
      const contextual = {};
      const source = data.practiceByLibrary?.[library.id];
      for (const song of songs) {
        const saved = source?.[song.id];
        if (saved && typeof saved === 'object') contextual[song.id] = performanceSettings(saved, song);
        else if (!data.practiceByLibrary && assignedIds.has(song.id) && practice[song.id]) {
          // The older one-library data retains its exact original practice settings.
          contextual[song.id] = { ...practice[song.id] };
        }
      }
      if (Object.keys(contextual).length) practiceByLibrary[library.id] = contextual;
      const plan = data.stagePlansByLibrary?.[library.id] ?? (stagePlan.libraryId === library.id ? stagePlan : null);
      if (plan) plansByLibrary[library.id] = normalizePlan(plan, library.id);
    }
    const generalStagePlan = normalizePlan(data.generalStagePlan ?? (stagePlan.libraryId === null ? stagePlan : null));
    return {
      songs, folders, practice, practiceByLibrary, libraries: [...libraries.values()], activeLibraryId,
      stagePlan, generalStagePlan, stagePlansByLibrary: plansByLibrary,
      activeId: songLibraries.has(data.activeId) ? data.activeId
        : songs.find(song => song.libraryIds.includes(activeLibraryId))?.id ?? null,
      rehearsal: tempoSettings(data.rehearsal),
      ...viewSettings(data)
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
        const libraryIds = [...new Set([...(existing.libraryIds ?? []), ...(song.libraryIds ?? [])])];
        songs.set(song.id, { ...existing, youtube: existing.youtube || song.youtube, libraryIds, libraryId: libraryIds[0] ?? null });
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

    const practiceByLibrary = { ...current.practiceByLibrary };
    for (const [id, settings] of Object.entries(imported.practiceByLibrary ?? {})) {
      practiceByLibrary[id] = { ...settings, ...(practiceByLibrary[id] ?? {}) };
    }
    return normalize({ ...current, practice, practiceByLibrary, libraries: [...libraries.values()], songs: [...songs.values()], folders: [...folders.values()] });
  }

  function copy(state) {
    return JSON.stringify({ format, version: 1, state });
  }

  function synchronize({ current, replace, status }) {
    let revision = null;
    let baseData = null;
    let dirty = false;
    let loaded = false;
    let conflict = false;
    let expired = false;
    let generation = 0;
    let timer;
    let checkTask = null;
    let writeTask = null;
    let draftChecked = false;
    let cacheAvailable = false;
    let cacheTask = Promise.resolve(false);
    let cacheGeneration = 0;
    const draftKey = 'pasta-musical-pending-acervo-v1';

    function pending() {
      const account = GoogleDrive.accountKey();
      if (!account) return null;
      try {
        const record = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
        if (record?.account === account && (record.revision === null || typeof record.revision === 'string')) {
          return { revision: record.revision, state: inspectBackup(record.data), baseData:typeof record.baseData === 'string' ? record.baseData : null };
        }
      } catch {}
      return null;
    }

    function persistDraft() {
      if (!dirty) return;
      const account = GoogleDrive.accountKey();
      if (!account) return;
      try {
        const record = { account, revision, data: copy(current()), baseData };
        try { sessionStorage.setItem(draftKey, JSON.stringify(record)); }
        catch { delete record.baseData; sessionStorage.setItem(draftKey, JSON.stringify(record)); }
      } catch {}
    }

    function clearDraft() {
      try {
        const record = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
        if (record?.account === GoogleDrive.accountKey()) sessionStorage.removeItem(draftKey);
      } catch {}
    }

    function persistLocal() {
      const account = GoogleDrive.accountKey();
      if (!account || (!loaded && !cacheAvailable)) return Promise.resolve(false);
      const record = { account, revision, data: copy(normalize(current())), baseData, dirty, savedAt: Date.now() };
      const id = ++cacheGeneration;
      cacheTask = cacheTask.catch(() => false).then(() => OfflineLibrary.put(record)).then(ok => {
        if (id === cacheGeneration) {
          cacheAvailable = ok || cacheAvailable;
          if (!navigator.onLine) status('offline', ok ? 'Acervo salvo neste aparelho. O Drive será atualizado quando a conexão voltar.' : 'Não foi possível guardar esta alteração no aparelho. Baixe uma cópia antes de sair.');
          if (ok) window.dispatchEvent(new Event('pasta-offline-saved'));
        }
        return ok;
      });
      return cacheTask;
    }

    async function restoreLocal(account) {
      const record = await OfflineLibrary.read(account).catch(() => null);
      if (!record || record.account !== account || typeof record.data !== 'string') return false;
      try {
        const draft = pending();
        replace(draft ? draft.state : inspectBackup(record.data));
        revision = draft ? draft.revision : record.revision;
        baseData = draft ? draft.baseData : record.baseData;
        dirty = Boolean(draft || record.dirty);
        cacheAvailable = true;
        draftChecked = true;
        if (dirty) generation++;
        status(navigator.onLine ? 'connecting' : 'offline');
        return true;
      } catch { return false; }
    }

    function offline() {
      clearTimeout(timer);
      if (dirty) persistDraft();
      loaded = false;
      status('offline');
    }

    function expire() {
      expired = true;
      loaded = false;
      persistDraft();
      status(navigator.onLine ? 'expired' : 'offline');
    }

    function failure(error) {
      loaded = false;
      persistDraft();
      if (!navigator.onLine) offline();
      else if (error instanceof GoogleDrive.Expired) expire();
      else status('local', error instanceof GoogleDrive.DriveError ? error.message : '');
    }

    function write() {
      if (writeTask) return writeTask;
      if (!navigator.onLine || !loaded || !dirty || checkTask || conflict || expired) return Promise.resolve(!dirty && loaded && !conflict);
      const snapshot = generation;
      const writingData = copy(normalize(current()));
      status('writing');
      persistDraft();
      writeTask = (async () => {
        try {
          const result = await GoogleDrive.write(revision, inspectBackup(writingData));
          if (result.conflict) {
            conflict = true;
            status('conflict');
            return false;
          }
          revision = result.revision;
          baseData = writingData;
          dirty = generation !== snapshot;
          if (dirty) persistDraft(); else clearDraft();
          await persistLocal();
          status(!navigator.onLine ? 'offline' : dirty ? 'writing' : 'saved');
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

    function check(discard = false, refreshConflict = false) {
      if (!navigator.onLine) { offline(); return Promise.resolve(false); }
      if (checkTask) return checkTask;
      if (writeTask) return writeTask.then(() => check(discard, refreshConflict));
      if (conflict && !discard && !refreshConflict) return Promise.resolve(loaded);
      status('connecting');
      checkTask = (async () => {
        try {
          const remote = await GoogleDrive.read();
          const remoteData = remote.state ? copy(remote.state) : null;
          const matches = value => value === remote.revision || value === remote.legacyRevision;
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
                baseData = draft.baseData;
                dirty = true;
                generation++;
                if (!matches(draft.revision) && !(baseData && baseData === remoteData)) {
                  loaded = true;
                  conflict = true;
                  await persistLocal();
                  status('conflict');
                  return true;
                }
              }
            }
          }
          if (!discard && dirty && remoteData === copy(normalize(current()))) {
            dirty = false;
            clearDraft();
          }
          if (!discard && dirty && !matches(revision) && !(baseData && remoteData === baseData)) {
            conflict = true;
            loaded = true;
            await persistLocal();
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
          baseData = remoteData;
          status(dirty ? 'writing' : revision === null ? 'ready' : 'saved');
          if (dirty) persistDraft();
          await persistLocal();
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
      persistLocal();
      if (!navigator.onLine) status('offline');
      else if (expired) status('expired');
      else if (conflict) status('conflict');
      else if (loaded) {
        status('writing');
        schedule();
      } else if (!checkTask) status('local');
    }

    async function saveNow() {
      if (!navigator.onLine) { offline(); await persistLocal(); return false; }
      clearTimeout(timer);
      if (writeTask) await writeTask;
      if (checkTask) await checkTask;
      if (!expired && (conflict || !loaded)) await check(false, conflict);
      while (loaded && !expired && !conflict && dirty) {
        clearTimeout(timer);
        if (!(await write())) break;
      }
      return loaded && !dirty && !conflict && !expired;
    }

    async function useCurrent() {
      clearTimeout(timer);
      if (writeTask) await writeTask;
      if (checkTask) await checkTask;
      if (expired || !navigator.onLine) return false;
      try {
        const remote = await GoogleDrive.read();
        if (remote.state && copy(remote.state) !== copy(normalize(current()))) {
          status('writing', 'Protegendo a versão anterior do Drive antes de salvar.');
          const backup = await GoogleDrive.backupRemote(remote.revision);
          if (backup.conflict) {
            conflict = true;
            status('conflict', 'O Drive mudou novamente. Nada foi substituído. Tente salvar de novo.');
            return false;
          }
        }
        revision = remote.revision;
        baseData = remote.state ? copy(remote.state) : null;
        loaded = true;
        conflict = false;
        expired = false;
        dirty = true;
        generation++;
        persistDraft();
        return await saveNow();
      } catch (error) {
        conflict = true;
        persistDraft();
        if (error instanceof GoogleDrive.Expired) expire();
        else status('conflict', error instanceof GoogleDrive.DriveError ? error.message : 'Não conseguimos proteger a versão anterior. Suas alterações continuam nesta aba.');
        return false;
      }
    }
    return { change, check, expire, offline, restoreLocal, saveLocal: persistLocal, cacheAvailable: () => cacheAvailable, saveNow, useCurrent, hasUnsaved: () => dirty, useAccount: () => check(true) };
  }

  return { normalize, synchronize, copy, merge, inspectBackup, validSource, validCover, youtube };
})();
