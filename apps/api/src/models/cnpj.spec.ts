import { describe, expect, it } from 'vitest';
import { buildCnpj, cnpjOrder, cnpjRoot, formatCnpj, isValidCnpj, isValidCnpjRoot, normalizeCnpj } from './cnpj';

describe('CNPJ', () => {
  it('valida CNPJ numérico com e sem máscara', () => {
    // Exemplo clássico de documentação (fictício).
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCnpj('11222333000181')).toBe(true);
  });

  it('recusa dígito verificador errado, tamanho errado e sequências repetidas', () => {
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false);
    expect(isValidCnpj('1122233300018')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
    expect(isValidCnpj('11111111111111')).toBe(false);
  });

  it('valida CNPJ alfanumérico (exemplo publicado pela Receita)', () => {
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(isValidCnpj('12abc34501de35')).toBe(true);
    expect(isValidCnpj('12.ABC.345/01DE-36')).toBe(false);
  });

  it('dígitos verificadores precisam ser numéricos', () => {
    expect(isValidCnpj('12ABC34501DEAB')).toBe(false);
  });

  it('extrai raiz e número do estabelecimento', () => {
    expect(cnpjRoot('11.222.333/0001-81')).toBe('11222333');
    expect(cnpjOrder('11.222.333/0001-81')).toBe('0001');
    expect(isValidCnpjRoot('11.222.333')).toBe(true);
    expect(isValidCnpjRoot('1122233')).toBe(false);
  });

  it('formata com máscara', () => {
    expect(formatCnpj('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatCnpj('11222333')).toBe('11.222.333');
    expect(normalizeCnpj(' 12.abc.345/01de-35 ')).toBe('12ABC34501DE35');
  });

  it('monta CNPJ válido a partir da raiz e do número', () => {
    const c = buildCnpj('11222333', '2');
    expect(c).toHaveLength(14);
    expect(cnpjOrder(c)).toBe('0002');
    expect(isValidCnpj(c)).toBe(true);
    expect(buildCnpj('11222333', '1')).toBe('11222333000181');
  });
});
