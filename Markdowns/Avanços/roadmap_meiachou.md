# Mei Achou — Roadmap Mestre & Checklist de Execução

> Lista viva de acompanhamento do projeto. À medida que cada entrega for validada (`typecheck`, `test`, `build`), marcamos os itens como concluídos (`[x]`).
> **Regra de ordem definida:** concluir primeiro todas as funcionalidades de produto (Ondas 1 a 4) localmente e deixar Deploy (Vercel), domínio, Resend, WhatsApp oficial e cobrança (AbacatePay) para a **Onda 5 (Lançamento)**.

---

## Fase 0 — Base, Segurança, MVP Core & Visual (Concluído)

- [x] Arquitetura base Next.js 16 + TypeScript strict (`noUncheckedIndexedAccess`) + Tailwind v4 + Drizzle ORM + Neon Postgres
- [x] Fundação de segurança em camadas (`server-only`, CSP com nonce em `src/proxy.ts`, SSRF allowlist, CSRF/same-origin, rate limiting HMAC, logs redigidos)
- [x] Consulta de CNPJ (BrasilAPI + fallback Minha Receita) e diagnóstico determinístico de prontidão
- [x] Ingestão PNCP MG com deduplicação por `numeroControlePNCP` e fila `jobs`/outbox
- [x] Motor de matching auditável (`material` vs. `serviço`, distância Haversine nos 853 municípios de MG, regras CNAE→termos, semáforo explicável)
- [x] Autenticação sem senha via Better Auth (magic link) e onboarding de empresa em `/app`
- [x] Carteira de certidões sem upload (alertas 15/7/1 dias + links oficiais)
- [x] Kit de Proposta v1 (calculadora de preço completa, checklist, rascunho e exportação `.txt`)
- [x] Detalhe sob demanda da oportunidade (itens e arquivos reais do PNCP com cache no Neon + drawer animado)
- [x] Feedback de filtro + registro de desfecho da disputa (*enviou / ganhou / não ganhei*)
- [x] Painel `/admin` (revisão de matches, regras CNAE sem deploy, funil, Métrica Norte e rodadas PNCP)
- [x] Alinhamento visual completo ao padrão **Vamos Orçar** (paleta `#ECEBE6`/`#F6F5F2`, pílula central glass, véu de scroll, `framer-motion`, landing em 2 telas, `/entrar` centralizado, rail lateral no `/app`)
- [x] Conformidade LGPD (`/termos`, `/privacidade`, webhook WhatsApp com opt-out HMAC)
- [x] Testes automatizados de isolamento multi-tenant (IDOR/BOLA), CSRF, SSRF + CI no GitHub Actions (`.github/workflows/ci.yml`)
- [x] Kit operacional de infraestrutura pronto (`vercel.json`, `GET /api/health`, `.env.example`)

---

## Onda 1 — Core de Gestão, Busca & Assessoria (Multi-empresa)

- [ ] **Cadastro de Clientes (Multi-empresa para Assessorias)**: seletor de empresa ativa (*Workspace Switcher*) na navbar do `/app` + tela para cadastrar/gerenciar múltiplas empresas clientes sobre `company_memberships`
- [ ] **Pipeline Kanban**: visão em colunas (*Novas → Analisando → Proposta Enviada → Ganhas / Perdidas*) sincronizada com `matches.status` e movimentação rápida
- [ ] **Busca Livre de Licitações**: busca direta em toda a base PNCP ingerida (palavra-chave, município/UF, modalidade, faixa de valor, exclusiva ME/EPP)
- [ ] **Propostas Abertas**: visão dedicada com contagem regressiva e filtros rápidos (*Fecha hoje*, *Até 3 dias*, *Até 7 dias*)
- [ ] **Meus Alertas & Preferências da Empresa**: tela no `/app` para editar raio (km), faixa de valor, termos excluídos (`excludedTerms`), opt-in de e-mail/WhatsApp e recalcular matches em 1 clique + aprendizado automático ao marcar feedback negativo
- [ ] **Simulador de Proposta (Cenários)**: evoluir a calculadora para comparar 3 cenários lado a lado (*Conservador*, *Competitivo*, *Agressivo*) com margem e lucro líquido
- [ ] **Análise de Performance no `/app`**: painel individual da empresa com conversão (*oportunidades → propostas → vitórias*), ticket médio disputado/ganho e motivos de descarte

---

## Onda 2 — Geografia, Contratos, Fornecedor 360° & Caronas ARP

- [ ] **Heatmap Geográfico (MG)**: mapa interativo de calor sobre os 853 municípios de MG por volume de compras abertas e valor estimado total
- [ ] **Tracker de Contratos**: tabela `contracts` no Neon para promover oportunidades ganhas (`won`) com controle de vigência, valor contratado, aditivos, saldo/medições e alertas de vencimento
- [ ] **Perfil Fornecedor 360°**: visão unificada de CNPJ, CNAEs, prontidão documental, histórico de participação e consulta a sanções públicas (CEIS/CNEP)
- [ ] **Mapa de Caronas ARP**: ingestão do endpoint público de Atas de Registro de Preços do PNCP (`/api/consulta/v1/atas`) com filtros por órgão, vigência e adesão permitida

---

## Onda 3 — Inteligência & IA Estruturada

- [ ] **Gerador de Proposta com IA**: gerar proposta comercial e carta de apresentação personalizadas a partir dos itens reais do PNCP + dados da empresa (saída estruturada via Zod no servidor)
- [ ] **Copiloto Start**: assistente contextual da oportunidade e da empresa para tirar dúvidas rápidas sobre o objeto, prazos e preparação (sempre com link oficial e aviso de conferência)
- [ ] **Watchdog de Pontos de Atenção / Irregularidades**: detecção automatizada de sinais objetivos no texto/prazo do edital (prazo exíguo, exigência incomum de marca/atestado, inconsistência ME/EPP) apresentados como alertas de conferência

---

## Onda 4 — Inteligência Histórica Profunda

- [ ] **Score ME/EPP por UASG**: cruzamento histórico por `orgaoCnpj`/UASG para medir o percentual de compras exclusivas e vencidas por ME/EPP
- [ ] **Benchmarking Setorial**: comparativo de valor estimado vs. valor homologado médio por CNAE/segmento em MG
- [ ] **Score de Risco do Órgão**: índice baseado em histórico de compras anuladas, revogadas ou desertas no PNCP + indicadores públicos
- [ ] **Jurisprudência Curada**: biblioteca pesquisável (RAG) com acórdãos e súmulas reais do TCU e TCE-MG (zero geração livre sem fonte verificada)

---

## Onda 5 — Lançamento, Canais & Cobrança (Etapa Final)

- [ ] **Planos & Paywall (`AbacatePayBillingProvider`)**: ativar checkout de assinatura (Pix Automático + cartão recorrente), portal do cliente, webhooks idempotentes e controle de recursos por plano (*Essencial* / *Pronto para disputar* / *Assessoria*)
- [ ] **Neon Produção + Deploy na Vercel**: branch de produção com `-pooler`, teto de compute, alertas de gasto, `npm run db:push`, deploy com segredos rotacionados, validação de `/api/health` e dos 3 crons diários
- [ ] **Domínio + Resend**: configurar domínio próprio com SPF, DKIM e DMARC e validar entrega de magic link e resumos
- [ ] **WhatsApp Oficial (Meta Cloud API)**: aprovar template de utilidade, ativar webhook em produção e testar opt-in/opt-out real
- [ ] **Pré-lançamento comercial**: busca de anterioridade INPI, fluxo de NFS-e, monitoramento Sentry/Uptime e validação com 5–10 empresas de MG
