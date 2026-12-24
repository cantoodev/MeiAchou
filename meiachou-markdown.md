**Especificação de MVP · Dezembro de 2026**

# Mei Achou — MVP escrito e stack ideal

Achou uma compra pública para o seu MEI — e deixou sua empresa pronta para disputar.

> **Decisão em uma frase:** validar em 3–7 dias com CNPJ + amostra real; depois construir um beta vendável, em Minas Gerais e poucos segmentos, com TypeScript, Next.js, Neon Postgres e AbacatePay em um monólito modular — sem microserviços, sem chatbot e sem automação de lances.

| MG | R$ 49,90 | R$ 79,90 | 3–5 sem. |
| --- | --- | --- | --- |
| recorte inicial | plano de teste /mês | plano com kit /mês | beta em tempo integral |

**Para quem:** Lucas, desenvolvedor solo, com produto low ticket para MEI, ME e EPP, venda self-service (o cliente compra sozinho, sem reunião) e baixo investimento inicial.

**O que este documento é:** a especificação do produto real a construir a partir do protótipo interativo já criado. **O que ele não é:** as integrações com PNCP, Receita/CNPJ, WhatsApp e pagamentos ainda não existem — aqui está como construí-las, em que ordem e com quais critérios para continuar, pivotar ou parar.

**Nome escolhido para o MVP: Mei Achou.** A ideia é comunicar descoberta e benefício logo no nome: o sistema encontra compras públicas compatíveis com o MEI e ajuda a empresa a se preparar para participar. Em consulta preliminar realizada em 20/12/2026, o domínio `meiachou.com.br` estava disponível no Registro.br e não foi encontrada uma marca idêntica em uso na pesquisa web inicial. A pesquisa no INPI foi interrompida antes da conclusão, portanto o nome ainda deve passar por busca completa de anterioridade no INPI, redes sociais e lojas de aplicativos antes de investimento relevante em marca ou protocolo de registro.

Preços de fornecedores foram consultados em novembro/dezembro de 2026 e mudam; confirme a tabela vigente antes de contratar. Fontes na última página.

## 1. Resumo executivo: vender prontidão, não só alerta

O pequeno fornecedor não perde compra pública só por não saber que ela existe. Perde porque descobre tarde, não sabe se pode participar, está com documento vencido, erra o preço ao esquecer frete e imposto, ou desiste diante de um edital confuso.

O MVP ataca essa cadeia inteira com um fluxo curto: a pessoa digita o CNPJ sem criar conta, vê na hora um diagnóstico de prontidão e oportunidades compatíveis em Minas Gerais, assina na AbacatePay por Pix Automático ou cartão recorrente e passa a receber um resumo diário no WhatsApp, com documentos acompanhados e um kit para preparar a proposta. O envio continua no portal oficial de cada compra.

> **Recomendação:** não construir o sistema completo antes de validar. Primeiro, landing com consulta de CNPJ e amostra real (mesmo que montada manualmente) para medir conversão e tentar pré-venda. Só com sinal de demanda, construir o beta vendável.

### Como ler este documento

| Parte | Responde |
| --- | --- |
| Problema, escopo e fluxo | O que construir — e o que deixar fora |
| Requisitos e critérios de aceite | Como saber que cada módulo está pronto |
| Stack, arquitetura e dados | Com o que construir, gastando pouco |
| Custos, roadmap e validação | Quanto custa, em quanto tempo e quando parar |

### Premissas que sustentam o plano

- **Recorte estreito vence cobertura ampla:** Minas Gerais e poucos segmentos bem mapeados geram matches mais precisos que “Brasil inteiro, todos os ramos”.
- **Um contrato paga o ano:** a R$ 49,90–79,90/mês, uma única venda ao governo costuma cobrir muitas mensalidades — esse é o argumento de venda, não a tecnologia.
- **Self-service é requisito, não preferência:** se precisar de reunião para vender, o modelo low ticket quebra.

## 2. Problema, público e diferencial

### O problema

Órgãos públicos compram todos os dias, com prazos muitas vezes curtos. Monitorar portais, ler editais e manter certidões em dia exige tempo que o dono de uma empresa pequena não tem. Resultado: oportunidade perdida por prazo, documento ou insegurança — não por preço.

### Público inicial

- **MEI, ME e EPP** que já vendem produto ou serviço recorrente e poderiam atender prefeitura, escola, universidade e outros órgãos.
- **Segmentos de partida sugeridos:** manutenção, reparos e pintura; e fornecedores recorrentes (material de escritório, limpeza, gêneros e itens de reposição). São ramos com compra frequente, valor compatível com empresa pequena e CNAE fácil de mapear.
- **Fora do foco inicial:** empresas grandes, licitações complexas de engenharia e quem precisa de robô de lances.

### Diferencial contra as alternativas

|  | OportuniMEI | Contrata+Brasil | Mei Achou (MVP) |
| --- | --- | --- | --- |
| **Proposta** | Radar: CNPJ, resultado na hora, alerta no WhatsApp/e-mail | Canal oficial e gratuito de oportunidades, foco em MEI | Radar + prontidão para disputar |
| **Diagnóstico** | Quantidade de oportunidades | Não é o foco | % de prontidão e o que falta |
| **Seleção** | Compatível com atividade/cidade | Oportunidades do programa | Semáforo explicável: vale / avalie / ignore |
| **Documentos** | Guia geral | Não acompanha vencimentos | Carteira com status e alerta de vencimento |
| **Proposta** | Com o usuário | Fluxo oficial do programa | Kit + calculadora de preço + checklist |

Leitura honesta: o governo oferece uma opção gratuita e o OportuniMEI já faz bem o alerta. Se o Mei Achou for “mais um aviso no WhatsApp”, perde. O diferencial defensável é preparar a empresa: diagnóstico, semáforo, documentos e kit.

## 3. Escopo do MVP: o mínimo que já pode cobrar

### Entra

- Landing com campo de CNPJ, sem cadastro inicial
- Consulta de CNPJ e diagnóstico de prontidão
- Ingestão de oportunidades do PNCP em MG
- Matching por CNAE, palavras-chave, cidade/raio, valor e prazo
- Lista e detalhe da oportunidade em linguagem simples
- Semáforo explicável (motivo visível, não nota mágica)
- Documentos e vencimentos, sem upload no início
- Kit de proposta: checklist + calculadora de preço
- Alertas por e-mail e WhatsApp oficial, com opt-in
- Assinatura na AbacatePay com Pix Automático e cartão recorrente (quando liberados na conta); área do cliente com magic link (link de acesso por e-mail, sem senha, via Better Auth)
- Feedback “tenho interesse / ignorar” para aprender
- Admin simples: revisar matches e ver métricas

### Não entra

- Robô de lances ou envio automático de proposta
- Análise jurídica completa do edital
- Chatbot como produto principal
- Aplicativo mobile nativo
- Cobertura nacional ou todos os segmentos no lançamento
- Armazenamento de certidões e arquivos do cliente
- Garantia de vitória ou promessa de contrato
- Histórico de preços de compras similares (fase 2)

> **Regra de corte:** se algo não ajuda o cliente a descobrir, decidir ou preparar uma proposta nesta semana, fica para depois do primeiro pagamento.

### Por que não lançar nacional e para todos os segmentos?

Não é uma limitação técnica do PNCP: os dados são nacionais. O recorte inicial é uma decisão de qualidade, custo e validação. Cada segmento usa termos, CNAEs, documentos, atestados, valores e prazos diferentes; tentar atender todos ao mesmo tempo aumenta falsos positivos, suporte e tempo de mapeamento. Cobertura nacional também amplia oportunidades distantes ou inviáveis para um MEI, mesmo quando o objeto combina com a atividade.

Começando por Minas Gerais e um ou dois segmentos, é possível revisar os matches manualmente, aprender o vocabulário real dos editais, ajustar termos negativos e comprovar precisão antes de escalar. A arquitetura já deve nascer preparada para expansão, mas a venda e o suporte do beta ficam limitados ao recorte. Depois que a precisão, a conversão e a retenção forem validadas, novos estados e segmentos entram um por vez, com mapeamento e revisão próprios.

### Planos de teste

| Plano | Preço | Inclui |
| --- | --- | --- |
| Essencial | R$ 49,90/mês | Diagnóstico, oportunidades com semáforo, documentos/vencimentos, alertas e-mail + WhatsApp |
| Pronto para disputar | R$ 79,90/mês | Tudo do Essencial + kit de proposta e calculadora |

Preços são hipótese de teste; validar com pré-venda antes de fixar.

## 4. Fluxo do usuário: do CNPJ ao portal oficial

1. **Chega pela landing** (busca, indicação, contador, associação) e digita só o CNPJ. Nenhuma conta, nenhuma senha.
2. **Consulta automática:** o sistema busca nome, cidade, porte e CNAEs da empresa e cruza com as oportunidades já coletadas do PNCP em MG.
3. **Resultado na hora:** “Sua empresa está X% pronta. Encontramos N oportunidades compatíveis. Falta: cadastro no SICAF e certidão municipal.” Parte dos detalhes fica visível; o restante, atrás da assinatura.
4. **Assina sem fricção:** nome, e-mail, WhatsApp e pagamento no checkout de assinatura da AbacatePay (Pix Automático autorizado uma vez no app do banco, ou cartão recorrente com confirmação na primeira cobrança). A conta nasce nos bastidores no Better Auth; o acesso é por magic link.
5. **Confirma preferências:** cidades/raio, faixa de valor, o que faz e não faz; aceita o WhatsApp (opt-in).
6. **Recebe o resumo diário** em dia útil: melhor oportunidade, prazo e link para a lista. Responde “tenho interesse”, “não atendo essa cidade”, “valor baixo” ou “não faço esse serviço” — e o filtro aprende.
7. **Abre a oportunidade** na página do Mei Achou: objeto traduzido, itens, local, prazo, documentos exigidos, semáforo com motivo e botões para o edital oficial e para o portal de proposta.
8. **Prepara com o kit:** checklist, calculadora (custo + frete + imposto + embalagem + prazo de recebimento) e rascunho de proposta para revisar.
9. **Envia no portal oficial** daquela compra (Compras.gov.br, portal estadual/municipal ou plataforma credenciada, conforme o campo `linkSistemaOrigem` do PNCP). O Mei Achou nunca envia por ele.
10. **Conta o resultado** (enviou / ganhou / perdeu), alimentando métricas e retenção.

> O caminho é **WhatsApp → página do Mei Achou → edital oficial → portal de proposta**. Mandar o cliente direto ao portal do governo o joga numa página confusa; a página intermediária é onde o diferencial aparece.

## 5. Requisitos por módulo e critérios de aceite

| Módulo | Requisito | Aceite mensurável |
| --- | --- | --- |
| Consulta CNPJ | Validar dígito, consultar fonte, cachear, tratar erro | Resultado em até 5 s em 95% das consultas; CNPJ inválido não chama a API; limite de consultas por IP |
| Diagnóstico | Prontidão a partir de porte, CNAE, documentos declarados | Mesma entrada gera mesma nota; cada item faltante tem ação e link oficial |
| Ingestão PNCP | Coletar MG, deduplicar, atualizar prazos/retificações | Rodada diária sem duplicar por `numeroControlePNCP`; falha registrada e reexecutável |
| Matching | CNAE→termos, cidade/raio, valor, prazo, porte | Todo match exibe motivo; revisão manual mede precisão semanal |
| Oportunidade | Resumo simples, itens, arquivos, links oficiais | Botões de edital e proposta presentes quando o PNCP os fornece; aviso de conferência visível |
| Documentos | Status e vencimento sem upload | Alerta 15, 7 e 1 dia antes; prontidão recalcula ao atualizar status |
| Kit/calculadora | Checklist e preço com custos completos | Cálculo reproduzível e exportável; nenhum envio automático |
| Alertas | E-mail + WhatsApp oficial com opt-in/opt-out | No máximo 1 resumo/dia útil; opt-out interrompe em até 24 h; status de entrega registrado |
| Assinatura | AbacatePay: Pix Automático/cartão recorrente, checkout, portal do cliente, trial/troca de plano quando aplicável, retentativas e webhooks | Acesso libera/bloqueia só por webhook confirmado (`subscription.completed`, `subscription.renewed`, `subscription.payment_failed`, `subscription.cancelled` etc.); evento repetido não duplica cobrança/acesso; cancelamento e falha de pagamento testados |
| Admin | Revisar matches, funil e falhas | Filtrar matches ruins e ajustar termos sem deploy de código |

Critério geral de “pronto”: fluxo completo testado de ponta a ponta com CNPJ real de teste, oportunidade real do PNCP e pagamento em ambiente de teste da AbacatePay.

## 6. Stack ideal: uma linguagem, um repositório, custo baixo

A escolha otimiza para **desenvolvedor solo**: menos peças, menos contas, menos deploy. TypeScript em tudo significa reaproveitar tipos e validação do formulário ao banco.

| Camada | Escolha | Por quê |
| --- | --- | --- |
| App web + API | Next.js (App Router) + React | Landing com SEO, área do cliente e APIs/Server Actions no mesmo projeto |
| Interface | Tailwind CSS + shadcn/ui ou componentes próprios | Visual profissional sem designer; componentes copiados para o repo, sem dependência pesada |
| Banco | Neon Postgres (serverless) | Postgres de verdade, branching para dev/preview, autoscaling e scale-to-zero: paga pelo uso, sem mensalidade mínima no Launch |
| Login | Better Auth (magic link e sessões), com tabelas no próprio Neon | Login sem senha sem depender de serviço de Auth externo; usuários e sessões ficam no seu banco |
| Acesso a dados | Drizzle ORM (migrações e consultas tipadas); Zod para validação | Consultas previsíveis; entrada externa sempre validada; conexão pelo servidor, com pooling do Neon |
| Busca | Postgres com `pg_trgm` e busca textual; PostGIS opcional | Matching por termos e distância sem serviço extra de busca |
| Jobs agendados | Vercel Cron disparando rotas internas + tabela de jobs/outbox no Postgres | Sem fila externa no início; idempotência, retries e registro de falhas na própria aplicação |
| Arquivos (futuro) | Cloudflare R2, apenas se houver upload | No MVP não há arquivo do cliente; nada de storage antes da necessidade |
| Estado no cliente | TanStack Query só onde necessário | Evitar complexidade onde Server Components resolvem |
| Hospedagem | Vercel | Deploy simples do Next.js; Hobby só para protótipo não comercial |
| Pagamentos | AbacatePay (Assinaturas) | Pix Automático e cartão recorrente, checkout pronto, portal do cliente e webhooks, sem mensalidade |

> **Vercel Hobby não é para operar cobrando:** é plano pessoal/não comercial. Ao cobrar, migrar para o Pro (US$ 20/mês por seat de quem faz deploy, com US$ 20 de crédito de uso, preços consultados em nov/dez de 2026) ou avaliar Cloudflare, Railway ou Render se o custo apertar.

### Por que Neon (e o que se perde sem o pacote integrado)

A alternativa anterior considerada era o Supabase, que entrega Postgres, Auth, Storage e funções em um pacote só. O Neon foi escolhido como Postgres principal porque combina melhor com um MVP solo e barato: **branching** cria cópias do banco em segundos para desenvolvimento, preview e teste de migração; **autoscaling** ajusta o compute à demanda; **scale-to-zero** suspende o banco após cerca de 5 minutos ocioso, então período sem uso não consome compute; e o plano Launch **não tem mensalidade mínima** — paga-se por CU-hour e armazenamento usados.

O preço dessa escolha é montar as peças: autenticação vira Better Auth rodando na aplicação, arquivos futuros vão para o Cloudflare R2 e tarefas agendadas são disparadas pelo Vercel Cron. Em troca, a stack fica mais enxuta e portátil — é Postgres comum, acessível por qualquer ORM ou cliente, sem prender o produto a APIs de um único fornecedor.

Cuidados práticos com o Neon:

- **Cold start:** a primeira consulta após um período ocioso pode demorar um pouco mais enquanto o compute acorda. Se a latência incomodar com clientes pagantes, avaliar compute mínimo maior ou desativar o scale-to-zero no Launch (o custo passa a ser contínuo).
- **Pooling:** usar a connection string com pooling do Neon a partir das funções serverless da Vercel, para não estourar conexões.
- **Teto e alertas:** configurar limite máximo de compute (autoscaling) e alertas de gasto desde o início, para uma rotina descontrolada não virar fatura surpresa.
- **Acesso só pelo servidor:** o navegador nunca fala direto com o banco. A autorização vive na aplicação — toda consulta filtra por empresa/usuário da sessão do Better Auth. A Neon Data API com JWT e Row Level Security existe como opção futura, mas **não é o padrão** deste MVP; RLS não é premissa da arquitetura.

**Preços do Neon (consulta dez/2026; mudam — confirme antes de contratar):** Free com 100 CU-hours por projeto/mês e 1 GB de armazenamento por projeto, com scale-to-zero após 5 minutos; Launch sem mínimo mensal, a US$ 0,106 por CU-hour e US$ 0,35 por GB-mês de armazenamento. O Free serve para validar; com cliente pagante, Launch pelo uso, com janela de restauração e alertas configurados.

## 6.1 Integrações: onde cada dado nasce

| Serviço | Uso no MVP | Cuidado |
| --- | --- | --- |
| **PNCP** (API pública de consultas) | Contratações com proposta aberta/publicações, itens e arquivos; link do sistema de origem | API não “gera” edital: entrega dados e arquivos do órgão. Guardar link oficial e verificar retificações |
| **CNPJ**: BrasilAPI / Minha Receita | Nome, cidade, porte, CNAEs na consulta inicial | Serviço comunitário, sem SLA (garantia). Cachear, ter fallback e avaliar SERPRO/provedor pago com receita |
| **IBGE** | Municípios e coordenadas para raio de atendimento | Carregar uma vez e cachear; não consultar a cada match |
| **WhatsApp**: API oficial Meta (Cloud API), direto ou via BSP | Resumo diário, lembrete de prazo, respostas de feedback | Template aprovado, opt-in/opt-out, webhook de status. Nada de automação não oficial: risco de bloqueio do número |
| **AbacatePay** (Assinaturas) | Checkout de assinatura com Pix Automático e cartão recorrente, portal do cliente (trocar cartão/cancelar), trial e troca de plano quando aplicável, retentativas de cobrança recusada e webhooks | Em produção, assinaturas precisam estar liberadas na conta; Pix Automático é liberado conta a conta e cartão recorrente é ativado sob consulta/análise — solicitar com antecedência. Boleto é cobrança avulsa, não meio de assinatura. Nota fiscal não é premissa do gateway: tratar NFS-e como processo separado, a validar com contador/provedor |
| **E-mail**: Resend ou Amazon SES | Magic link do Better Auth, lista completa, lembretes | Domínio próprio com SPF, DKIM e DMARC configurados |
| **IA para resumir edital** | Só em oportunidade compatível ou com interesse | Saída estruturada validada com Zod, link para o oficial e aviso de conferência |

**Documentos/PDF:** não baixar todos os PDFs do PNCP. Buscar arquivos só do que combina com algum cliente ou recebeu “tenho interesse”; extrair texto com biblioteca Node (ex.: `unpdf`/`pdf-parse`); OCR só em fase posterior. Isso economiza armazenamento, processamento e custo de IA.

**Webhooks da AbacatePay:** liberar, renovar, bloquear e cancelar acesso a partir dos eventos `subscription.completed`, `subscription.trial_started`, `subscription.renewed`, `subscription.payment_failed`, `subscription.plan_changed` e `subscription.cancelled`. Validar a assinatura do webhook, guardar o evento recebido e processar de forma idempotente (evento repetido não duplica acesso nem cobrança). A retentativa de cartão recusado é configurável no checkout de assinatura; enquanto ela corre, o acesso segue a regra de inadimplência definida no produto (ex.: tolerância curta, depois bloqueio com aviso).

**Jobs e filas** (tarefas agendadas): começar simples — Vercel Cron disparando rotas internas protegidas (ingestão PNCP, matching, notificações, vencimentos) + tabela de jobs/outbox no Neon Postgres, com idempotência (rodar duas vezes não duplica), retries com espera crescente e registro de falhas. Evoluir para Upstash QStash/Redis ou Trigger.dev/BullMQ só quando o volume ou a duração das rotinas exigir.

## 7. Arquitetura: monólito modular, não microserviços

```text
Navegador (landing + área do cliente)
        │
        ▼
Next.js na Vercel ── páginas, APIs, Better Auth (magic link), webhooks, admin
        │  (acesso ao banco só pelo servidor, via Drizzle + pooling)
        ▼
Neon Postgres ── dados do produto, tabelas do Better Auth, jobs/outbox
        ▲
Vercel Cron ── ingestão PNCP · matching · notificações · vencimentos

Fontes externas:  PNCP · CNPJ (BrasilAPI/Minha Receita) · IBGE
Saídas:           AbacatePay (assinatura) · Meta WhatsApp · Resend/SES (e-mail)
Futuro, se houver upload: Cloudflare R2 (arquivos)
```

**Monólito modular** quer dizer um único sistema, organizado em módulos com fronteiras claras: `consulta-cnpj`, `ingestao-pncp`, `matching`, `documentos`, `proposta`, `notificacoes`, `assinatura`, `admin`. Para um desenvolvedor solo, isso é mais rápido de construir, testar e corrigir que vários serviços separados — e pode ser dividido depois, se um módulo virar gargalo.

### Qualidade e operação desde o dia 1

- GitHub com CI (testes automáticos a cada envio de código), ESLint/Prettier.
- Vitest para regras de matching/calculadora; Playwright para fluxos críticos (CNPJ → diagnóstico → checkout de teste).
- Segurança no CI: testes de autorização/isolamento entre empresas, auditoria de dependências, análise estática e secret scanning antes de publicar.
- Sentry para erros, logs estruturados, UptimeRobot ou Better Stack para saber se caiu.
- PostHog ou Plausible para o funil: visita → CNPJ → diagnóstico → assinatura.
- Ambientes separados de desenvolvimento e produção usando branches do Neon (dev/preview sem tocar nos dados reais); restauração testada a partir da janela de histórico do Neon, não só “backup ligado”.
- Limite máximo de compute e alertas de gasto do Neon configurados; connection string com pooling em produção.

> Regra prática: toda integração externa fica atrás de uma interface própria (`PncpClient`, `CnpjProvider`, `WhatsAppSender`). Trocar de provedor vira trocar uma peça, não reescrever o produto.

## 8. Modelo de dados principal

| Tabela | Campos-chave |
| --- | --- |
| `user` / `session` / `account` / `verification` | Tabelas do Better Auth no Neon: usuário, sessões, contas vinculadas e tokens de magic link/verificação |
| `users` (perfil do produto) | id (referência ao usuário do Better Auth), WhatsApp, preferências, criado em |
| `companies` | CNPJ único, razão social, cidade/UF, porte, situação, fonte e data da consulta |
| `company_cnaes` | empresa, CNAE, principal/secundário |
| `subscriptions` | usuário/empresa, plano, status, ids da assinatura/cliente/produto na AbacatePay, meio de pagamento, período vigente, trial quando houver |
| `billing_events` | eventos de webhook da AbacatePay recebidos (tipo, id externo, payload essencial, processado em) para idempotência e auditoria |
| `jobs` / `outbox` | tipo, payload, status, tentativas, próximo retry, erro — disparados pelo Vercel Cron |
| `opportunities` | `numeroControlePNCP` único, órgão, município/UF, objeto, valor, prazo, modalidade, `linkSistemaOrigem`, hash de atualização |
| `opportunity_items` / `opportunity_files` | itens, quantidades, valores; tipo do arquivo e URL oficial |
| `matches` | empresa × oportunidade, score, motivos (JSON), semáforo, status |
| `feedback` | match, resposta do usuário, canal, data |
| `documents` | empresa, tipo, status declarado, vencimento, link oficial de emissão |
| `proposal_kits` | match, checklist, cálculo de preço, rascunho |
| `notifications` / `consents` | canal, template, status de entrega; opt-in/opt-out com data e origem |
| `ingestion_runs` / `audit_logs` | rodada, contagens, erros; quem fez o quê e quando |

- **Deduplicação:** índice único em `numeroControlePNCP`; reingerir atualiza, nunca duplica.
- **Índices:** UF + prazo, município, busca textual no objeto, empresa + status em matches.
- **Histórico:** guardar o JSON bruto essencial da oportunidade para reprocessar matching sem nova coleta.

## 9. Matching e semáforo: score explicável, não caixa-preta

O coração do produto não é coletar edital — é **não mandar oportunidade errada**. Por isso o matching começa com regras auditáveis, revisadas manualmente, e não com um modelo opaco.

### Como o match é calculado

1. **CNAE → termos:** tabela curada por segmento, com sinônimos (“pintura”, “revestimento”, “manutenção predial”) e **termos negativos** que excluem o que a empresa não faz.
2. **Geografia:** cidade sede + raio de atendimento declarado; distância entra no score.
3. **Valor e capacidade:** faixa aceita pelo cliente, porte e exclusividade para ME/EPP quando constar; atenção ao teto do MEI para não empurrar contrato que estoura o limite.
4. **Prazo:** tempo restante suficiente para preparar documentos e proposta.
5. **Prontidão:** documentos vencidos ou exigência incompatível rebaixam o semáforo, com o motivo escrito.

| Semáforo | Significado | Exemplo de motivo |
| --- | --- | --- |
| Vale participar | Compatível, perto, valor e prazo ok | “Combina com seu CNAE, a 35 km, fecha em 4 dias” |
| Avalie com cuidado | Há um ponto de atenção | “Exige atestado técnico e fecha amanhã” |
| Provavelmente ignore | Incompatível ou inviável | “Valor acima da sua faixa e entrega a 400 km” |

- **Revisão manual inicial:** nos primeiros clientes, conferir os matches antes do envio e ajustar termos sem deploy.
- **Precisão medida:** % de matches marcados como úteis; meta de trabalho acima de 70% nos segmentos de partida antes de expandir.
- **Aprendizado:** respostas de feedback viram termos negativos e ajustes de raio/valor por empresa.

## 10. Segurança, LGPD e conformidade

**Requisito do produto:** o Mei Achou deve nascer com segurança em camadas no front-end e no back-end, seguindo práticas reconhecidas como OWASP Top 10 e OWASP ASVS. O objetivo é reduzir ao máximo o risco de invasão, vazamento, fraude e abuso. Nenhum sistema conectado à internet é 100% invulnerável; por isso, além de prevenir, o MVP precisa detectar, registrar, responder e recuperar-se rapidamente de incidentes.

### Segurança no front-end

- **Nenhum segredo no navegador:** chaves de API, tokens, credenciais do Neon e segredos da AbacatePay, Meta, Resend/SES e Better Auth ficam exclusivamente no servidor. Variáveis `NEXT_PUBLIC_*` só podem conter informações realmente públicas.
- **Cabeçalhos de segurança:** aplicar Content Security Policy (CSP) restritiva, preferencialmente com nonce/hash; `frame-ancestors` para impedir incorporação indevida; `X-Content-Type-Options: nosniff`; `Referrer-Policy`; `Permissions-Policy`; e HSTS em produção.
- **Proteção contra XSS:** confiar na escape padrão do React e evitar `dangerouslySetInnerHTML`. Qualquer HTML ou Markdown vindo de edital, PNCP ou usuário deve ser sanitizado com allowlist rigorosa antes da exibição.
- **Links externos seguros:** validar protocolos e destinos permitidos, usar `rel="noopener noreferrer"` e deixar claro quando o usuário está saindo para edital ou portal oficial.
- **Cookies e sessão:** cookies de autenticação com `HttpOnly`, `Secure` e `SameSite` apropriado; não guardar token de sessão em `localStorage` ou `sessionStorage`.
- **Proteção CSRF:** validar origem e usar o mecanismo anti-CSRF da autenticação/framework em formulários e ações que alteram estado.
- **Validação também no cliente:** validar CNPJ, e-mail, WhatsApp e formulários para melhorar a experiência, sem tratar essa validação como barreira de segurança; o back-end sempre repete a validação.
- **Erros sem vazamento:** mensagens genéricas para login, magic link e recuperação de acesso, sem revelar se um e-mail/CNPJ existe, stack trace, SQL, caminho interno ou detalhe de infraestrutura.
- **Scripts de terceiros sob controle:** evitar scripts externos desnecessários; quando forem indispensáveis, restringir pela CSP, revisar o fornecedor e usar Subresource Integrity quando aplicável.
- **Dependências atualizadas:** lockfile versionado, auditoria de vulnerabilidades, atualização frequente e remoção de pacotes não utilizados.

### Segurança no back-end

- **Autenticação forte:** Better Auth com magic link de uso único e validade curta, proteção contra reutilização/replay, invalidação de sessões quando necessário e e-mail transacional com SPF, DKIM e DMARC configurados.
- **Autorização em toda operação:** autenticação não basta. Cada rota, Server Action e job que acessa dados deve verificar usuário, empresa, plano e permissão no servidor. Nunca confiar em `companyId`, preço, plano ou status enviados pelo navegador.
- **Isolamento entre clientes:** toda consulta filtra pela empresa/usuário da sessão. Testes automatizados devem provar que o usuário A não lê, altera, exporta ou apaga dados da empresa B, inclusive por troca manual de IDs na URL/API (proteção contra IDOR/BOLA).
- **Banco somente pelo servidor:** Neon acessado apenas pelo back-end, com TLS, pooling e credenciais nunca expostas ao navegador. Usar usuário de banco com privilégio mínimo e credenciais separadas para desenvolvimento, homologação e produção. Neon Data API + RLS fica como opção futura, não como premissa.
- **Validação rigorosa de entrada:** schemas no servidor (por exemplo, Zod) para tipo, tamanho, formato, enumerações e limites de todos os parâmetros, corpos JSON, query strings e respostas de APIs externas.
- **Consultas parametrizadas:** usar Drizzle/queries parametrizadas; nunca montar SQL concatenando entrada do usuário. Revisar manualmente qualquer SQL bruto.
- **Rate limiting e antiabuso:** limites por IP, usuário, CNPJ e rota na consulta pública, login/magic link, checkout, feedback e endpoints caros. Aplicar captcha/desafio apenas quando houver abuso, para não prejudicar a conversão.
- **Proteção de borda:** HTTPS obrigatório, WAF/proteção contra bots e DDoS da Vercel ou Cloudflare quando aplicável, limites de tamanho de requisição e timeouts em chamadas externas.
- **CORS restritivo:** permitir somente origens conhecidas; APIs privadas não devem aceitar chamadas arbitrárias de outros sites.
- **Segredos e chaves:** segredos em variáveis de ambiente/cofre do provedor, nunca no código, Git, logs ou mensagens de erro. Ativar secret scanning no repositório, rotacionar chaves periodicamente e imediatamente após suspeita de exposição.
- **Contas administrativas protegidas:** MFA/passkeys e senhas únicas em gerenciador de senhas para GitHub, Vercel, Neon, AbacatePay, Meta, domínio/Registro.br e e-mail. Acesso administrativo ao produto com papel separado, privilégio mínimo e registro de auditoria.
- **Webhooks autenticados:** validar assinatura/autenticidade dos webhooks da AbacatePay e da Meta sobre o corpo bruto recebido, rejeitar eventos antigos/repetidos quando aplicável, guardar o evento e processar de forma idempotente. Nunca liberar acesso apenas porque o navegador retornou do checkout.
- **Pagamento fora do servidor:** cartão e dados financeiros ficam no checkout da AbacatePay; o banco do Mei Achou guarda somente IDs, meio de pagamento, status e eventos necessários.
- **Integrações externas tratadas como não confiáveis:** validar e limitar respostas do PNCP, BrasilAPI/Minha Receita e demais fontes; usar timeout, retry com backoff, limite de tamanho e allowlist de domínios/URLs para reduzir SSRF e indisponibilidade induzida.
- **Arquivos e editais com cautela:** no MVP, não aceitar upload de certidões. Ao baixar/processar PDFs e anexos oficiais, limitar tamanho/tipo, isolar o processamento, não executar conteúdo e considerar antivírus/sandbox antes de qualquer funcionalidade de upload.
- **Logs e auditoria sem dados sensíveis:** registrar eventos relevantes de login, alteração de plano, cancelamento, acesso administrativo e falhas de webhook, sem gravar senhas, tokens, chaves, cartão ou payloads pessoais desnecessários.
- **Monitoramento e alertas:** Sentry ou equivalente, uptime, alertas de erro, abuso, gasto e falha de jobs/webhooks. Definir um plano simples de resposta a incidente: conter, revogar chaves/sessões, corrigir, comunicar afetados quando necessário e registrar lições aprendidas.
- **Backups e recuperação:** backups/PITR conforme o plano do Neon, teto de compute, alertas de gasto e teste periódico de restauração. Backup nunca testado não deve ser tratado como recuperação garantida.
- **Segurança no desenvolvimento:** branch principal protegida, revisão de código, testes automatizados, análise estática (SAST), análise de dependências (SCA), secret scanning e atualização programada. Antes de escalar ou tratar dados mais sensíveis, contratar revisão de segurança/pentest.

### Privacidade, LGPD e confiança

- **Minimização:** coletar só o necessário — CNPJ público para diagnóstico; nome, e-mail e WhatsApp só na assinatura. Sem upload de certidão no MVP, menos dado sensível para proteger.
- **Nunca pedir senha** de gov.br, SICAF ou portal de compras. O cliente acessa esses sistemas por conta própria.
- **Consentimento WhatsApp:** opt-in claro na assinatura, opt-out fácil e registrado, templates aprovados pela Meta.
- **Retenção e exclusão:** política definida para cancelar e apagar dados pessoais, mantendo só o exigido fiscalmente.
- **Termos e privacidade** publicados antes de cobrar, em linguagem simples.
- **Disclaimer em toda oportunidade:** resumo é ajuda de leitura; o edital oficial prevalece e deve ser conferido antes de propor.

> **Não prometer resultado.** Nada de “garantimos contratos”. A promessa é organização, alerta e preparação — vitória depende de preço, documento e concorrência.

Este documento não é parecer jurídico. Antes de cobrar, vale uma revisão curta de termos, privacidade e da comunicação comercial por profissional da área.

## 11. Custos por fase: fixo baixo, variável sob controle

Premissas: 1 resumo de WhatsApp por dia útil (~22/mês), e-mail transacional, IA só sob demanda, domínio próprio. Valores em dólar sujeitos a câmbio e impostos; faixas em reais são estimativa, não cotação.

| Fase | Fixo mensal estimado | Variável por cliente/mês |
| --- | --- | --- |
| **Validação / protótipo** | R$ 0–80 (domínio, Neon Free, planos gratuitos não comerciais) | ~R$ 0 (amostra manual, sem envio em massa) |
| **Primeiros pagantes** | Vercel Pro US$ 20 + Neon Launch pelo uso (sem mínimo; exemplo leve de ~10–140 CU-hours + 1 GB ≈ US$ 1–15) + domínio/e-mail; faixa aprox. R$ 150–350 | R$ 1,60–9,50 conforme meio de pagamento e classificação do WhatsApp (ver abaixo) |
| **100 assinantes** | Mesma base; Neon tende a ficar na faixa de US$ 5–25/mês conforme horas ativas e armazenamento | Pix: taxas AbacatePay R$ 80/mês no total; cartão D+30: ~R$ 235–340. WhatsApp: ~R$ 77 (utilidade) a ~R$ 708 (marketing). Receita bruta R$ 4.990–7.990 |
| **1.000 assinantes** | Base + compute do Neon, filas e e-mail maiores; planejar US$ 50–200 conforme uso | Pix: taxas AbacatePay R$ 800/mês no total; cartão D+30: ~R$ 2.350–3.400. WhatsApp: ~R$ 770 (utilidade) a ~R$ 7.080 (marketing). Receita bruta R$ 49.900–79.900 |

### Variável por cliente, item a item

- **WhatsApp (Meta, tabela dez/2026):** utilidade R$ 0,035 e marketing R$ 0,3217 por mensagem entregue no Brasil, sem mensalidade da Meta; provedor/BSP pode cobrar à parte e a classificação final é da Meta. Com 22 mensagens: ~R$ 0,77/mês como utilidade ou ~R$ 7,08 como marketing. Escrever como aviso do serviço contratado, sem linguagem promocional.
- **Pagamento (AbacatePay, consulta dez/2026 nas páginas oficiais):** sem mensalidade nem adesão; Pix e Pix Automático a **R$ 0,80 fixo por cobrança**; boleto a R$ 2,50 quando pago (cobrança avulsa, fora da assinatura); cartão de crédito à vista de **3,5% + R$ 0,60 recebendo em D+30** até **5,42% + R$ 0,60 em D+1**, conforme prazo de recebimento e condições da conta. Emissão de NFS-e não está incluída nessa conta: é processo separado, a validar com contador/provedor.
- **Exemplos por assinante/mês (cenário principal: Pix Automático):** plano de R$ 49,90 ou R$ 79,90 custa R$ 0,80 de taxa no Pix — o valor do plano não muda a taxa. No cartão D+30, seriam ~R$ 2,35 (plano de R$ 49,90) ou ~R$ 3,40 (R$ 79,90); em D+1, ~R$ 3,30 ou ~R$ 4,93. Por isso o Pix Automático é o meio a empurrar no checkout, com cartão como alternativa para quem prefere.
- **E-mail e IA:** centavos por cliente no volume inicial, se a IA resumir só oportunidade com interesse.

> Leitura de margem: no cenário principal (Pix Automático + WhatsApp como utilidade), o variável fica perto de R$ 1,60–2,50 por cliente/mês. Mesmo no cenário ruim (cartão + WhatsApp como marketing), fica em torno de R$ 9,50, contra R$ 49,90–79,90 de receita. O risco do negócio é aquisição e churn, não infraestrutura — desde que Pix Automático e cartão recorrente estejam liberados na conta antes do lançamento.

## 12. Roadmap de construção para desenvolvedor solo

**Validação:** 3–7 dias. **Beta vendável:** 3–5 semanas em tempo integral, ou 6–10 semanas dedicando 2–3 horas por dia.

| Semana | Entrega | Marco |
| --- | --- | --- |
| 0 | Landing + CNPJ + amostra real/manual + pré-venda | Sinal de demanda medido |
| 1 | Projeto Next.js + Neon (branches dev/prod) + Drizzle, consulta CNPJ com cache, diagnóstico; solicitar liberação de assinaturas/Pix Automático/cartão na AbacatePay | Fluxo público funcionando; pedido de liberação em andamento |
| 2 | Ingestão PNCP MG via Vercel Cron + jobs/outbox, deduplicação, tabela CNAE→termos, matching | Matches reais revisáveis no admin |
| 3 | Lista/detalhe, semáforo, documentos/vencimentos, Better Auth com magic link | Área do cliente utilizável |
| 4 | AbacatePay (checkout, portal do cliente, webhooks idempotentes), e-mail, WhatsApp oficial, feedback, kit/calculadora | Primeiro cliente pagante de ponta a ponta |
| 5 | Testes críticos, termos/privacidade, métricas, ajustes de precisão | Beta aberto para o recorte MG |

### Ordem importa

Dados e matching vêm antes de pagamento e WhatsApp: sem oportunidade certa, não há o que vender nem o que enviar. O kit de proposta pode nascer simples (checklist + calculadora) e ganhar o rascunho depois.

### Se atrasar, corte nesta ordem

1. Resumo de edital com IA (mostrar dados estruturados + link oficial).
2. Exportação do kit (manter cálculo na tela).
3. Segundo segmento (lançar com um só, bem mapeado).
4. Admin sofisticado (manter revisão de matches e funil básico).

**Nunca cortar:** precisão do matching, opt-in/opt-out, autenticação e autorização por empresa, testes de isolamento entre clientes, rate limiting, validação de webhooks, backups testados e aviso de que o edital oficial prevalece.

## 13. Validar antes de construir tudo

### Teste de 3–7 dias

1. Landing com a promessa de prontidão e campo de CNPJ.
2. Consulta real de CNPJ + contagem/amostra de oportunidades reais de MG, montada com coleta simples ou manual.
3. Chamada para pré-venda ou lista qualificada com preço visível (R$ 49,90 / 79,90) — interesse sem preço não valida.
4. 5–10 conversas curtas com donos de empresa do segmento: já tentou vender ao governo? Onde travou? Pagaria quanto?

### Canais sem venda consultiva

- **SEO local:** páginas cidade + segmento (“vender para a prefeitura de [cidade]”, “licitações de pintura em MG”).
- **Contadores e associações comerciais:** parceiros que já falam com MEI/ME toda semana; comissão ou benefício para o cliente deles.
- **Conteúdo prático:** documento que falta, erro de preço, prazo que ninguém viu — sempre terminando na consulta de CNPJ.
- **Indicação:** mês grátis para quem indica e para quem entra, após o produto provar valor.

### Critérios para continuar, pivotar ou parar

| Sinal | Continuar | Pivotar / parar |
| --- | --- | --- |
| Conversão visita → CNPJ | Consistente com tráfego qualificado | Quase ninguém digita o CNPJ: promessa ou canal errados |
| Diagnóstico → pré-venda/lista | Pessoas deixam contato e aceitam o preço | Só elogio, nenhum compromisso: valor percebido baixo |
| Precisão dos matches | Maioria marcada como útil | Ruído alto mesmo após ajuste de termos: recorte errado |

Defina os números mínimos antes do teste, com base no tráfego que você consegue gerar. O importante é decidir pelo critério escrito, não pelo ânimo do dia.

## 14. Métricas e 15. Riscos

### Métricas que importam

| Tipo | Métrica | Para que serve |
| --- | --- | --- |
| Norte | Propostas enviadas relatadas por assinante/mês | Prova de valor real, não só abertura de mensagem |
| Funil | Visita → CNPJ → diagnóstico → assinatura | Achar onde a venda self-service vaza |
| Qualidade | Precisão dos matches; “tenho interesse” por oportunidade | Controlar ruído, principal causa de cancelamento |
| Engajamento | Abertura/clique no WhatsApp e e-mail | Ajustar horário, texto e frequência |
| Negócio | Churn, CAC (custo de aquisição), custo por cliente | Saber se low ticket fecha a conta |

### Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| Concorrência e governo gratuito | Diferencial de prontidão; recorte MG/segmento; não competir só em alerta |
| Falsos positivos no matching | Termos negativos, revisão manual, feedback, precisão medida |
| Mudança na API do PNCP ou da fonte de CNPJ | Interface própria por provedor, cache, fallback, log de falhas |
| Classificação/custo do WhatsApp | Template de utilidade, 1 resumo/dia útil, margem calculada no pior caso |
| Liberação da AbacatePay (assinaturas, Pix Automático conta a conta, cartão sob consulta) | Solicitar na semana 1, antes de precisar cobrar; plano B de cobrança avulsa só como contingência temporária, sem virar o modelo |
| Cold start / custo do Neon | Pooling, teto de compute e alertas de gasto; se latência incomodar, compute mínimo ou desligar scale-to-zero avaliando o custo contínuo |
| Autorização sem RLS como premissa | Acesso ao banco só pelo servidor, filtro por empresa/usuário em toda consulta e testes de isolamento entre empresas |
| Baixa disposição a pagar | Pré-venda com preço antes de construir tudo |
| Churn por não ganhar contrato | Mostrar progresso (prontidão, propostas enviadas), não só vitória |
| Responsabilidade pelo resumo do edital | Link oficial sempre visível, aviso de conferência, sem promessa de resultado |

## 16. Decisão final e próximos 7 dias

> **Stack em uma frase:** TypeScript com Next.js e Tailwind na Vercel, Neon Postgres com Drizzle e Better Auth (magic link/sessões no próprio banco), Vercel Cron + jobs/outbox para as rotinas, PNCP e BrasilAPI/Minha Receita como fontes, AbacatePay para cobrar a assinatura (Pix Automático e cartão recorrente), Meta WhatsApp oficial e Resend/SES para avisar, e Cloudflare R2 apenas se um dia houver upload — um monólito modular, barato de operar e possível de construir sozinho.

**Primeiro recorte:** Minas Gerais, um ou dois segmentos (manutenção/reparos/pintura e fornecedores recorrentes), planos de teste de R$ 49,90 e R$ 79,90/mês.

### Próximos 7 dias

1. Escolher o segmento inicial e listar 30 CNAEs/termos dele.
2. Coletar uma amostra real de oportunidades de MG no PNCP e conferir manualmente o que combina.
3. Publicar a landing com CNPJ + diagnóstico simples + preço.
4. Levar tráfego qualificado: contadores, associação, conteúdo local.
5. Conversar com 5–10 donos de empresa e registrar objeções.
6. Medir o funil e aplicar o critério de continuar/pivotar/parar.
7. Se houver sinal: abrir contas de produção e começar a semana 1 do roadmap.

### Checklist de lançamento do beta

- [ ] Fluxo CNPJ → diagnóstico → assinatura testado de ponta a ponta
- [ ] Matches revisados manualmente nos primeiros clientes
- [ ] WhatsApp oficial com template aprovado, opt-in e opt-out
- [ ] Assinaturas, Pix Automático e cartão recorrente liberados na conta AbacatePay (solicitar com antecedência; liberação não é automática)
- [ ] Webhooks da AbacatePay testados e idempotentes: assinatura criada, trial, renovação, falha de pagamento, troca de plano e cancelamento; portal do cliente funcionando
- [ ] Termos, privacidade e disclaimers publicados; processo de NFS-e validado com contador/provedor
- [ ] Neon com pooling, teto de compute e alertas de gasto; restauração testada; Sentry e uptime ativos
- [ ] Segurança revisada: CSP e cabeçalhos, cookies seguros, CSRF, CORS restritivo, rate limiting, validação no servidor e nenhum segredo exposto no front-end
- [ ] Testes de autorização e isolamento entre empresas aprovados; usuário A não acessa dados da empresa B por URL, API ou troca de IDs
- [ ] MFA/passkeys ativos nas contas administrativas e de infraestrutura; segredos separados por ambiente e secret scanning ligado
- [ ] Webhooks da AbacatePay e da Meta com validação de autenticidade, proteção contra repetição e processamento idempotente
- [ ] Dependências auditadas, análise estática no CI e plano de resposta a incidente definido
- [ ] Nome Mei Achou com busca completa de anterioridade no INPI, redes sociais e lojas de aplicativos antes de investir em marca; domínio registrado quando a decisão for confirmada
- [ ] Funil medido: visita, CNPJ, diagnóstico, assinatura, interesse

### Fontes consultadas (nov/dez de 2026; preços mudam)

PNCP — manual e API de consultas: [https://pncp.gov.br/manual/pt-br/latest/singlehtml](https://pncp.gov.br/manual/pt-br/latest/singlehtml)

Neon — planos e preços (Free 100 CU-hours/projeto e 1 GB/projeto; Launch sem mínimo, US$ 0,106/CU-hour e US$ 0,35/GB-mês; scale-to-zero após 5 min): [https://neon.com/pricing](https://neon.com/pricing) e [https://neon.com/docs/introduction/plans](https://neon.com/docs/introduction/plans) (páginas oficiais do fornecedor, consulta dez/2026)

Vercel — Pro US$ 20/mês com US$ 20 de crédito; Hobby não comercial (consulta secundária de dez/2026): [https://startupcredits.fyi/blog/vercel-pricing/](https://startupcredits.fyi/blog/vercel-pricing/)

Meta WhatsApp — utilidade R$ 0,035 e marketing R$ 0,3217 no Brasil (tabela vigente desde out/2026, consulta dez/2026): [https://migracloud.com/en/blog/how-much-does-the-whatsapp-api-cost/](https://migracloud.com/en/blog/how-much-does-the-whatsapp-api-cost/)

AbacatePay — Assinaturas, Pix Automático e cartão recorrente (liberação na conta; cartão sob consulta; webhooks `subscription.*`): [https://www.abacatepay.com/assinaturas?utm_source=melhorlance.dev&utm_medium=referral&utm_campaign=ferramentas](https://www.abacatepay.com/assinaturas?utm_source=melhorlance.dev&utm_medium=referral&utm_campaign=ferramentas) (página oficial, consulta dez/2026)

AbacatePay — taxas (sem mensalidade; Pix/Pix Automático R$ 0,80 fixo; boleto R$ 2,50 quando pago; cartão à vista de 3,5% + R$ 0,60 em D+30 a 5,42% + R$ 0,60 em D+1): [https://www.abacatepay.com/checkout?utm_source=melhorlance.dev&utm_medium=referral&utm_campaign=ferramentas](https://www.abacatepay.com/checkout?utm_source=melhorlance.dev&utm_medium=referral&utm_campaign=ferramentas) e [https://www.abacatepay.com/saas?utm_source=melhorlance.dev&utm_medium=referral&utm_campaign=ferramentas](https://www.abacatepay.com/saas?utm_source=melhorlance.dev&utm_medium=referral&utm_campaign=ferramentas) (páginas oficiais, consulta dez/2026)

Onde a fonte primária não foi confirmada diretamente, o valor está rotulado como consulta secundária/estimativa. Confirme sempre a tabela e o contrato vigentes antes de contratar ou precificar.
