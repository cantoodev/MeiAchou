const DEFAULT_SITE_URL = "https://meiachou.com.br";

/**
 * URL pública canônica da aplicação (usada em metadataBase, sitemap, robots e JSON-LD).
 */
export function getSiteUrl(): string {
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
    : "";
  const vercelUrl = process.env.VERCEL_URL?.trim()
    ? `https://${process.env.VERCEL_URL.trim()}`
    : "";

  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    vercelProdUrl ||
    vercelUrl ||
    DEFAULT_SITE_URL;

  try {
    const parsed = new URL(raw);
    return parsed.origin.replace(/\/$/, "");
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SEO_DEFAULTS = {
  siteName: "Mei Achou",
  titleDefault: "Mei Achou — Licitações certas para o seu CNPJ",
  titleTemplate: "%s | Mei Achou",
  description:
    "Radar de licitações do PNCP nos 27 estados para MEI, ME, EPP e Assessorias. Encontre editais compatíveis, calcule sua margem e acompanhe certidões sem senha do gov.br.",
  keywords: [
    "licitações para MEI",
    "como vender para o governo",
    "buscar licitações PNCP",
    "dispensa eletrônica MEI",
    "licitações ME e EPP",
    "radar de licitações por CNAE",
    "compras públicas Brasil",
    "calculadora de proposta licitação",
    "assessoria de licitações",
    "Mei Achou",
  ],
} as const;

export interface LandingFaqItem {
  question: string;
  answer: string;
}

export const LANDING_FAQ_ITEMS: readonly LandingFaqItem[] = [
  {
    question: "MEI pode participar de licitações e vender para o governo?",
    answer:
      "Sim. A Lei Complementar 123/2006 garante exclusividade para MEI, ME e EPP em compras públicas de até R$ 80 mil e preferência de empate. No Mei Achou, verificamos automaticamente se o seu CNPJ está ativo, compatível com o teto anual do MEI e quais certidões precisam estar em dia.",
  },
  {
    question: "Como o Mei Achou encontra editais do PNCP para o meu CNPJ?",
    answer:
      "Ao informar seu CNPJ, cruzamos os CNAEs oficiais da Receita Federal e suas palavras-chave com as compras públicas abertas no Portal Nacional de Contratações Públicas (PNCP) nos 27 estados. Cada oportunidade recebe semáforo explicado (Vale, Avalie ou Ignorar) e cálculo real de distância entre municípios.",
  },
  {
    question: "Preciso informar senha do gov.br, SICAF ou Compras.gov.br?",
    answer:
      "Não. O Mei Achou nunca pede senhas de portais governamentais nem faz upload obrigatório de PDFs de certidões. Usamos apenas dados públicos do CNPJ e do PNCP, e você sempre envia sua proposta diretamente no portal oficial indicado no edital.",
  },
  {
    question: "Funciona para empresas e assessorias fora de Minas Gerais?",
    answer:
      "Sim. O radar, a busca livre, o mapa de calor interativo e os links oficiais de certidões da SEFAZ cobrem os 5.570 municípios dos 27 estados brasileiros. Assessorias de licitação também podem gerenciar até 10 CNPJs de estados diferentes em uma única conta.",
  },
  {
    question: "Posso testar o Mei Achou grátis antes de assinar?",
    answer:
      "Sim. Você pode rodar o diagnóstico instantâneo do seu CNPJ na página inicial sem cadastro e criar uma conta gratuita sem cartão para testar o painel. Para assessorias multi-empresa, há 7 dias grátis no plano Assessoria.",
  },
];

export function buildHomeStructuredData(siteUrl: string) {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SEO_DEFAULTS.siteName,
      url: siteUrl,
      description: SEO_DEFAULTS.description,
      areaServed: {
        "@type": "Country",
        name: "Brasil",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SEO_DEFAULTS.siteName,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "pt-BR",
      url: siteUrl,
      description: SEO_DEFAULTS.description,
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "BRL",
        lowPrice: "0",
        highPrice: "149.90",
        offerCount: "4",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: LANDING_FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];
}
