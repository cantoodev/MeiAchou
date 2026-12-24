import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  jsonb,
  uniqueIndex,
  index,
  uuid,
} from "drizzle-orm/pg-core";

// =============================================================================
// 1. Better Auth (tabelas padrão de autenticação sem senha / magic link)
// =============================================================================
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// =============================================================================
// 2. Perfil de Produto & Isolamento Multi-Tenant (Empresas)
// =============================================================================
export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("customer"), // 'customer' | 'admin'
  whatsapp: text("whatsapp"),
  preferences: jsonb("preferences").$type<{
    radiusKm?: number;
    minValue?: number;
    maxValue?: number;
    includedTerms?: string[];
    excludedTerms?: string[];
    notificationScope?: "vale_only" | "vale_and_avalie";
    accountType?: "empresa" | "assessoria";
    assessoriaName?: string;
    assessoriaTrialStartedAt?: string;
    assessoriaTrialEndsAt?: string;
  }>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cnpj: text("cnpj").notNull(),
    razaoSocial: text("razao_social").notNull(),
    nomeFantasia: text("nome_fantasia"),
    municipio: text("municipio").notNull(),
    uf: text("uf").notNull(),
    porte: text("porte").notNull(), // 'MEI' | 'ME' | 'EPP' | 'OUTRO'
    situacaoCadastral: text("situacao_cadastral").notNull(),
    source: text("source").notNull(), // 'brasilapi' | 'minhareceita'
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("companies_cnpj_uidx").on(table.cnpj),
    index("companies_uf_municipio_idx").on(table.uf, table.municipio),
  ],
);

export const companyMemberships = pgTable(
  "company_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("owner"), // 'owner' | 'member'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("company_memberships_user_company_uidx").on(table.userId, table.companyId),
    index("company_memberships_user_idx").on(table.userId),
  ],
);

export const companyCnaes = pgTable(
  "company_cnaes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    description: text("description").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
  },
  (table) => [
    uniqueIndex("company_cnaes_company_code_uidx").on(table.companyId, table.code),
  ],
);

// =============================================================================
// 3. Assinaturas & Eventos de Cobrança (preparado para AbacatePay no final)
// =============================================================================
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("manual_dev"), // 'manual_dev' | 'abacatepay'
    plan: text("plan").notNull().default("free"), // 'free' | 'essencial' | 'pronto_para_disputar'
    status: text("status").notNull().default("inactive"), // 'inactive' | 'trialing' | 'active' | 'past_due' | 'cancelled'
    paymentMethod: text("payment_method"), // 'pix_automatico' | 'card' | null
    externalCustomerId: text("external_customer_id"),
    externalSubscriptionId: text("external_subscription_id"),
    externalProductId: text("external_product_id"),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscriptions_company_idx").on(table.companyId),
    index("subscriptions_user_idx").on(table.userId),
  ],
);

export const billingEvents = pgTable(
  "billing_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    externalEventId: text("external_event_id").notNull(),
    eventType: text("event_type").notNull(),
    payloadEssential: jsonb("payload_essential").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("billing_events_provider_ext_uidx").on(
      table.provider,
      table.externalEventId,
    ),
  ],
);

// =============================================================================
// 4. PNCP, Matching, Feedback, Documentos & Kit de Proposta
// =============================================================================
export const opportunities = pgTable(
  "opportunities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    numeroControlePncp: text("numero_controle_pncp").notNull(),
    orgaoNome: text("orgao_nome").notNull(),
    orgaoCnpj: text("orgao_cnpj"),
    municipio: text("municipio").notNull(),
    uf: text("uf").notNull(),
    objeto: text("objeto").notNull(),
    valorEstimado: numeric("valor_estimado", { precision: 14, scale: 2 }),
    dataPublicacao: timestamp("data_publicacao", { withTimezone: true }),
    dataEncerramento: timestamp("data_encerramento", { withTimezone: true }),
    modalidade: text("modalidade"),
    exclusivoMeEpp: boolean("exclusivo_me_epp").notNull().default(false),
    linkSistemaOrigem: text("link_sistema_origem"),
    contentHash: text("content_hash").notNull(),
    rawEssential: jsonb("raw_essential"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("opportunities_pncp_uidx").on(table.numeroControlePncp),
    index("opportunities_uf_prazo_idx").on(table.uf, table.dataEncerramento),
    index("opportunities_municipio_idx").on(table.municipio),
  ],
);

export const opportunityItems = pgTable(
  "opportunity_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    opportunityId: uuid("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    itemNumber: integer("item_number").notNull(),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 14, scale: 3 }),
    unit: text("unit"),
    unitValue: numeric("unit_value", { precision: 14, scale: 2 }),
    totalValue: numeric("total_value", { precision: 14, scale: 2 }),
  },
  (table) => [index("opportunity_items_opp_idx").on(table.opportunityId)],
);

export const opportunityFiles = pgTable(
  "opportunity_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    opportunityId: uuid("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileType: text("file_type"),
    officialUrl: text("official_url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("opportunity_files_opp_idx").on(table.opportunityId)],
);

export const cnaeTermRules = pgTable(
  "cnae_term_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cnaeCode: text("cnae_code").notNull(),
    segment: text("segment").notNull(),
    nature: text("nature").notNull().default("servico"), // 'material' | 'servico' | 'misto'
    positiveTerms: jsonb("positive_terms").$type<string[]>().notNull(),
    negativeTerms: jsonb("negative_terms").$type<string[]>().notNull(),
    active: boolean("active").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("cnae_term_rules_code_uidx").on(table.cnaeCode)],
);

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    opportunityId: uuid("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    semaforo: text("semaforo").notNull(), // 'vale' | 'avalie' | 'ignore'
    reasons: jsonb("reasons").$type<string[]>().notNull(),
    status: text("status").notNull().default("new"), // 'new' | 'interested' | 'ignored' | 'submitted' | 'won' | 'lost'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("matches_company_opp_uidx").on(table.companyId, table.opportunityId),
    index("matches_company_status_idx").on(table.companyId, table.status),
  ],
);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    response: text("response").notNull(), // 'interested' | 'wrong_city' | 'low_value' | 'wrong_service'
    channel: text("channel").notNull(), // 'web' | 'whatsapp' | 'email'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("feedback_match_idx").on(table.matchId)],
);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    docType: text("doc_type").notNull(), // 'sicaf' | 'cnd_federal' | 'cnd_estadual' | 'cnd_municipal' | 'fgts' | 'cndt'
    status: text("status").notNull().default("pending"), // 'valid' | 'expiring' | 'expired' | 'pending'
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    officialIssueUrl: text("official_issue_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("documents_company_type_uidx").on(table.companyId, table.docType),
  ],
);

export const proposalKits = pgTable(
  "proposal_kits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    checklist: jsonb("checklist").notNull(),
    pricingInputs: jsonb("pricing_inputs").notNull(),
    pricingResult: jsonb("pricing_result").notNull(),
    draftText: text("draft_text"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("proposal_kits_match_uidx").on(table.matchId)],
);

// =============================================================================
// 5. Notificações, LGPD (Consentimentos), Jobs, Rate Limit & Auditoria
// =============================================================================
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(), // 'whatsapp' | 'email'
    template: text("template").notNull(),
    deliveryStatus: text("delivery_status").notNull().default("queued"),
    externalMessageId: text("external_message_id"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notifications_company_idx").on(table.companyId)],
);

export const consents = pgTable(
  "consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(), // 'whatsapp' | 'email' | 'terms'
    granted: boolean("granted").notNull(),
    origin: text("origin").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("consents_user_channel_idx").on(table.userId, table.channel)],
);

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: text("type").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payload: jsonb("payload").notNull(),
    status: text("status").notNull().default("pending"), // 'pending' | 'running' | 'completed' | 'failed'
    attempts: integer("attempts").notNull().default(0),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("jobs_idempotency_uidx").on(table.idempotencyKey),
    index("jobs_status_next_run_idx").on(table.status, table.nextRunAt),
  ],
);

export const ingestionRuns = pgTable("ingestion_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  source: text("source").notNull().default("pncp_mg"),
  status: text("status").notNull().default("running"),
  fetchedCount: integer("fetched_count").notNull().default(0),
  insertedCount: integer("inserted_count").notNull().default(0),
  updatedCount: integer("updated_count").notNull().default(0),
  errorSummary: text("error_summary"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: text("actor_id"),
    companyId: uuid("company_id"),
    action: text("action").notNull(),
    outcome: text("outcome").notNull(),
    ipHash: text("ip_hash"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)],
);

export const rateLimits = pgTable("rate_limits", {
  keyHash: text("key_hash").primaryKey(),
  count: integer("count").notNull().default(1),
  windowResetAt: timestamp("window_reset_at", { withTimezone: true }).notNull(),
});

// =============================================================================
// 11. Tracker de Contratos (Onda 2A — gestão pós-vitória e vigências)
// =============================================================================
export const contracts = pgTable(
  "contracts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
    numeroContrato: text("numero_contrato").notNull(),
    orgaoNome: text("orgao_nome").notNull(),
    objeto: text("objeto").notNull(),
    valorTotal: numeric("valor_total", { precision: 14, scale: 2 }).notNull(),
    valorExecutado: numeric("valor_executado", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    aditivosCount: integer("aditivos_count").notNull().default(0),
    dataInicio: timestamp("data_inicio", { withTimezone: true }).notNull(),
    dataFim: timestamp("data_fim", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("ativo"), // 'ativo' | 'encerrado' | 'suspenso' | 'renovado'
    observacoes: text("observacoes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("contracts_company_status_idx").on(table.companyId, table.status),
    index("contracts_company_end_idx").on(table.companyId, table.dataFim),
  ],
);
