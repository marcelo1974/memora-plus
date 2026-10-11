# MEMORA+ — biblioteca local de resumos e impressão PDF — 11/10/2026

## Estado anterior confirmado pelo usuário
Render commit 39684b5. Questões por assunto, questões do PDF e resumos funcionando; download Markdown aberto. Questões salvas e sincronizadas entre PC/Android. Usuário confirmou abertura e resposta offline com persistência após reabrir; após sincronização, 15 questões e 13 respostas iguais nos aparelhos. Backup geral salvo pelo usuário. Estes são relatos de testes manuais, não inspeção remota dos aparelhos.

## Mudança
Na aba IA Memora+ → PDF e resumos: Salvar resumos na biblioteca confirma sucesso após commit. Minha biblioteca de resumos permite busca, leitura offline, exclusão com confirmação e backup/restauração JSON separados. IDs permanecem estáveis numa tentativa de salvamento para evitar duplicação ao repetir após falha. Importação valida todos os registros antes de escrever e adiciona apenas IDs ausentes numa transação; nunca substitui resumos existentes.

Persistência: registros study_summary_v1:<id> na store metadata existente do IndexedDB memora_plus_db v1. Não muda versão, object stores, migração 4B, questões ou histórico. Metadados da conta/migração permanecem. Reset/restauração do banco de questões não apagam esta biblioteca. Não é uma migração de armazenamento nem Fase 4D.

PDF: botão Imprimir / salvar PDF abre uma janela local com título, fonte, páginas, texto, pontos e trechos. Usuário clica em Imprimir / salvar PDF nessa janela e escolhe Salvar como PDF no navegador. Não é download direto por biblioteca de geração PDF; depende da função de impressão do Chrome/Android. Pode exigir liberar popup. Layout A4 com paginação e estilos locais, sem CDN. Conteúdo inserido com textContent, nunca como HTML.

## Limites claros
Resumos são locais: não sincronizados pelo Firebase e não incluídos no backup geral. A UI informa isso; use Exportar backup de resumos para transferir/proteger a biblioteca. Importação limitada a 10 MB e 1.000 registros, sem streaming/compressão. Não modifica Fase 4D. Arquivo PDF original não é salvo; somente o resumo e suas referências. Resumos temporários precisam de ação explícita de salvar antes de sair. Biblioteca local tem o mesmo acesso offline da aplicação e não cria isolamento de perfis por usuário no mesmo navegador. OCR não implementado.

## Validação
npm run verify passou: TypeScript, lint, 56 testes, build/PWA e verificações HTTP. Quatro testes novos: persistência entre adaptadores e metadados preservados; validação/restauração idempotente; limites/IDs; importações concorrentes sem sobrescrita. Aviso de chunk JS grande permanece.
Chromium 153 desktop e Pixel 7 emulado: IndexedDB nativo após recarregar, download JSON, impressão gerada em PDF A4 de duas páginas com texto literal seguro, tela sem overflow. PDF e tela inspecionados visualmente. Aplicação de produção com service worker: resumo persistido disponível após recarregamento offline. Sem chamada Gemini real nesses testes. Android físico, diálogo manual Salvar PDF, salvamento de resumo gerado real e transferência JSON aguardam publicação e teste do usuário.

## Instalação
Enviar sete arquivos à raiz do GitHub, preservando src/ e tests/. Não incluir evidence/, node_modules/ ou dist/. Após Render Live, gerar um resumo, salvar na biblioteca, recarregar para verificar, exportar PDF e backup de resumos. Depois conferir no Android; transferência para outro aparelho deve usar backup de resumos, não Sincronizar Agora.
Baseline ZIP original preservado sem alterações.
