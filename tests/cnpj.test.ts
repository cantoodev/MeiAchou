import { describe, expect, it } from "vitest";
import {
  formatCnpj,
  isValidCnpj,
  maskCnpjForLog,
  stripCnpj,
} from "@/lib/security/cnpj";

describe("Validação e formatação de CNPJ", () => {
  it("aceita CNPJ válido formatado e somente dígitos", () => {
    // 11.222.333/0001-81 é um CNPJ matematicamente válido para testes
    expect(isValidCnpj("11222333000181")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
  });

  it("rejeita dígitos repetidos, tamanho incorreto e dígito verificador inválido", () => {
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("11111111111111")).toBe(false);
    expect(isValidCnpj("11222333000180")).toBe(false);
    expect(isValidCnpj("123456")).toBe(false);
  });

  it("normaliza, formata e mascara para logs sem vazar a raiz", () => {
    expect(stripCnpj("11.222.333/0001-81")).toBe("11222333000181");
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(maskCnpjForLog("11222333000181")).toBe("**.***.***/0001-**");
  });
});
