/**
 * Regras de senha exibidas na tela. Espelham `passwordProblems` da API,
 * que continua sendo quem decide de verdade.
 */
export function passwordRules(password: string, email?: string) {
  const login = email?.split('@')[0]?.toLowerCase();
  return [
    { label: 'Pelo menos 8 caracteres', ok: password.length >= 8 && password.length <= 128 },
    { label: 'Ao menos uma letra', ok: /[A-Za-zÀ-ÿ]/.test(password) },
    { label: 'Ao menos um número', ok: /\d/.test(password) },
    {
      label: 'Não contém o seu e-mail',
      ok: !(login && login.length >= 3 && password.toLowerCase().includes(login)),
    },
  ];
}
