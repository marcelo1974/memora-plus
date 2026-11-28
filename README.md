# MEMORA+ — checkpoint 4B/4C + interface validada

Projeto continuado no ChatGPT a partir do ZIP original, preservado no pacote de entrega.
A Fase 4D continua pausada. Leia `CHECKPOINT_MEMORA_CHATGPT_ANIMACAO_2026-10-02.md` para o estado atual e `CHECKPOINT_MEMORA_CHATGPT_4B_4C.md` antes de alterar o armazenamento.

## Executar

Use Node.js 24 e npm 11.9.0. O gerenciador oficial deste checkpoint é npm, com `package-lock.json` e versões diretas fixadas.

```bash
npm ci
npm run dev
```

Para produção:

```bash
npm run build
npm start
```

Acesse `http://localhost:3000`. `npm start` configura `NODE_ENV=production` também no Windows.
A aplicação local não precisa de uma chave Gemini para iniciar. Para geração por IA, configure `GEMINI_API_KEY` em um `.env` baseado no `.env.example`.
Nunca compartilhe esse `.env`. Firebase e Gemini dependem dos serviços externos e das permissões da conta.

## Verificar

```bash
npm run verify
```

Esse comando executa TypeScript, lint independente, 26 testes de regressão, build e seis verificações HTTP do servidor de produção.
Também há comandos individuais: `typecheck`, `lint`, `test`, `build` e `test:server`.
O lint verifica sintaxe e regras focadas de correção; a análise de tipos é feita separadamente pelo TypeScript.

## Dados

- O legado `memora_plus_*_v1` é somente leitura.
- Migração inválida não libera gravações nem entrada no aplicativo.
- IndexedDB é a fonte persistente após inicialização bem-sucedida.
- Escritas comuns mantêm respostas rápidas em RAM e uma fila de persistência. Falhas são visíveis e não significam sucesso em disco; `flushWrites()` permite aguardar confirmação.
- Restauração e reset só anunciam sucesso depois do commit transacional. Dados de navegador não são transferidos pelo ZIP do código.
- Preserve/exporte seus dados no navegador original antes de mudar de domínio ou dispositivo.

## Validação que falta

Os 26 testes unitários usam `fake-indexeddb`. Também foram executados testes separados em Chromium real com IndexedDB nativo, desktop e Pixel 7 emulado: tema manual, sete larguras, service worker, criação offline e persistência após reiniciar o navegador. O teste no Chrome/Android físico, incluindo modo avião real, reinício do aparelho e dados reais, continua pendente. Autenticação e sincronização Firebase precisam de testes com a conta autorizada.
A geração/compressão de backups grandes (4D) não foi implementada.

## Abertura

Animação personalizada de 5 segundos, silenciosa, com barra abaixo e fallback para logo estática. A entrada aguarda dados validados. O vídeo é incluído no cache para funcionar offline após preparação inicial com rede. O original de 10 segundos permanece no pacote, fora do projeto.


## PDF e resumos (2026-10-08)

A aba **IA Memora+ → PDF e resumos** lê PDFs com texto selecionável no dispositivo, permite selecionar páginas e gerar questões/resumos por blocos. PDF até 20 MB/500 páginas; até 10 páginas e 18.000 caracteres por leitura. Geração requer conta vinculada e internet. Resumos gerados podem ser salvos na biblioteca local, consultados offline e impressos/salvos como PDF pelo navegador; Markdown continua disponível. A biblioteca tem backup JSON próprio (até 10 MB/1.000 registros por importação), com importação aditiva sem duplicação por identificador. Os resumos entram na sincronização manual em Configurações → Sincronizar Agora, após publicar as regras de acesso à subcoleção summaries no Firebase. Repita com a mesma conta em cada aparelho. O backup geral ainda não inclui resumos. Exclusões são locais e podem ser recuperadas da nuvem ao sincronizar; conflitos de conteúdo com o mesmo ID são bloqueados sem sobrescrita. OCR ainda não está implementado.

O build e o comando de desenvolvimento executam `scripts/copy-pdf-fonts.mjs`; envie esse arquivo junto com os dois manifestos npm. Leia `CHECKPOINT_MEMORA_PDF_RESUMOS_2026-10-08.md` para evidências, limitações e pendências. Fase 4D permanece pausada.

## Aviso de atualização da PWA — 23/11/2026
Novas versões do Service Worker aguardam confirmação pelo aviso Nova versão do MEMORA+ disponível. O botão Atualizar agora é liberado somente na tela inicial, depois de salvar/concluir estudos, formulários e geração de material. A confirmação aguarda as gravações pendentes no StorageService antes de ativar e recarregar. Sem internet ou com falha de gravação, o app informa erro. Não há recarga automática, inclusive quando outra aba ativa uma versão.

Para a primeira instalação desse recurso, salve o material, feche todas as abas/janelas do MEMORA+ e a PWA instalada e reabra com internet. O aviso só existe nesta versão e poderá ser observado em uma publicação posterior. Não limpe o armazenamento do navegador. Backups e sincronização continuam necessários.

## Controle persistente da IA — 28/11/2026

O servidor está preparado para registrar as tentativas de geração no Firestore antes de chamar a IA. Para ativar, configure `AI_QUOTA_STORAGE=firestore` e a credencial privada `FIREBASE_SERVICE_ACCOUNT_JSON` no ambiente do Render. A conta de serviço deve pertencer ao projeto Firebase já configurado e ter permissão IAM de acesso aos dados no banco nomeado. Nunca envie o JSON real ao GitHub nem ao chat. Não use a chave pública Firebase como credencial administrativa.

Sem ativação explícita, `memory` preserva o comportamento anterior e **não** garante contagem após reinício. `/api/health` informa `aiQuotaStorage`: `memory`, `firestore` (modo configurado) ou `unavailable` (configuração inválida). `firestore` no health não certifica acesso ao banco: é necessário um teste de geração autenticada e inspeção dos contadores.

No modo persistente: 10 tentativas por usuário por hora e 30 globais por hora, compartilhadas pelas três rotas (questões, texto e resumo). A hora é uma janela fixa UTC. Falhas posteriores da IA e tentativas canceladas após reserva também contam; não há restituição automática. Reiniciar o servidor não zera os contadores. Operações simultâneas atualizam os contadores global e do usuário na mesma transação. Indisponibilidade, credencial inválida ou corrupção impedem a geração; não há fallback automático para RAM quando `firestore` foi selecionado. O restante do aplicativo e os dados de estudo continuam disponíveis.

Os contadores ficam em `_memora_ai_quota`, fora de `/users`. Regras atuais do projeto não concedem acesso dessa coleção a navegadores; a operação usa IAM no servidor. Cada registro contém somente janela e contagem; o identificador de usuário é derivado por SHA-256 do UID (pseudonimização, não anonimização). Não inclui PDF, prompt, conteúdo ou e-mail. A coleção cresce por usuário, sem documentos novos a cada hora. Concorrência permanece limitada por processo a uma geração por usuário e duas globais. Limites por chamadas não constituem teto financeiro por tokens nem sistema de assinatura/pagamento.
