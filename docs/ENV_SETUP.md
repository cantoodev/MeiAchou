# Configuração de Ambiente (`.env.local`)

Crie o arquivo `.env.local` na raiz do projeto (ele já está ignorado no `.gitignore` — nunca versione segredos):

```bash
# URL pública da aplicação (usada por Better Auth, CORS e validação de origem)
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Neon Postgres — SEMPRE use a connection string com pooling (-pooler) em produção
DATABASE_URL="postgresql://user:password@ep-example-pooler.us-east-2.aws.neon.tech/meiachou?sslmode=require"

# Better Auth — gere com: openssl rand -base64 32 (mínimo 32 caracteres)
BETTER_AUTH_SECRET="substitua-por-uma-chave-aleatoria-com-pelo-menos-32-caracteres"
BETTER_AUTH_URL="http://localhost:3000"

# Pepper secreto para hash HMAC de IP/chaves no rate limit e auditoria (mínimo 32 chars)
RATE_LIMIT_PEPPER="substitua-por-um-pepper-aleatorio-com-pelo-menos-32-caracteres"

# Segredo para proteger rotas disparadas pelo Vercel Cron (Header Authorization: Bearer)
CRON_SECRET="substitua-por-um-segredo-forte-para-o-cron"

# E-mail transacional (Resend) — obrigatório em produção para magic link
RESEND_API_KEY=""
EMAIL_FROM="Mei Achou <acesso@meiachou.com.br>"

# WhatsApp oficial Meta Cloud API (fase de alertas)
META_WHATSAPP_TOKEN=""
META_WHATSAPP_PHONE_NUMBER_ID=""
META_WHATSAPP_WEBHOOK_VERIFY_TOKEN=""
META_APP_SECRET=""

# AbacatePay — será integrado apenas na etapa final do projeto
ABACATEPAY_API_KEY=""
ABACATEPAY_WEBHOOK_SECRET=""
```
