import { theme as antdTheme, type ThemeConfig } from 'antd';
import type { CSSProperties } from 'react';

/**
 * Identidade visual de Denise Rocha, cliente do Em Dia.
 * Cores tiradas do logo oficial: preto com rosé gold.
 * Os arquivos do logo ficam em public/brand/ (PNG com fundo transparente, feitos para fundo escuro).
 *
 * Duas camadas de cor:
 * - HEX: valores fixos, para o tema do Ant Design e para o que é sempre escuro (cabeçalho, login, selo do logo);
 * - BRAND: variáveis CSS (--em-*), que mudam entre modo claro e escuro (definidas no index.html).
 *
 * Contraste (WCAG AA, texto normal ≥ 4,5:1):
 *  - accent #9c5a52 sobre branco: 5,25:1 · accentLight #d9a69c sobre #1a1517: 8,5:1
 */
export const HEX = {
  ink: '#141012',
  accent: '#9c5a52',
  accentLight: '#d9a69c',
  page: '#faf6f5',
  darkPage: '#0f0c0d',
  darkCard: '#1a1517',
  darkElevated: '#231c1e',
  darkBorder: '#352b2e',
} as const;

export const BRAND = {
  company: 'Denise Rocha',
  product: 'Em Dia',
  tagline: 'Controle de obrigações fiscais e contábeis',
  /** Texto forte / números (preto no claro, rosé claríssimo no escuro). */
  ink: 'var(--em-ink)',
  /** Texto sobre um fundo "ink" (branco no claro, preto no escuro). */
  onInk: 'var(--em-on-ink)',
  /** Destaque da marca (rosé escuro no claro, rosé claro no escuro). */
  accent: 'var(--em-accent)',
  accentLight: HEX.accentLight,
  page: 'var(--em-page)',
  logo: '/brand/logo-denise-rocha.png',
  mark: '/brand/dr-mark.png',
} as const;

export type ThemeMode = 'light' | 'dark';

const font = '"Segoe UI", Inter, system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';
const serif = '"Cormorant Garamond", "Cormorant", Garamond, Georgia, "Times New Roman", serif';

/** Tema do Ant Design para o modo escolhido. */
export function buildTheme(mode: ThemeMode): ThemeConfig {
  const dark = mode === 'dark';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: dark ? HEX.accentLight : HEX.accent,
      colorLink: dark ? HEX.accentLight : HEX.accent,
      colorInfo: dark ? HEX.accentLight : HEX.accent,
      // No escuro o botão principal é rosé claro: texto preto para manter o contraste (8,9:1).
      ...(dark ? { colorTextLightSolid: HEX.ink } : {}),
      borderRadius: 10,
      borderRadiusLG: 14,
      colorBgLayout: dark ? HEX.darkPage : HEX.page,
      ...(dark
        ? { colorBgContainer: HEX.darkCard, colorBgElevated: HEX.darkElevated, colorBorder: HEX.darkBorder, colorBorderSecondary: '#2a2225' }
        : { colorBorderSecondary: '#f0ebea' }),
      fontFamily: font,
      colorTextHeading: dark ? '#f3e6e2' : HEX.ink,
    },
    components: {
      Layout: { headerBg: HEX.ink, siderBg: dark ? HEX.darkCard : '#ffffff', bodyBg: dark ? HEX.darkPage : HEX.page },
      Menu: {
        darkItemBg: HEX.ink,
        darkPopupBg: HEX.ink,
        darkItemSelectedBg: HEX.accent,
        darkItemColor: 'rgba(255,255,255,0.78)',
        darkItemHoverColor: '#ffffff',
        ...(dark ? { itemBg: 'transparent', itemSelectedBg: 'rgba(217,166,156,0.14)', itemSelectedColor: HEX.accentLight } : {}),
      },
      Card: { headerFontSize: 15 },
      Table: dark ? { headerBg: HEX.darkElevated, rowHoverBg: '#241d1f' } : { headerBg: '#f8f3f2', rowHoverBg: '#fbf6f5' },
    },
  };
}

/** Compatibilidade: tema claro (o tema ativo vem de buildTheme no ThemeModeProvider). */
export const appTheme: ThemeConfig = buildTheme('light');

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
        background: HEX.ink,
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
            color: inverted ? HEX.accentLight : BRAND.ink,
          }}
        >
          {BRAND.company}
        </span>
        {subtitle && (
          <span style={{ display: 'block', fontSize: size * 0.33, color: inverted ? 'rgba(255,255,255,0.72)' : 'var(--em-text-3)' }}>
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
  background: `radial-gradient(ellipse 70% 55% at 50% 0%, rgba(183,110,121,0.22), transparent 70%), ${HEX.ink}`,
};
