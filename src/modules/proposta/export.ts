import type {
  PricedLineItem,
  ProposalPricingInput,
  ProposalPricingResult,
} from "./calculator";

export interface ExportKitChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ExportableKitParams {
  companyName: string;
  companyCnpjFormatted: string;
  companyLocation: string;
  opportunityControl: string;
  orgaoNome: string;
  objeto: string;
  officialPortalUrl?: string | null;
  pricingInputs: ProposalPricingInput;
  pricingResult: ProposalPricingResult;
  pricedItems?: readonly PricedLineItem[];
  checklist: ExportKitChecklistItem[];
  draftText: string;
  validityDays?: number;
  generatedAt?: Date;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Gera um documento de texto completo, reproduzível e pronto para arquivamento
 * ou revisão antes de lançar a proposta no portal oficial.
 */
export function buildExportableKitDocument(params: ExportableKitParams): string {
  const timestamp = (params.generatedAt ?? new Date()).toLocaleString("pt-BR");
  const { pricingInputs: inp, pricingResult: res } = params;

  const lines: string[] = [
    "================================================================",
    "MEI ACHOU — KIT DE PROPOSTA E MEMÓRIA DE CÁLCULO",
    `Gerado em: ${timestamp}`,
    "================================================================",
    "",
    "1. DADOS DA EMPRESA",
    `Razão Social: ${params.companyName}`,
    `CNPJ: ${params.companyCnpjFormatted}`,
    `Sede: ${params.companyLocation}`,
    "",
    "2. OPORTUNIDADE / EDITAL",
    `Referência / PNCP: ${params.opportunityControl || "Simulação avulsa"}`,
    `Órgão: ${params.orgaoNome || "Não informado"}`,
    `Objeto: ${params.objeto || "Não informado"}`,
    ...(params.officialPortalUrl ? [`Portal oficial: ${params.officialPortalUrl}`] : []),
    "",
    "3. MEMÓRIA DE CÁLCULO DE PREÇO",
    `- Custo direto: ${formatBrl(inp.directCost)}`,
    `- Frete / deslocamento: ${formatBrl(inp.freightCost)}`,
    `- Embalagem / insumos: ${formatBrl(inp.packagingCost)}`,
    `- Subtotal custos diretos: ${formatBrl(res.subtotalDirectCosts)}`,
    `- Custo financeiro (${inp.paymentTermDays} dias a ${inp.monthlyCapitalCostPercent}% a.m.): ${formatBrl(res.workingCapitalCost)}`,
    `- Base com custo financeiro: ${formatBrl(res.baseCostWithFinance)}`,
    `- Imposto / DAS (${inp.taxRatePercent}%): ${formatBrl(res.taxAmount)}`,
    `- Preço mínimo (empate): ${formatBrl(res.minimumBreakEvenPrice)}`,
    `- PREÇO SUGERIDO FINAL: ${formatBrl(res.suggestedPrice)}`,
    `- Lucro líquido estimado: ${formatBrl(res.netProfit)} (${res.effectiveMarginPercent}% efetivo)`,
  ];

  if (params.pricedItems && params.pricedItems.length > 0) {
    lines.push("", "3.1 PLANILHA DE ITENS");
    for (const [idx, item] of params.pricedItems.entries()) {
      lines.push(
        `Item ${item.itemNumber ?? idx + 1}: ${item.description} | ${item.quantity} ${item.unit} x ${formatBrl(item.suggestedUnitPrice)} = ${formatBrl(item.suggestedTotalPrice)}`,
      );
    }
  }

  if (res.warnings.length > 0) {
    lines.push("", "Alertas da calculadora:");
    for (const warn of res.warnings) {
      lines.push(`! ${warn}`);
    }
  }

  lines.push("", "4. CHECKLIST ANTES DO ENVIO");
  for (const item of params.checklist) {
    lines.push(`${item.done ? "[x]" : "[ ]"} ${item.label}`);
  }

  lines.push(
    "",
    "5. RASCUNHO DA PROPOSTA COMERCIAL",
    "----------------------------------------------------------------",
    params.draftText.trim(),
    "----------------------------------------------------------------",
    "",
    "AVISO IMPORTANTE:",
    "Este documento é um apoio de organização e precificação. O edital oficial",
    "sempre prevalece e o envio da proposta deve ser feito diretamente pelo",
    "proponente no portal oficial da contratação.",
  );

  return lines.join("\n");
}

/**
 * Gera um documento HTML A4 timbrado pronto para impressão / Salvar como PDF
 * diretamente no navegador (sem dependências externas e compatível com CSP).
 */
export function buildPrintableProposalHtml(params: ExportableKitParams): string {
  const dateStr = (params.generatedAt ?? new Date()).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const validity = params.validityDays ?? 60;
  const items = params.pricedItems ?? [];

  const itemsTableHtml =
    items.length > 0
      ? `
      <section class="block">
        <h2>Planilha de Preços por Item</h2>
        <table>
          <thead>
            <tr>
              <th style="width:52px">Item</th>
              <th>Descrição</th>
              <th class="num" style="width:76px">Qtd</th>
              <th style="width:62px">Unid.</th>
              <th class="num" style="width:118px">Valor Unit.</th>
              <th class="num" style="width:124px">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (it, idx) => `
              <tr>
                <td>${it.itemNumber ?? idx + 1}</td>
                <td>${escapeHtml(it.description)}</td>
                <td class="num">${it.quantity.toLocaleString("pt-BR")}</td>
                <td>${escapeHtml(it.unit)}</td>
                <td class="num">${escapeHtml(formatBrl(it.suggestedUnitPrice))}</td>
                <td class="num"><strong>${escapeHtml(formatBrl(it.suggestedTotalPrice))}</strong></td>
              </tr>`,
              )
              .join("")}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="5" class="num"><strong>VALOR TOTAL DA PROPOSTA</strong></td>
              <td class="num total-cell"><strong>${escapeHtml(formatBrl(params.pricingResult.suggestedPrice))}</strong></td>
            </tr>
          </tfoot>
        </table>
      </section>`
      : `
      <section class="block total-box">
        <div>
          <span class="label">Valor Global Proposto</span>
          <p class="total-value">${escapeHtml(formatBrl(params.pricingResult.suggestedPrice))}</p>
        </div>
        <div class="right">
          <span class="label">Validade da Proposta</span>
          <p class="meta-strong">${validity} dias corridos</p>
        </div>
      </section>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Proposta Comercial — ${escapeHtml(params.companyName)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #111827;
      margin: 0;
      padding: 0;
      font-size: 12.5px;
      line-height: 1.55;
      background: #ffffff;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 20px;
      background: #141618;
      color: #ffffff;
      font-size: 13px;
    }
    .toolbar button {
      background: #0000EE;
      color: #ffffff;
      border: 0;
      border-radius: 999px;
      padding: 8px 18px;
      font-weight: 600;
      cursor: pointer;
      font-size: 13px;
    }
    .page {
      max-width: 794px;
      margin: 24px auto;
      padding: 28px 34px;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
    }
    header.letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0000EE;
      padding-bottom: 14px;
      margin-bottom: 20px;
      gap: 16px;
    }
    .company-name { font-size: 18px; font-weight: 700; margin: 0; color: #000000; }
    .company-meta { font-size: 11.5px; color: #4b5563; margin-top: 4px; }
    .doc-badge {
      text-align: right;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #0000EE;
      font-weight: 700;
    }
    .doc-ref { font-size: 11.5px; color: #374151; margin-top: 4px; font-family: monospace; }
    h2 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #0000EE;
      margin: 0 0 8px 0;
    }
    .block { margin-bottom: 18px; }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px 18px;
      background: #f9fafb;
      padding: 12px 14px;
      border-radius: 6px;
      border: 1px solid #e5e7eb;
    }
    .label { display: block; font-size: 10.5px; text-transform: uppercase; color: #6b7280; font-weight: 600; }
    .value { font-size: 12.5px; color: #111827; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11.8px; }
    th, td { border: 1px solid #d1d5db; padding: 7px 8px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; font-weight: 600; color: #111827; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .total-cell { background: #eef2ff; color: #0000EE; font-size: 13px; }
    .total-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      border-radius: 6px;
      padding: 14px 18px;
    }
    .total-value { font-size: 20px; font-weight: 700; color: #0000EE; margin: 2px 0 0 0; }
    .meta-strong { font-size: 14px; font-weight: 600; margin: 2px 0 0 0; }
    .right { text-align: right; }
    .draft-body {
      white-space: pre-wrap;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 14px;
      font-size: 12px;
      color: #1f2937;
    }
    .declarations { font-size: 11.5px; color: #374151; padding-left: 18px; margin: 6px 0 0 0; }
    .declarations li { margin-bottom: 4px; }
    .signature {
      margin-top: 34px;
      text-align: center;
    }
    .sig-line {
      width: 280px;
      border-top: 1px solid #374151;
      margin: 36px auto 6px auto;
    }
    .footer-note {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #e5e7eb;
      font-size: 10.5px;
      color: #6b7280;
      text-align: center;
    }
    @media print {
      .toolbar { display: none !important; }
      .page { border: 0; margin: 0; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>Pré-visualização A4 — clique em <strong>Salvar como PDF</strong> na janela de impressão.</span>
    <button type="button" onclick="window.print()">Imprimir / Salvar PDF</button>
  </div>
  <div class="page">
    <header class="letterhead">
      <div>
        <h1 class="company-name">${escapeHtml(params.companyName)}</h1>
        <div class="company-meta">
          CNPJ: ${escapeHtml(params.companyCnpjFormatted)} · ${escapeHtml(params.companyLocation)}
        </div>
      </div>
      <div>
        <div class="doc-badge">Proposta Comercial</div>
        ${params.opportunityControl ? `<div class="doc-ref">${escapeHtml(params.opportunityControl)}</div>` : ""}
      </div>
    </header>

    <section class="block">
      <h2>Identificação da Contratação</h2>
      <div class="info-grid">
        <div>
          <span class="label">Órgão / Entidade</span>
          <div class="value">${escapeHtml(params.orgaoNome || "A preencher conforme edital")}</div>
        </div>
        <div>
          <span class="label">Validade da Proposta</span>
          <div class="value">${validity} dias corridos (a partir de ${escapeHtml(dateStr)})</div>
        </div>
        <div style="grid-column: 1 / -1">
          <span class="label">Objeto</span>
          <div class="value">${escapeHtml(params.objeto || "Conforme termo de referência / edital oficial")}</div>
        </div>
      </div>
    </section>

    ${itemsTableHtml}

    <section class="block">
      <h2>Texto da Proposta</h2>
      <div class="draft-body">${escapeHtml(params.draftText.trim())}</div>
    </section>

    <section class="block">
      <h2>Declarações Obrigatórias (Lei 14.133/2021)</h2>
      <ul class="declarations">
        <li>Declaramos que nos preços propostos estão inclusos todos os custos diretos e indiretos, tributos, frete, seguros e encargos trabalhistas necessários à execução integral do objeto.</li>
        <li>Declaramos pleno conhecimento e concordância com todas as condições estabelecidas no edital e seus anexos.</li>
        <li>Declaramos inexistência de fatos impeditivos à habilitação e cumprimento das exigências de regularidade fiscal e trabalhista.</li>
      </ul>
    </section>

    <div class="signature">
      <p>${escapeHtml(params.companyLocation)}, ${escapeHtml(dateStr)}.</p>
      <div class="sig-line"></div>
      <strong>${escapeHtml(params.companyName)}</strong><br />
      <span>CNPJ ${escapeHtml(params.companyCnpjFormatted)}</span>
    </div>

    <p class="footer-note">
      Documento de apoio gerado para revisão do proponente. Confira todas as cláusulas do edital oficial antes de protocolar no portal da compra.
    </p>
  </div>
</body>
</html>`;
}
