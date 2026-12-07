import type { ThemeConfig } from 'antd';
import type { CSSProperties } from 'react';

/**
 * Identidade visual da CF Contabilidade (Manaus), cliente do Em Dia.
 * Cores tiradas do material de divulgação: azul-marinho + azul royal sobre branco.
 * Troque o monograma por <img src="/logo-cf.svg"> quando o arquivo oficial do logo chegar.
 */
export const BRAND = {
  company: 'CF Contabilidade',
  product: 'Em Dia',
  tagline: 'Controle de obrigações fiscais e contábeis',
  navy: '#1b2a4e',
  royal: '#2e46b8',
  page: '#f4f6fb',
} as const;

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND.royal,
    colorLink: BRAND.royal,
    colorInfo: BRAND.royal,
    borderRadius: 8,
    borderRadiusLG: 12,
    colorBgLayout: BRAND.page,
    fontFamily: '"Segoe UI", Inter, system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    colorTextHeading: BRAND.navy,
  },
  components: {
    Layout: { headerBg: BRAND.navy, siderBg: '#ffffff' },
    Menu: {
      darkItemBg: BRAND.navy,
      darkPopupBg: BRAND.navy,
      darkItemSelectedBg: BRAND.royal,
      darkItemColor: 'rgba(255,255,255,0.78)',
      darkItemHoverColor: '#ffffff',
    },
  },
};

/** Monograma "CF" (provisório até receber o logo oficial). */
export function BrandMark({ size = 36, inverted = false }: { size?: number; inverted?: boolean }) {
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
        lineHeight: 1,
        background: inverted ? '#ffffff' : BRAND.navy,
        color: inverted ? BRAND.navy : '#ffffff',
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontStyle: 'italic',
        fontWeight: 700,
        fontSize: size * 0.5,
        letterSpacing: -1,
        boxShadow: inverted ? undefined : `inset 0 -${Math.round(size * 0.12)}px 0 ${BRAND.royal}`,
      }}
    >
      CF
    </span>
  );
}

/** Logo completo: monograma + "CF Contabilidade" + nome do sistema. */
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
  const text = inverted ? '#ffffff' : BRAND.navy;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, lineHeight: 1.15, ...style }}>
      <BrandMark size={size} inverted={inverted} />
      <span>
        <span style={{ display: 'block', fontWeight: 700, fontSize: size * 0.42, color: text, letterSpacing: 0.2 }}>
          {BRAND.company}
        </span>
        {subtitle && (
          <span style={{ display: 'block', fontSize: size * 0.33, color: inverted ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.5)' }}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

/** Fundo das telas de acesso (login e troca de senha), inspirado nas ondas do material da CF. */
export const authBackground: CSSProperties = {
  minHeight: '100vh',
  display: 'grid',
  placeItems: 'center',
  padding: 16,
  background: `radial-gradient(ellipse 60% 90% at 100% 50%, ${BRAND.royal} 0 55%, transparent 55.3%), ${BRAND.navy}`,
};
