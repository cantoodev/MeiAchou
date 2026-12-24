const CNPJ_LENGTH = 14;
const REPEATED_DIGITS_REGEX = /^(\d)\1{13}$/;

export function stripCnpj(value: string): string {
  return value.replace(/\D/g, "").slice(0, CNPJ_LENGTH);
}

function calcCheckDigit(base: string, weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i += 1) {
    const digit = Number(base[i]);
    const weight = weights[i] ?? 0;
    sum += digit * weight;
  }
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

/**
 * Valida CNPJ (14 dígitos + dígitos verificadores módulo 11).
 * Rejeita entradas inválidas antes de qualquer chamada externa ou consulta ao banco.
 */
export function isValidCnpj(input: string): boolean {
  const digits = stripCnpj(input);
  if (digits.length !== CNPJ_LENGTH) return false;
  if (REPEATED_DIGITS_REGEX.test(digits)) return false;

  const firstWeights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
  const secondWeights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

  const firstDigit = calcCheckDigit(digits.slice(0, 12), firstWeights);
  if (firstDigit !== Number(digits[12])) return false;

  const secondDigit = calcCheckDigit(digits.slice(0, 13), secondWeights);
  if (secondDigit !== Number(digits[13])) return false;

  return true;
}

export function formatCnpj(input: string): string {
  const digits = stripCnpj(input);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function maskCnpjForLog(input: string): string {
  const digits = stripCnpj(input);
  if (digits.length !== CNPJ_LENGTH) return "[cnpj-invalido]";
  return `**.***.***/${digits.slice(8, 12)}-**`;
}
