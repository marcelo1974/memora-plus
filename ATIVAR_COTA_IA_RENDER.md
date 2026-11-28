# Ativar a contagem persistente de IA no Render

## 1. Publicar a preparação

Envie os arquivos do pacote ao GitHub nos mesmos caminhos, incluindo package.json e package-lock.json, e aguarde Deploy succeeded. Nenhuma chave real está no pacote. O modo anterior em memória continua até a ativação explícita; nenhum plano pago deve depender dele como limite persistente.

## 2. Criar a credencial privada (somente o proprietário)

Abra https://console.cloud.google.com/iam-admin/serviceaccounts?project=gen-lang-client-0270770202 e confirme o projeto gen-lang-client-0270770202. Crie uma conta de serviço dedicada, por exemplo memora-ai-quota, com papel Cloud Datastore User (`roles/datastore.user`). Não conceda Owner/Editor. Este papel ainda dá acesso a dados do projeto; conserve a chave somente no servidor. Quando possível, restrinja a política IAM ao banco nomeado com ajuda de um administrador.

Na conta criada: Chaves → Adicionar chave → Criar nova chave → JSON. Salve o arquivo em local privado, fora da pasta do repositório. Se a organização bloquear chaves de conta de serviço, não tente contornar: é necessário outro mecanismo de identidade de servidor antes de ativar. A chave pública em firebase-applet-config.json não serve para esse propósito.

NÃO envie esse arquivo ao GitHub, chat, Drive público ou pasta public do app. Não gere/compartilhe screenshots que mostrem o private_key. A .gitignore oferece proteção local parcial, mas o upload manual pelo navegador também exige cuidado.

## 3. Configurar no Render

Serviço memora-plus → Environment:

- FIREBASE_SERVICE_ACCOUNT_JSON: conteúdo completo do JSON privado (somente no campo de segredo do Render).
- AI_QUOTA_STORAGE: firestore.

Mantenha GEMINI_API_KEY como já está. Salve e aguarde nova publicação/reinício. A conta precisa acessar o banco `ai-studio-memora-9c5d3cde-81af-415d-9d1b-487d2085f1cb`. Regras Firestore atuais permitem apenas as subcoleções de usuário, sem acesso de cliente à coleção de cota. Não adicione uma regra pública para corrigir erro de quota: credenciais administrativas usam IAM.

## 4. Confirmar ativação real

- Abra /api/health: deve informar aiQuotaStorage firestore. Isso confirma configuração, não acesso ao banco.
- Faça uma geração pequena autenticada pelo app. No Firestore, confira `_memora_ai_quota/global` e o contador do usuário; ambos devem aumentar uma unidade. Não compartilhe valores de credenciais.
- Reinicie o serviço no Render e faça outra geração dentro da mesma hora UTC. A contagem deve continuar, sem voltar a um.
- Teste PC/celular com a mesma conta; chamadas compartilham o limite. Não é necessário gastar chamadas até atingir o limite em produção para provar a lógica já coberta pelos testes.
- Se houver AI_QUOTA_UNAVAILABLE, preserve os dados; confira projeto, banco e IAM. Não poste a chave nos logs/chat. O restante do app deve funcionar.

## Recuperação controlada

Se a ativação bloquear a IA, AI_QUOTA_STORAGE=memory restaura o comportamento anterior após salvar/reiniciar. Isso é rollback explícito pelo proprietário; elimina a proteção persistente enquanto estiver em memory. Não apague a coleção de cota, não altere chaves Gemini e não desative regras para resolver o problema. Se a chave for exposta, revogue-a no Google Cloud e substitua-a no Render.

## Limitação comercial

Cota por tentativas não é teto de gastos em reais. Firestore também envolve operações de serviço; o custo depende do uso/configuração. Antes de cobrar, definir limites e preços, meios de pagamento, atendimento e tratamento de dados. Esta etapa não implementa cobrança.
