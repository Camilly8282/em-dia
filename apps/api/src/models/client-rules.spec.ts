import { describe, expect, it } from 'vitest';
import { checkUnitCnpj, filterTree, parseCompanyRoot } from './client-rules';

describe('parseCompanyRoot', () => {
  it('aceita vazio como "CNPJ a cadastrar"', () => {
    expect(parseCompanyRoot('')).toEqual({ ok: true, root: null });
    expect(parseCompanyRoot(null)).toEqual({ ok: true, root: null });
  });
  it('aceita raiz ou CNPJ completo e devolve a raiz', () => {
    expect(parseCompanyRoot('11.222.333')).toEqual({ ok: true, root: '11222333' });
    expect(parseCompanyRoot('11.222.333/0001-81')).toEqual({ ok: true, root: '11222333' });
  });
  it('recusa CNPJ completo inválido e raiz com tamanho errado', () => {
    expect(parseCompanyRoot('11.222.333/0001-82').ok).toBe(false);
    expect(parseCompanyRoot('1122').ok).toBe(false);
  });
});

describe('checkUnitCnpj', () => {
  it('sem CNPJ é permitido', () => {
    expect(checkUnitCnpj(null, '11222333')).toEqual({ ok: true, cnpj: null, adoptRoot: null });
  });
  it('exige raiz igual à da empresa', () => {
    expect(checkUnitCnpj('11.222.333/0001-81', '11222333')).toEqual({ ok: true, cnpj: '11222333000181', adoptRoot: null });
    expect(checkUnitCnpj('11.222.333/0001-81', '99888777')).toMatchObject({ ok: false });
  });
  it('empresa sem raiz adota a raiz do primeiro CNPJ', () => {
    expect(checkUnitCnpj('11222333000181', null)).toEqual({ ok: true, cnpj: '11222333000181', adoptRoot: '11222333' });
  });
  it('recusa CNPJ inválido', () => {
    expect(checkUnitCnpj('11222333000182', null)).toMatchObject({ ok: false });
  });
});

describe('filterTree', () => {
  const unit = (code: string, cnpj: string | null, active = true) => ({ code, name: `Loja ${code}`, cnpj, active, kind: 'BRANCH' as const });
  const tree = [
    {
      name: 'Grupo Exemplo',
      active: true,
      companies: [
        { legalName: 'Empresa Exemplo Ltda', tradeName: 'Exemplo', cnpjRoot: '11222333', taxRegime: 'LUCRO_REAL', active: true, units: [unit('F001', '11222333000181'), unit('F002', null, false)] },
        { legalName: 'Padaria Modelo ME', tradeName: null, cnpjRoot: null, taxRegime: 'SIMPLES_NACIONAL', active: true, units: [unit('S001', null)] },
      ],
    },
    { name: 'Cliente Inativo', active: false, companies: [] },
  ];

  it('sem filtros devolve tudo', () => {
    expect(filterTree(tree, {})).toHaveLength(2);
  });
  it('busca por CNPJ com máscara mostra só o estabelecimento', () => {
    const r = filterTree(tree, { search: '11.222.333/0001' });
    expect(r).toHaveLength(1);
    expect(r[0].companies).toHaveLength(1);
    expect(r[0].companies[0].units.map((u) => u.code)).toEqual(['F001']);
  });
  it('busca pela raiz mostra a empresa inteira', () => {
    const r = filterTree(tree, { search: '11.222.333' });
    expect(r[0].companies[0].units.map((u) => u.code)).toEqual(['F001', 'F002']);
  });
  it('busca pelo nome do estabelecimento', () => {
    const r = filterTree(tree, { search: 'Loja S001' });
    expect(r[0].companies.map((c) => c.legalName)).toEqual(['Padaria Modelo ME']);
  });
  it('filtra por regime', () => {
    const r = filterTree(tree, { taxRegime: 'SIMPLES_NACIONAL' });
    expect(r).toHaveLength(1);
    expect(r[0].companies.map((c) => c.legalName)).toEqual(['Padaria Modelo ME']);
  });
  it('ativos esconde inativos; inativos mostra só o que está inativo', () => {
    const ativos = filterTree(tree, { active: true });
    expect(ativos.map((c) => c.name)).toEqual(['Grupo Exemplo']);
    expect(ativos[0].companies[0].units.map((u) => u.code)).toEqual(['F001']);
    const inativos = filterTree(tree, { active: false });
    expect(inativos.map((c) => c.name)).toEqual(['Grupo Exemplo', 'Cliente Inativo']);
    expect(inativos[0].companies[0].units.map((u) => u.code)).toEqual(['F002']);
  });
});
