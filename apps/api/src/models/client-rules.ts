import { cnpjRoot, isValidCnpj, isValidCnpjRoot, normalizeCnpj } from './cnpj';

/** Regras puras do cadastro cliente → empresa → estabelecimento (sem banco). */

export type UnitKind = 'HEADQUARTERS' | 'BRANCH' | 'DISTRIBUTION_CENTER';

/** Valida a raiz informada na empresa. Devolve a raiz normalizada ou null ("CNPJ a cadastrar"). */
export function parseCompanyRoot(value: string | null | undefined): { ok: true; root: string | null } | { ok: false; error: string } {
  if (!value || !normalizeCnpj(value)) return { ok: true, root: null };
  const v = normalizeCnpj(value);
  // Aceita a raiz (8) ou um CNPJ completo (14), de onde extrai a raiz.
  if (v.length === 14) {
    if (!isValidCnpj(v)) return { ok: false, error: 'CNPJ inválido (confira os dígitos verificadores)' };
    return { ok: true, root: cnpjRoot(v) };
  }
  if (!isValidCnpjRoot(v)) return { ok: false, error: 'Informe a raiz do CNPJ (8 primeiros caracteres) ou o CNPJ completo' };
  return { ok: true, root: v };
}

/**
 * Valida o CNPJ do estabelecimento contra a empresa.
 * - CNPJ precisa ser válido (numérico ou alfanumérico).
 * - Se a empresa já tem raiz, o estabelecimento precisa ter a mesma raiz.
 * - Se a empresa ainda não tem raiz, ela passa a usar a raiz deste CNPJ (adoptRoot).
 */
export function checkUnitCnpj(
  value: string | null | undefined,
  companyRoot: string | null,
): { ok: true; cnpj: string | null; adoptRoot: string | null } | { ok: false; error: string } {
  if (!value || !normalizeCnpj(value)) return { ok: true, cnpj: null, adoptRoot: null };
  const cnpj = normalizeCnpj(value);
  if (!isValidCnpj(cnpj)) return { ok: false, error: 'CNPJ inválido (confira os dígitos verificadores)' };
  const root = cnpjRoot(cnpj);
  if (companyRoot && root !== companyRoot) {
    return { ok: false, error: 'O CNPJ não pertence a esta empresa (a raiz é diferente)' };
  }
  return { ok: true, cnpj, adoptRoot: companyRoot ? null : root };
}

/** Termo de busca que também casa com CNPJ digitado com ou sem máscara. */
function matches(term: string, ...values: (string | null | undefined)[]) {
  const t = term.toLowerCase();
  const digits = normalizeCnpj(term);
  return values.some(
    (v) => !!v && (v.toLowerCase().includes(t) || (digits.length >= 3 && normalizeCnpj(v).includes(digits))),
  );
}

interface TreeUnit {
  code: string;
  name: string;
  cnpj: string | null;
  active: boolean;
  kind: UnitKind;
}
interface TreeCompany<U extends TreeUnit> {
  legalName: string;
  tradeName: string | null;
  cnpjRoot: string | null;
  taxRegime: string;
  active: boolean;
  units: U[];
}
interface TreeClient<U extends TreeUnit, C extends TreeCompany<U>> {
  name: string;
  active: boolean;
  companies: C[];
}

export interface TreeFilters {
  search?: string;
  active?: boolean;
  taxRegime?: string;
}

/**
 * Filtra a árvore mantendo o contexto: se o termo casa com o cliente, mostra tudo dele;
 * se casa com a empresa, mostra a empresa inteira; se casa só com um CNPJ, mostra só esse estabelecimento.
 * Situação: "ativos" esconde qualquer item inativo; "inativos" mostra o que estiver inativo
 * (ou dentro de um cliente/empresa inativo). Clientes sem nada correspondente somem.
 */
export function filterTree<U extends TreeUnit, C extends TreeCompany<U>, K extends TreeClient<U, C>>(
  clients: K[],
  f: TreeFilters,
): K[] {
  const term = f.search?.trim();
  const out: K[] = [];
  for (const client of clients) {
    if (f.active === true && !client.active) continue;
    const clientInactive = !client.active;
    const clientHit = !term || matches(term, client.name);
    const companies: C[] = [];
    for (const company of client.companies) {
      if (f.taxRegime && company.taxRegime !== f.taxRegime) continue;
      if (f.active === true && !company.active) continue;
      const companyInactive = clientInactive || !company.active;
      const companyHit = clientHit || matches(term!, company.legalName, company.tradeName, company.cnpjRoot);
      let units = company.units;
      if (f.active === true) units = units.filter((u) => u.active);
      if (f.active === false && !companyInactive) units = units.filter((u) => !u.active);
      if (!companyHit) units = units.filter((u) => matches(term!, u.name, u.code, u.cnpj));
      const keep = f.active === false ? companyInactive || units.length > 0 : companyHit || units.length > 0;
      if (keep) companies.push({ ...company, units });
    }
    const keepEmptyClient = clientHit && !f.taxRegime && (f.active === undefined || f.active === client.active);
    if (companies.length || keepEmptyClient) out.push({ ...client, companies });
  }
  return out;
}
