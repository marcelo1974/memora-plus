# MEMORA+ — Retomada e aviso de atualização — 23/11/2026

## Origem confirmada
Código obtido diretamente de https://github.com/marcelo1974/memora-plus, HEAD dc0ac55e207a1e04b812e54cea171ddb77629460. O aviso de atualização preparado em outubro não aparece nessa revisão. Arquivos temporários anteriores foram removidos pela manutenção do ambiente. A busca por esse pacote nos arquivos salvos não o localizou; a recuperação usa a revisão atual do GitHub, sem reaplicar um ZIP antigo. Não foi realizado push, deploy ou alteração de regras Firebase. Não houve acesso a dados reais no navegador do usuário. O baseline original não foi modificado; sua cópia física não estava disponível nesta retomada.

## Alteração
VitePWA usa registerType prompt e Workbox skipWaiting false. pwaUpdates monitora instalação, worker em espera e mudança de controle. A primeira instalação é silenciosa; não recarrega automaticamente nem quando outra aba ativa um worker. Verificações ao retornar à aba, reconectar e a cada cinco minutos em primeiro plano; limitadas a uma por minuto. Falha de rede mantém a versão existente.

Banner Nova versão do MEMORA+ disponível com Atualizar agora. Botão habilitado somente no dashboard, para evitar recarga em telas com formulários, estudo, geração ou sincronização. Usuário deve salvar/concluir suas atividades antes de voltar ao Início. Ao confirmar, flushWrites precisa concluir antes de SKIP_WAITING. Recarga somente após controllerchange ou confirmação de versão já ativada. Timeout informa erro sem recarga forçada. Sem mudança no schema IndexedDB, serviços Firebase, dependências ou algoritmo de estudos. Diagnóstico passa a priorizar waiting quando há também worker ativo.

## Validação desta retomada
Node 24.22.3 e npm 11.19.1 fornecidos pelo ambiente (projeto declara npm 11.9.0). npm ci concluído com o lockfile original; nenhuma dependência atualizada. npm run verify aprovado: TypeScript, lint, 63 testes sem falha, build/PWA e oito verificações HTTP. Testes novos cobrem primeira instalação, espera por confirmação, persistência falha, ativação por outra aba e modo offline/reconexão. git diff --check aprovado.

Avisos de instalação sobre dependências descontinuadas/configuração npm e de build sobre tamanho do bundle não bloqueiam as validações. Não foi realizada atualização dessas dependências nesta tarefa.

Tentativa de teste Chromium real bloqueada pelo ambiente ao criar socket de processo (Operation not permitted). Não declarar homologação real desta retomada. O teste anterior descrito na conversa de outubro é evidência histórica, não uma nova execução. Testar no Chrome/Android após publicação posterior.

## Histórico manual informado pelo usuário em outubro
PC e celular com 15 questões, 13 respostas e três resumos. Sincronização dos resumos nos dois sentidos, repetição sem duplicação e leitura offline após reabertura confirmadas. Salvamento em PDF e backups confirmados. Estes totais são históricos; não garantem o conteúdo atual dos aparelhos.

## Publicar e verificar
1. Extrair o ZIP e enviar os oito arquivos para os mesmos caminhos no GitHub. O pacote contém apenas as mudanças sobre dc0ac55, não é projeto completo. Aguardar Deploy succeeded no Render. Nenhuma edição Firebase necessária.
2. Salvar/concluir atividades e fechar todas as abas e janelas/PWA do MEMORA+. Reabrir com internet. Na primeira instalação o código anterior ainda não possui banner; o aviso será demonstrado em uma atualização seguinte.
3. Na publicação seguinte, manter uma aba aberta e retornar a ela com rede. Conferir o aviso, botão desabilitado fora do Início, ativação por confirmação e dados preservados. Verificar nova versão/offline também no Android. Não limpar armazenamento para forçar atualização.

Fase 4D continua pausada. Estimativa de progresso discutida na conversa: cerca de 80% para primeira versão pública de testes, sem escopo fechado ou medição formal; não constitui certificação de prontidão comercial.
