# MEMORA+ — Cota persistente da IA — 28/11/2026

Base: revisão publicada 690d0679a96c5c9c6c0425dcc1a9259062852ac7. Trabalho em cópia isolada. Nenhum push/deploy/alteração Firebase, nenhum acesso a credenciais reais ou banco de produção.

## Resultado preparado

Contabilização server-only em Firestore com OAuth de conta de serviço via google-auth-library 10.9.1. Essa versão já era dependência transitiva de @google/genai; foi declarada diretamente sem alterar versões transitivas. Dois documentos transacionais por reserva: `_memora_ai_quota/global` e `_memora_ai_quota/u_<SHA256 UID>`. Uma janela UTC e contagem em cada documento. Nenhuma migração no IndexedDB ou mudança em questões, resumos, histórico ou regras Firebase.

Ativação explícita permite configurar primeiro sem interromper o uso atual. Sem `AI_QUOTA_STORAGE=firestore`, continua memória; o recurso persistente NÃO está ativo apenas por publicar os arquivos. Ao selecionar firestore, configuração inválida/erros de permissão/conexão/resposta/dados interrompem a geração com AI_QUOTA_UNAVAILABLE (503). Sem fallback para RAM. Limite atingido retorna AI_QUOTA_LIMIT (429) com Retry-After. Contadores do futuro não são resetados por relógio regressivo; conteúdo inválido bloqueia sem ser reparado silenciosamente.

Somente transações comprovadamente abortadas (409/ABORTED) são repetidas até três tentativas. Commit de resultado incerto não é repetido; pode contar a tentativa sem chamar a IA. Não há repetição automática de geração. A aquisição do slot local de concorrência ocorre antes do await da cota e é liberada em falhas. Logs de quota só usam rótulo fixo, sem erro remoto bruto, token, UID, chave ou conteúdo.

## Limites preservados

10 tentativas por usuário/hora, 30 globais/hora. Compartilhadas pelas três rotas, incluindo falhas posteriores e cancelamentos após reserva. Concorrência local: uma por usuário, duas por processo; isso não é semáforo distribuído. Auth continua validando ID token no Firebase, com limitação pré-auth local. As cotas persistentes protegem a contagem entre réplicas/reinícios, não implementam preços/assinaturas nem teto financeiro por tokens. Falta ativar/testar a integração real antes de dizer que está operacional.

## Testes

npm run verify: TypeScript, lint, 70 testes sem falha, build/PWA e oito verificações HTTP aprovados. Testes adicionais usam transporte Firestore simulado: instâncias novas, limite global/per-user, disputa pela última vaga, virada de hora, dados corrompidos, relógio regressivo, falha ambígua de commit, permissão/resposta inválida e configuração. Integração HTTP valida bloqueio da IA por cota/indisponibilidade e recuperação do slot. Nenhuma chamada real Gemini/Firestore foi efetuada nos testes desta etapa.

Modo real ainda depende de credencial/permissão do proprietário, deployment e homologação no Render. O health só informa modo, sem garantir conectividade. Dependências antigas mantidas; avisos npm/bundle não foram ocultados. Fase 4D permanece pausada.

## Próximas etapas de lançamento

Publicar este pacote, configurar a credencial no Render, ativar firestore e homologar reinício/contador. Depois: aparência e legibilidade mobile (tamanho/espessura das letras e cores de botões com contraste), definição de planos/pagamento e revisão para usuários externos. Não prometer prontidão comercial nem percentual mensurável sem escopo fechado.
