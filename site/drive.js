'use strict';

const GoogleDrive = (() => {
  const scope = 'https://www.googleapis.com/auth/drive.file';
  const api = 'https://www.googleapis.com/drive/v3';
  const upload = 'https://www.googleapis.com/upload/drive/v3/files';
  const marker = "appProperties has { key='pastaMusical' and value='acervo-v1' }";
  const fileFields = 'id,version,ownedByMe,shared,trashed,mimeType';
  const jsonType = 'application/json';
  const maxBytes = 24_000_000;
  let oauth;
  let connecting = false;
  let credential = null;
  let account = null;
  let lastFile = null;
  let expiration;
  const sessionKey = 'pasta-musical-drive-session-v1';

  function clearSession() {
    try { sessionStorage.removeItem(sessionKey); } catch {}
  }

  function rememberSession(access, expiresAt, clientId, permissionId) {
    try { sessionStorage.setItem(sessionKey, JSON.stringify({ access, expiresAt, clientId, permissionId })); } catch {}
  }

  function readSession(clientId) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
      if (saved && saved.clientId === clientId && typeof saved.access === 'string' && saved.access
        && typeof saved.permissionId === 'string' && saved.permissionId && Number.isFinite(saved.expiresAt)
        && saved.expiresAt > Date.now() + 15_000 && saved.expiresAt <= Date.now() + 60 * 60 * 1000) return saved;
    } catch {}
    clearSession();
    return null;
  }

  class Expired extends Error {}
  class DriveError extends Error {}

  function start({ ready, notice, connected, expired }) {
    const clientId = googleConfiguration.clientId?.trim();
    if (!clientId || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
      notice('Falta configurar o Google. Preencha clientId no arquivo google-config.js com o ID do cliente OAuth de aplicativo da Web e envie o arquivo atualizado à hospedagem.', false);
      return;
    }
    if (!window.isSecureContext || location.protocol === 'file:') {
      notice('Abra o site no endereço HTTPS configurado no Google.', false);
      return;
    }

    function activate(access, user, expiresAt, persist = true) {
      account = user;
      credential = access;
      clearTimeout(expiration);
      expiration = setTimeout(() => {
        credential = null;
        clearSession();
        expired();
      }, Math.max(0, expiresAt - Date.now()));
      if (persist) rememberSession(access, expiresAt, clientId, user.permissionId);
      else clearSession();
    }

    async function restore() {
      const saved = readSession(clientId);
      if (!saved) return false;
      connecting = true;
      try {
        const { user } = await (await request(api + '/about?fields=user(permissionId,emailAddress)', {}, saved.access)).json();
        if (!user?.permissionId || user.permissionId !== saved.permissionId || saved.expiresAt <= Date.now()) throw new Expired();
        activate(saved.access, user, saved.expiresAt);
        await connected(user);
        return true;
      } catch {
        clearSession();
        credential = null;
        account = null;
        clearTimeout(expiration);
        return false;
      } finally {
        connecting = false;
      }
    }

    async function authorized(result) {
      if (result.error || !result.access_token) {
        connecting = false;
        notice(result.error === 'access_denied'
          ? 'O Google recusou a autorização. Confira se esta conta está nos usuários de teste do projeto e permita o acesso ao Drive.'
          : 'O Google não autorizou o acesso ao Drive. Confira o cliente OAuth e as origens JavaScript autorizadas.');
        return;
      }
      if (!google.accounts.oauth2.hasGrantedAllScopes(result, scope)) {
        connecting = false;
        notice('Permita o acesso aos arquivos da Pasta Musical no Google Drive.');
        return;
      }

      try {
        const next = result.access_token;
        const { user } = await (await request(api + '/about?fields=user(permissionId,emailAddress)', {}, next)).json();
        if (!user?.permissionId) throw new DriveError('O Google não identificou a conta.');
        if (account && account.permissionId !== user.permissionId) {
          throw new DriveError('Escolha a mesma conta Google para manter o acervo aberto nesta aba.');
        }
        const seconds = Number(result.expires_in);
        const hasExpiry = Number.isFinite(seconds) && seconds > 0;
        const expiresAt = Date.now() + (hasExpiry ? Math.min(seconds, 3600) : 55 * 60) * 1000;
        activate(next, user, expiresAt, hasExpiry);
        await connected(user);
      } catch (error) {
        notice(error instanceof DriveError ? error.message : 'Não foi possível conectar ao Google Drive.');
      } finally {
        connecting = false;
      }
    }

    async function init() {
      try {
        oauth = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope,
          include_granted_scopes: false,
          callback: authorized,
          error_callback: error => {
            connecting = false;
            notice(error.type === 'popup_failed_to_open'
              ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.'
              : error.type === 'popup_closed'
                ? 'A janela do Google foi fechada antes de concluir. Clique em conectar e termine a autorização.'
                : 'A janela do Google não concluiu a conexão. Confira os pop-ups e o cabeçalho Cross-Origin-Opener-Policy da hospedagem.');
          }
        });
        if (!(await restore())) ready();
      } catch {
        notice('Não foi possível iniciar o acesso ao Google. Confira o ID do cliente.', false);
      }
    }

    if (window.google?.accounts?.oauth2) {
      init();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = init;
      script.onerror = () => notice('Não foi possível carregar o Google. Recarregue a página para tentar de novo.', false);
      document.head.append(script);
    }
  }

  function connect() {
    if (!oauth || connecting) return false;
    connecting = true;
    try {
      oauth.requestAccessToken(account
        ? { prompt: '', ...(account.emailAddress ? { login_hint: account.emailAddress } : {}) }
        : { prompt: 'select_account' });
      return true;
    } catch {
      connecting = false;
      return false;
    }
  }

  async function request(url, options = {}, access = credential) {
    if (!access) throw new Expired();
    const response = await fetch(url, {
      ...options, headers: { ...options.headers, Authorization: 'Bearer ' + access },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(60_000)
    });
    if (response.status === 401) {
      if (access === credential) {
        credential = null;
        clearSession();
        clearTimeout(expiration);
      }
      throw new Expired();
    }
    if (response.status === 409 || response.status === 412) return response;
    if (response.status === 403) {
      const details = await response.json().catch(() => null);
      const reasons = details?.error?.errors?.map(error => error.reason) ?? [];
      const metadata = details?.error?.details?.map(error => error.reason) ?? [];
      if (reasons.includes('accessNotConfigured') || metadata.includes('SERVICE_DISABLED')) {
        throw new DriveError('Ative a Google Drive API no mesmo projeto do cliente OAuth, aguarde alguns minutos e tente conectar de novo.');
      }
      if (reasons.includes('storageQuotaExceeded')) {
        throw new DriveError('O Google Drive está sem espaço. Libere espaço na sua conta e tente salvar de novo.');
      }
      throw new DriveError('O Google Drive recusou o acesso. Confira a permissão drive.file e eventuais restrições da conta Google Workspace.');
    }
    if (response.status === 404) throw new DriveError('O arquivo do acervo não foi encontrado no seu Drive.');
    if (!response.ok) throw new DriveError('O Google Drive está indisponível. Tente de novo.');
    return response;
  }

  function fileRevision(file) {
    return file ? file.id + ':' + file.version : null;
  }

  async function findLibrary() {
    const query = new URLSearchParams({
      q: 'trashed = false and ' + marker,
      spaces: 'drive',
      fields: 'nextPageToken,files(' + fileFields + ')',
      pageSize: '100'
    });
    const result = await (await request(api + '/files?' + query)).json();
    if (!Array.isArray(result.files)) throw new DriveError('O Drive ainda não confirmou a lista de arquivos.');
    if (result.nextPageToken || result.files.length > 1) {
      throw new DriveError('Há mais de um acervo no Drive. Guarde uma cópia de cada um e mantenha apenas o acervo escolhido no Meu Drive.');
    }
    const file = result.files[0];
    if (file && (file.ownedByMe !== true || file.shared || file.trashed || file.mimeType !== jsonType)) {
      throw new DriveError('O arquivo do acervo precisa estar no seu Meu Drive e sem compartilhamento.');
    }
    if (lastFile && file?.id !== lastFile.id) {
      throw new DriveError('O acervo aberto mudou no Drive. Baixe as alterações antes de recarregar a página.');
    }
    return file ?? null;
  }

  async function read() {
    const file = await findLibrary();
    if (!file) return { revision: null, state: null };
    const response = await request(api + '/files/' + encodeURIComponent(file.id) + '?alt=media');
    const contents = await response.blob();
    if (contents.size > maxBytes) throw new DriveError('O arquivo do acervo é grande demais para abrir.');
    let state;
    try {
      state = Library.inspectBackup(await contents.text());
    } catch {
      throw new DriveError('O arquivo do Drive não é um acervo válido da Pasta Musical.');
    }
    lastFile = file;
    return { revision: fileRevision(file), state };
  }

  async function write(base, state) {
    const file = await findLibrary();
    if (fileRevision(file) !== base) return { conflict: true };
    const contents = new Blob([Library.copy(state)], { type: jsonType });
    if (contents.size > maxBytes) throw new DriveError('O acervo ultrapassou o limite de 24 MB. Baixe uma cópia antes de reduzir o tamanho.');

    const metadata = file ? {} : {
      name: 'Pasta Musical.json',
      mimeType: jsonType,
      appProperties: { pastaMusical: 'acervo-v1' }
    };
    const path = file ? '/' + encodeURIComponent(file.id) : '';
    const params = new URLSearchParams({ uploadType: 'resumable', fields: fileFields });
    const initiated = await request(upload + path + '?' + params, {
      method: file ? 'PATCH' : 'POST',
      headers: { 'Content-Type': jsonType, 'X-Upload-Content-Type': jsonType },
      body: JSON.stringify(metadata)
    });
    if (initiated.status === 409 || initiated.status === 412) return { conflict: true };
    const session = initiated.headers.get('Location');
    const url = session ? new URL(session) : null;
    if (url?.origin !== new URL(upload).origin || !url?.pathname.startsWith('/upload/drive/v3/files')) {
      throw new DriveError('O Drive não confirmou o endereço de envio.');
    }
    const uploaded = await request(url, {
      method: 'PUT',
      headers: { 'Content-Type': jsonType },
      body: contents
    });
    if (uploaded.status === 409 || uploaded.status === 412) return { conflict: true };
    const confirmed = await uploaded.json();
    if (!confirmed.id || typeof confirmed.version !== 'string') {
      throw new DriveError('O Drive ainda não confirmou o salvamento.');
    }
    lastFile = confirmed;
    return { revision: fileRevision(confirmed) };
  }

  function openFile() {
    return lastFile ? 'https://drive.google.com/open?id=' + encodeURIComponent(lastFile.id) : '';
  }

  function disconnect() {
    clearSession();
    credential = null;
    account = null;
    lastFile = null;
    clearTimeout(expiration);
  }

  return { start, connect, read, write, openFile, disconnect, accountKey: () => account?.permissionId ?? null, Expired, DriveError };
})();
