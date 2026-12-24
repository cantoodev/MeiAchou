export type BrazilRegion = "Norte" | "Nordeste" | "Centro-Oeste" | "Sudeste" | "Sul";

export interface BrazilUfInfo {
  code: string;
  name: string;
  region: BrazilRegion;
  capital: string;
  lat: number;
  lng: number;
  sefazName: string;
  sefazCndUrl: string;
}

export const BRAZIL_UFS: readonly BrazilUfInfo[] = [
  {
    code: "AC",
    name: "Acre",
    region: "Norte",
    capital: "Rio Branco",
    lat: -9.9754,
    lng: -67.8249,
    sefazName: "SEFAZ/AC",
    sefazCndUrl: "https://sefazonline.ac.gov.br/",
  },
  {
    code: "AL",
    name: "Alagoas",
    region: "Nordeste",
    capital: "Maceió",
    lat: -9.6658,
    lng: -35.7353,
    sefazName: "SEFAZ/AL",
    sefazCndUrl: "https://contribuinte.sefaz.al.gov.br/",
  },
  {
    code: "AM",
    name: "Amazonas",
    region: "Norte",
    capital: "Manaus",
    lat: -3.119,
    lng: -60.0217,
    sefazName: "SEFAZ/AM",
    sefazCndUrl: "https://sistemas.sefaz.am.gov.br/GAE/mnt/dividaAtiva/certidaoNegativa/emitirCertidaoNegativaContribuinte.do",
  },
  {
    code: "AP",
    name: "Amapá",
    region: "Norte",
    capital: "Macapá",
    lat: 0.0349,
    lng: -51.0694,
    sefazName: "SEFAZ/AP",
    sefazCndUrl: "https://www.sefaz.ap.gov.br/",
  },
  {
    code: "BA",
    name: "Bahia",
    region: "Nordeste",
    capital: "Salvador",
    lat: -12.9714,
    lng: -38.5014,
    sefazName: "SEFAZ/BA",
    sefazCndUrl: "https://servicos.sefaz.ba.gov.br/sistemas/DSCRE/Modulos/Publico/EmissaoCertidao.aspx",
  },
  {
    code: "CE",
    name: "Ceará",
    region: "Nordeste",
    capital: "Fortaleza",
    lat: -3.7319,
    lng: -38.5267,
    sefazName: "SEFAZ/CE",
    sefazCndUrl: "https://consultapublica.sefaz.ce.gov.br/certidaonegativa/preparar-consultar",
  },
  {
    code: "DF",
    name: "Distrito Federal",
    region: "Centro-Oeste",
    capital: "Brasília",
    lat: -15.7939,
    lng: -47.8828,
    sefazName: "SEEC/DF",
    sefazCndUrl: "https://ww1.receita.fazenda.df.gov.br/cidadao/certidoes/Certidao",
  },
  {
    code: "ES",
    name: "Espírito Santo",
    region: "Sudeste",
    capital: "Vitória",
    lat: -20.3155,
    lng: -40.3128,
    sefazName: "SEFAZ/ES",
    sefazCndUrl: "https://sefaz.es.gov.br/emissao-de-certidoes",
  },
  {
    code: "GO",
    name: "Goiás",
    region: "Centro-Oeste",
    capital: "Goiânia",
    lat: -16.6869,
    lng: -49.2648,
    sefazName: "ECONOMIA/GO",
    sefazCndUrl: "https://www.sefaz.go.gov.br/Certidao/Emissao/default.asp",
  },
  {
    code: "MA",
    name: "Maranhão",
    region: "Nordeste",
    capital: "São Luís",
    lat: -2.5307,
    lng: -44.3068,
    sefazName: "SEFAZ/MA",
    sefazCndUrl: "https://sistemas1.sefaz.ma.gov.br/portalsefaz/jsp/pagina/pagina.jsf?codigo=1693",
  },
  {
    code: "MG",
    name: "Minas Gerais",
    region: "Sudeste",
    capital: "Belo Horizonte",
    lat: -19.9102,
    lng: -43.9266,
    sefazName: "SEF/MG",
    sefazCndUrl: "https://www2.fazenda.mg.gov.br/sol/",
  },
  {
    code: "MS",
    name: "Mato Grosso do Sul",
    region: "Centro-Oeste",
    capital: "Campo Grande",
    lat: -20.4697,
    lng: -54.6201,
    sefazName: "SEFAZ/MS",
    sefazCndUrl: "https://servicos.efazenda.ms.gov.br/pndfis/Home/Emissao",
  },
  {
    code: "MT",
    name: "Mato Grosso",
    region: "Centro-Oeste",
    capital: "Cuiabá",
    lat: -15.6014,
    lng: -56.0979,
    sefazName: "SEFAZ/MT",
    sefazCndUrl: "https://www.sefaz.mt.gov.br/cnd/certidao/servlet/ServletRotd?origem=60",
  },
  {
    code: "PA",
    name: "Pará",
    region: "Norte",
    capital: "Belém",
    lat: -1.4558,
    lng: -48.5044,
    sefazName: "SEFA/PA",
    sefazCndUrl: "https://app.sefa.pa.gov.br/emissao-certidao/template.action",
  },
  {
    code: "PB",
    name: "Paraíba",
    region: "Nordeste",
    capital: "João Pessoa",
    lat: -7.1195,
    lng: -34.845,
    sefazName: "SEFAZ/PB",
    sefazCndUrl: "https://www.sefaz.pb.gov.br/servirtual/certidoes/emissao-de-certidao-de-debitos-cidadao",
  },
  {
    code: "PE",
    name: "Pernambuco",
    region: "Nordeste",
    capital: "Recife",
    lat: -8.0476,
    lng: -34.877,
    sefazName: "SEFAZ/PE",
    sefazCndUrl: "https://efisco.sefaz.pe.gov.br/sfi_trb_gcc/PRGerarCertidaoRegularidadeFiscal",
  },
  {
    code: "PI",
    name: "Piauí",
    region: "Nordeste",
    capital: "Teresina",
    lat: -5.0919,
    lng: -42.8034,
    sefazName: "SEFAZ/PI",
    sefazCndUrl: "https://webas.sefaz.pi.gov.br/certidaonft-web/",
  },
  {
    code: "PR",
    name: "Paraná",
    region: "Sul",
    capital: "Curitiba",
    lat: -25.4284,
    lng: -49.2733,
    sefazName: "SEFA/PR",
    sefazCndUrl: "https://www.cdw.fazenda.pr.gov.br/cdw/emissao/certidaoAutomatica",
  },
  {
    code: "RJ",
    name: "Rio de Janeiro",
    region: "Sudeste",
    capital: "Rio de Janeiro",
    lat: -22.9068,
    lng: -43.1729,
    sefazName: "SEFAZ/RJ",
    sefazCndUrl: "https://www4.fazenda.rj.gov.br/certidao-fiscal-web/emitirCertidao.jsf",
  },
  {
    code: "RN",
    name: "Rio Grande do Norte",
    region: "Nordeste",
    capital: "Natal",
    lat: -5.7945,
    lng: -35.211,
    sefazName: "SET/RN",
    sefazCndUrl: "https://uvt2.set.rn.gov.br/#/services/certidao-negativa/emitir",
  },
  {
    code: "RO",
    name: "Rondônia",
    region: "Norte",
    capital: "Porto Velho",
    lat: -8.7612,
    lng: -63.9004,
    sefazName: "SEFIN/RO",
    sefazCndUrl: "https://portalcontribuinte.sefin.ro.gov.br/Publico/certidaonegativa.jsp",
  },
  {
    code: "RR",
    name: "Roraima",
    region: "Norte",
    capital: "Boa Vista",
    lat: 2.8235,
    lng: -60.6758,
    sefazName: "SEFAZ/RR",
    sefazCndUrl: "https://portalweb.sefaz.rr.gov.br/cnd/servlet/wp_siate_emitircndcentralservicopublica",
  },
  {
    code: "RS",
    name: "Rio Grande do Sul",
    region: "Sul",
    capital: "Porto Alegre",
    lat: -30.0346,
    lng: -51.2177,
    sefazName: "SEFAZ/RS",
    sefazCndUrl: "https://www.sefaz.rs.gov.br/sat/CertidaoSitFiscalSolic.aspx",
  },
  {
    code: "SC",
    name: "Santa Catarina",
    region: "Sul",
    capital: "Florianópolis",
    lat: -27.5954,
    lng: -48.548,
    sefazName: "SEF/SC",
    sefazCndUrl: "https://sat.sef.sc.gov.br/tax.NET/Sat.CtaCte.Web/SolicitacaoCnd.aspx",
  },
  {
    code: "SE",
    name: "Sergipe",
    region: "Nordeste",
    capital: "Aracaju",
    lat: -10.9472,
    lng: -37.0731,
    sefazName: "SEFAZ/SE",
    sefazCndUrl: "https://security.sefaz.se.gov.br/SIC/snetpublico/index.jsp",
  },
  {
    code: "SP",
    name: "São Paulo",
    region: "Sudeste",
    capital: "São Paulo",
    lat: -23.5505,
    lng: -46.6333,
    sefazName: "SEFAZ/SP",
    sefazCndUrl: "https://www10.fazenda.sp.gov.br/CertidaoNegativaDeb/Pages/EmissaoCertidaoNegativa.aspx",
  },
  {
    code: "TO",
    name: "Tocantins",
    region: "Norte",
    capital: "Palmas",
    lat: -10.2491,
    lng: -48.3243,
    sefazName: "SEFAZ/TO",
    sefazCndUrl: "https://www.sefaz.to.gov.br/cnd/emitir-certidao/",
  },
] as const;

const UF_MAP = new Map<string, BrazilUfInfo>(BRAZIL_UFS.map((u) => [u.code, u]));

export const BRAZIL_UF_CODES = BRAZIL_UFS.map((u) => u.code);

export function normalizeUf(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  return UF_MAP.has(code) ? code : null;
}

export function isValidUf(raw: string | null | undefined): boolean {
  return normalizeUf(raw) !== null;
}

export function getUfInfo(raw: string | null | undefined): BrazilUfInfo | null {
  const code = normalizeUf(raw);
  return code ? (UF_MAP.get(code) ?? null) : null;
}

export const BRAZIL_GEO_BOUNDS = {
  minLat: -34.2,
  maxLat: 5.8,
  minLng: -74.5,
  maxLng: -33.5,
} as const;

export function projectBrazilCoord(
  lat: number,
  lng: number,
  width: number,
  height: number,
  padding = 34,
): { x: number; y: number } {
  const usableW = Math.max(1, width - padding * 2);
  const usableH = Math.max(1, height - padding * 2);
  const lngRatio =
    (lng - BRAZIL_GEO_BOUNDS.minLng) /
    (BRAZIL_GEO_BOUNDS.maxLng - BRAZIL_GEO_BOUNDS.minLng);
  const latRatio =
    (BRAZIL_GEO_BOUNDS.maxLat - lat) /
    (BRAZIL_GEO_BOUNDS.maxLat - BRAZIL_GEO_BOUNDS.minLat);

  const clampedX = Math.min(1, Math.max(0, lngRatio));
  const clampedY = Math.min(1, Math.max(0, latRatio));

  return {
    x: Number((padding + clampedX * usableW).toFixed(2)),
    y: Number((padding + clampedY * usableH).toFixed(2)),
  };
}

/**
 * Silhueta cartográfica suavizada do Brasil projetada em viewBox 640x500 (padding 34).
 */
export const BRAZIL_SILHOUETTE_PATH =
  "M 218 46 Q 260 32 308 58 Q 350 76 380 96 Q 422 108 468 124 Q 518 134 556 154 Q 586 170 590 198 Q 584 226 558 250 Q 534 276 520 310 Q 502 346 462 368 Q 428 386 410 412 Q 392 442 362 468 Q 332 480 310 456 Q 294 428 296 396 Q 282 364 252 338 Q 226 308 212 272 Q 186 248 148 232 Q 108 222 72 206 Q 48 188 64 160 Q 86 126 124 98 Q 162 66 218 46 Z";
