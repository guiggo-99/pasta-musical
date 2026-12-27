# Pasta Musical com Google Drive

Esta versão é um site estático. O navegador abre o Google para autorizar o acesso e salva o acervo em `Pasta Musical.json`, no **Meu Drive** da conta conectada. A primeira alteração cria o arquivo. A permissão `drive.file` dá acesso aos arquivos que o app cria ou que você compartilha especificamente com ele.

## Ativar sua conta

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e ative a **Google Drive API**.
2. Em **Google Auth Platform**, configure o nome **Pasta Musical**, seu e-mail de contato e o público **Externo** em modo **Teste**. Acrescente só seu e-mail em **Usuários de teste**. Em **Acesso a dados**, adicione o escopo `https://www.googleapis.com/auth/drive.file`.
3. Em **Clientes**, crie um **ID do cliente OAuth** do tipo **Aplicativo da Web**. Adicione o endereço HTTPS do site em **Origens JavaScript autorizadas**, como `https://musica.exemplo.com.br`. Se publicar em `https://exemplo.com.br/pasta-musical/`, a origem é `https://exemplo.com.br`. A autorização usa uma janela do Google.
4. Abra `site/google-config.js` e cole o **ID do cliente** no campo `clientId`. É o identificador público que termina em `.apps.googleusercontent.com`. Deixe o segredo do cliente no Google Cloud.

   O arquivo preenchido fica assim, usando o identificador gerado pelo seu projeto.

   ```js
   'use strict';

   const googleConfiguration = {
     clientId: 'SEU-ID.apps.googleusercontent.com'
   };
   ```

No Console, você encontra a ativação da API em **APIs e serviços → Biblioteca → Google Drive API → Ativar**. Na **Google Auth Platform**, os campos do nome do aplicativo e e-mail ficam em **Branding**, o modo de teste e os usuários ficam em **Público-alvo / Audience**, e a permissão fica em **Acesso a dados / Data Access → Adicionar ou remover escopos**. Faça as configurações no mesmo projeto que gerou o cliente OAuth.

Cadastre a origem exatamente como aparece na barra do navegador, incluindo `https://`, o subdomínio e, quando existir, a porta. Se usar `www` e também o domínio sem `www`, cadastre as duas origens. Neste fluxo, o Google retorna a autorização pela janela pop-up.

[Configurar o cliente do Google](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) · [Configurar usuários de teste](https://support.google.com/cloud/answer/15549945) · [Permissões do Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)

## Subir na hospedagem

Envie **todos os arquivos e a pasta `assets` que estão dentro de `site/`** para a pasta pública do seu domínio ou para uma subpasta. Mantenha a estrutura de arquivos. Abra o endereço em HTTPS e clique em **Conectar Google Drive**.

Se a janela do Google abrir e fechar sem conectar, confira se os pop-ups estão liberados para o endereço e se a origem exata foi cadastrada no Google. Se sua hospedagem definir o cabeçalho `Cross-Origin-Opener-Policy` como `same-origin`, ajuste esse cabeçalho para `same-origin-allow-popups` nas páginas da Pasta Musical.

Depois de criar ou editar uma cifra, abra **Drive** e espere aparecer **Salvo no Drive**. Em outro dispositivo, abra o mesmo endereço e conecte a mesma conta Google. Se a sessão expirar, clique em **Reconectar Google Drive**. Alterações ainda pendentes ficam nesta aba. Aguarde o salvamento ou use **Baixar cópia** antes de fechá-la.

Ao trocar de domínio, mantenha o mesmo cliente no Google Cloud e adicione a nova origem ao cadastro. Assim o app continua procurando o arquivo na mesma conta.

## Conferir a primeira conexão

1. Reenvie o arquivo `google-config.js` preenchido à mesma pasta do `index.html` na hospedagem.
2. Abra `https://SEU-ENDERECO/google-config.js` no navegador, usando a subpasta de instalação quando existir. Confira se o `clientId` publicado contém o valor gerado no Google Cloud.
3. Abra o site e recarregue com `Ctrl+Shift+R` no Windows ou `Command+Shift+R` no Mac para atualizar os arquivos.
4. Clique em **Conectar Google Drive**, escolha a conta cadastrada nos usuários de teste e autorize a permissão solicitada.
5. Crie uma cifra, abra **Drive** e aguarde **Salvo no Drive**. Use **Abrir arquivo no Drive** para conferir o arquivo.
6. Recarregue a página, conecte a mesma conta e confira se a cifra voltou.

## Resolver erros de acesso

| O que aparece | O que conferir |
| --- | --- |
| Falta configurar o Google | Preencha o `clientId` e reenvie o arquivo à hospedagem. |
| `origin_mismatch` | Cadastre a origem exata em **Clientes → Origens JavaScript autorizadas**. |
| `invalid_client` ou `deleted_client` | Confira o ID e se o cliente existe e é do tipo **Aplicativo da Web**. |
| `access_denied` ou acesso bloqueado em teste | Adicione seu e-mail aos usuários de teste e use essa mesma conta na autorização. Uma conta corporativa pode depender da liberação do administrador. |
| Google Drive API desativada | Ative a API no projeto do cliente OAuth e aguarde a propagação. |
| Pop-up bloqueado | Permita as janelas para o site no navegador e tente conectar novamente. |
| A janela fecha e a página continua aguardando | Confira a origem cadastrada e, com a hospedagem, o cabeçalho `Cross-Origin-Opener-Policy: same-origin-allow-popups`. |
| Não foi possível carregar o Google | Confira a conexão e bloqueadores do navegador que impeçam carregar `accounts.google.com/gsi/client`. |

[Diagnóstico de erros do Google](https://developers.google.com/identity/oauth2/web/guides/error)

## Trazer um acervo existente

Na versão anterior, use **Dados da biblioteca → Baixar cópia** para exportar o JSON. Na versão Google, abra **Drive → Importar cópia** e aguarde **Salvo no Drive**. O mesmo formato serve para baixar uma cópia independente ou restaurar o acervo.

O app verifica a versão do arquivo antes de salvar. Para editar em mais de um dispositivo, termine o salvamento em um antes de continuar no outro. Se aparecer **Revisar versões**, baixe as alterações desta aba antes de carregar a versão do Drive.

## Importar e editar uma cifra

Em **Nova cifra**, cole o texto completo em **Cole sua cifra**. O editor abre automaticamente para revisão. Se você digitou o texto, clique em **Continuar para editar**. O app reconhece campos Título, Artista e Tom e também considera as duas linhas iniciais antes do tom ou dos acordes como título e artista. Confira os valores, selecione informações ausentes e clique em **Salvar cifra**. Arquivos TXT e ChordPro (.cho, .chordpro, .pro) podem ser importados dentro do editor. O endereço da fonte fica guardado para consulta.

A importação reconhece campos como Título, Artista, Tom e BPM quando presentes no texto, além dos metadados ChordPro. Confira os valores antes de salvar. O texto permanece editável. Use **Prévia da cifra** para conferir os acordes e o alinhamento.

**Tom original** registra a tonalidade original da música. **Tom dos acordes no texto** identifica a tonalidade em que a cifra editada está escrita. Para mudar os acordes, selecione **Tom de destino** e clique em **Aplicar**. A transposição preserva o tom original. Na leitura, o seletor de tom transpõe a cifra a partir do tom do texto, e a escolha fica salva no Drive.

Clique em **Salvar cifra** e aguarde **Salvo no Drive**. Cifras antigas continuam compatíveis e usam seu tom cadastrado como tom original até você corrigi-lo no editor.
