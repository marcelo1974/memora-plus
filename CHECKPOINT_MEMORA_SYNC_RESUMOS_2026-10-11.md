# MEMORA+ — Sincronização manual de resumos — 2026-10-11

## Resultado preparado
Configurações → Sincronizar Agora inclui a biblioteca de resumos na mesma conta já vinculada. Não há listener automático: primeiro sincronize o aparelho de origem e depois o de destino.

Persistência local continua no IndexedDB v1, store metadata, sem migração de schema. Nuvem usa users/{uid}/summaries/{id}. Regras permitem acesso apenas ao proprietário. É obrigatório publicar a regra adicionada no arquivo firestore.rules no banco nomeado já usado pelo app; enviar esse arquivo ao GitHub não publica regras no Firebase.

União aditiva por ID, validação de todos os conteúdos, sem apagar dados. Transações Firestore inserem apenas IDs ausentes; conflitos são bloqueados. Importação local confirma commit transacional, verifica o proprietário dentro da transação e a conta atual. Repetições não duplicam. Falhas não anunciam sucesso; uploads parciais já confirmados podem permanecer na nuvem e a repetição é segura. Limite de 1.000 resumos por sincronização nesta versão. Não substitui a Fase 4D.

Exclusão continua apenas local: resumos guardados na nuvem retornam ao sincronizar. Não há exclusão global nem sincronização contínua. Backup geral continua separado do backup de resumos.

## Validação executada
npm run verify: TypeScript, lint, 58 testes aprovados, build/PWA e oito verificações HTTP aprovadas. Há avisos não bloqueantes de tamanho do bundle e configuração http-proxy do npm. Testes de sincronização usam fake-indexeddb e transporte de nuvem simulado: união, repetição, conflitos, falha de nuvem e troca de conta. Não foi possível testar a nova integração com uma conta Firebase autorizada neste ambiente; esse teste depende da publicação das regras e do deploy pelo usuário.

## Evidência manual anterior fornecida pelo usuário
Importação de um resumo no Android, leitura após fechar/reabrir sem rede e salvamento em PDF confirmados. Backup geral recebido: 15 questões, 13 respostas. Backup de resumos recebido: um resumo. Nenhuma desses arquivos foi alterado.

## Publicação e teste
1. Enviar arquivos do pacote para os mesmos caminhos do repositório. Aguardar deploy do Render.
2. Firebase Console: projeto gen-lang-client-0270770202 → Firestore → banco ai-studio-memora-9c5d3cde-81af-415d-9d1b-487d2085f1cb → Regras. Preservar uma cópia das regras atuais e comparar com firestore.rules antes de publicar. A única adição proposta é match /summaries/{summaryId} dentro de /users/{userId}, permitindo read/write se isOwner(userId).
3. Atualizar app nos dois aparelhos, entrar na mesma conta original. PC → Sincronizar Agora; depois celular → Sincronizar Agora. Conferir o total de resumos, repetir e confirmar ausência de duplicação. Testar resumo novo que exista somente no PC e conta incompatível sem mistura de dados.

Fase 4D permanece pausada. ZIP baseline original preservado e inalterado. Nenhuma publicação externa realizada pelo agente.
