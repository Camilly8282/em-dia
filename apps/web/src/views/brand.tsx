import type { ThemeConfig } from 'antd';
import type { CSSProperties } from 'react';

/**
 * Identidade visual de Denise Rocha, cliente do Em Dia.
 * Cores tiradas do logo oficial: preto com rosé gold.
 * Os arquivos do logo ficam em public/brand/ (PNG com fundo transparente, feitos para fundo escuro).
 *
 * Contraste (WCAG AA, texto normal ≥ 4,5:1):
 *  - accent  #9c5a52 sobre branco: 5,25:1 (botões, links, destaques em fundo claro)
 *  - accentLight #d9a69c sobre o preto ink: 8,9:1 (textos em fundo escuro)
 */
export const BRAND = {
  company: 'Denise Rocha',
  product: 'Em Dia',
  tagline: 'Controle de obrigações fiscais e contábeis',
  /** Preto levemente quente do fundo do logo. Cabeçalho, títulos e números. */
  ink: '#141012',
  /** Rosé gold escuro: cor principal em fundo claro (texto branco por cima passa no contraste). */
  accent: '#9c5a52',
  /** Rosé gold claro: texto e detalhes sobre o preto. */
  accentLight: '#d9a69c',
  /** Fundo das páginas: branco levemente rosado. */
  page: '#faf6f5',
  logo: '/brand/logo-denise-rocha.png',
  mark: '/brand/dr-mark.png',
} as const;

const serif = '"Cormorant Garamond", "Cormorant", Garamond, Georgia, "Times New Roman", serif';

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND.accent,
    colorLink: BRAND.accent,
    colorInfo: BRAND.accent,
    borderRadius: 8,
    borderRadiusLG: 12,
    colorBgLayout: BRAND.page,
    fontFamily: '"Segoe UI", Inter, system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    colorTextHeading: BRAND.ink,
  },
  components: {
    Layout: { headerBg: BRAND.ink, siderBg: '#ffffff' },
    Menu: {
      darkItemBg: BRAND.ink,
      darkPopupBg: BRAND.ink,
      darkItemSelectedBg: BRAND.accent,
      darkItemColor: 'rgba(255,255,255,0.78)',
      darkItemHoverColor: '#ffffff',
    },
  },
};

/** Monograma "DR" do logo, num selo preto (funciona em fundo claro e escuro). */
export function BrandMark({ size = 36 }: { size?: number; inverted?: boolean }) {
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.22,
        display: 'inline-grid',
        placeItems: 'center',
        flex: 'none',
        background: BRAND.ink,
        boxShadow: `inset 0 0 0 1px rgba(217,166,156,0.28)`,
        overflow: 'hidden',
      }}
    >
      <img src={BRAND.mark} alt="" style={{ width: '94%', height: 'auto', display: 'block' }} />
    </span>
  );
}

/** Logo compacto: monograma + "Denise Rocha" + nome do sistema. */
export function BrandLogo({
  inverted = false,
  size = 36,
  subtitle = BRAND.product,
  style,
}: {
  inverted?: boolean;
  size?: number;
  subtitle?: string;
  style?: CSSProperties;
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, lineHeight: 1.15, ...style }}>
      <BrandMark size={size} />
      <span>
        <span
          style={{
            display: 'block',
            fontFamily: serif,
            fontWeight: 600,
            fontSize: size * 0.5,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            color: inverted ? BRAND.accentLight : BRAND.ink,
          }}
        >
          {BRAND.company}
        </span>
        {subtitle && (
          <span style={{ display: 'block', fontSize: size * 0.33, color: inverted ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.55)' }}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

/** Logo completo (DR + "Denise Rocha"), para as telas de acesso sobre o fundo preto. */
export function BrandHero({ width = 260, style }: { width?: number; style?: CSSProperties }) {
  return (
    <img
      src={BRAND.logo}
      alt={`${BRAND.company} · ${BRAND.product}`}
      width={width}
      style={{ display: 'block', maxWidth: '80vw', height: 'auto', margin: '0 auto 24px', ...style }}
    />
  );
}

/** Fundo das telas de acesso (login e troca de senha): preto com um brilho rosé suave. */
export const authBackground: CSSProperties = {
  minHeight: '100vh',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
  background: `radial-gradient(ellipse 70% 55% at 50% 0%, rgba(183,110,121,0.22), transparent 70%), ${BRAND.ink}`,
};
