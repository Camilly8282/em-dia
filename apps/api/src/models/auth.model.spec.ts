import { describe, expect, it } from 'vitest';
import { AuthModel, passwordProblems } from './auth.model';

describe('passwordProblems', () => {
  it('aceita senha com letras e números e 8+ caracteres', () => {
    expect(passwordProblems('Planilha2026', 'ana@empresa.com')).toEqual([]);
  });
  it('recusa senha curta, sem número ou sem letra', () => {
    expect(passwordProblems('abc12')).toContain('Use pelo menos 8 caracteres');
    expect(passwordProblems('somenteletras')).toContain('Inclua ao menos um número');
    expect(passwordProblems('1234567890')).toContain('Inclua ao menos uma letra');
  });
  it('recusa senha que contém o login do e-mail', () => {
    expect(passwordProblems('fulano2026', 'fulano@empresa.com')).toContain('Não use o seu e-mail na senha');
  });
});

describe('AuthModel.temporaryPassword', () => {
  it('sempre atende à política de senha', () => {
    for (let i = 0; i < 200; i++) expect(passwordProblems(AuthModel.temporaryPassword())).toEqual([]);
  });
});
