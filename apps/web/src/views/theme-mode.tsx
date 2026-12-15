import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { Button, ConfigProvider, Tooltip } from 'antd';
import type { Locale } from 'antd/es/locale';
import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { buildTheme, type ThemeMode } from './brand';

// Chave nova: a antiga ('emdia.tema') guardava o modo do Windows sem a pessoa ter escolhido.
const STORAGE_KEY = 'emdia.modo';

function initialMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    /* armazenamento indisponível */
  }
  // Padrão: escuro (preto + rosé gold, a marca da Denise). O claro só quando a pessoa escolhe no sol.
  return 'dark';
}

const Ctx = createContext<{ mode: ThemeMode; toggle: () => void }>({ mode: 'light', toggle: () => undefined });

/** Modo claro/escuro: guarda a escolha da pessoa e aplica no Ant Design e nas variáveis CSS (--em-*). */
export function ThemeModeProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(initialMode);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  const value = useMemo(
    () => ({
      mode,
      toggle: () =>
        setMode((m) => {
          const next = m === 'dark' ? 'light' : 'dark';
          try {
            localStorage.setItem(STORAGE_KEY, next); // guarda só a escolha feita pela pessoa
          } catch {
            /* ignora */
          }
          return next;
        }),
    }),
    [mode],
  );
  const theme = useMemo(() => buildTheme(mode), [mode]);

  return (
    <Ctx.Provider value={value}>
      <ConfigProvider locale={locale} theme={theme}>
        {children}
      </ConfigProvider>
    </Ctx.Provider>
  );
}

export const useThemeMode = () => useContext(Ctx);

/** Botão sol/lua do cabeçalho (o cabeçalho é sempre escuro). */
export function ThemeToggle({ style }: { style?: CSSProperties }) {
  const { mode, toggle } = useThemeMode();
  const dark = mode === 'dark';
  return (
    <Tooltip title={dark ? 'Modo claro' : 'Modo escuro'}>
      <Button
        type="text"
        shape="circle"
        aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'}
        aria-pressed={dark}
        onClick={toggle}
        icon={dark ? <SunOutlined /> : <MoonOutlined />}
        style={{ color: 'var(--em-header-text)', ...style }}
      />
    </Tooltip>
  );
}

/**
 * Cores dos gráficos por modo. Status (sempre com legenda e rótulo, nunca só a cor):
 * concluída / em andamento / pendente / atrasada. Validadas (separação para daltonismo e
 * visão normal) contra o fundo de cada modo; o escuro tem tons próprios, não é uma inversão.
 */
export function useChartColors() {
  const { mode } = useThemeMode();
  return mode === 'dark'
    ? {
        completed: '#15a147',
        inProgress: '#f2c230',
        pending: '#f4a3a3',
        overdue: '#e5484d',
        accent: '#d9a69c',
        accentSoft: '#7a4a43',
        grid: '#2e2629',
        axis: '#4a3f42',
        text: 'rgba(255,255,255,0.65)',
        strong: '#f3e6e2',
        surface: '#1a1517',
        tooltipBg: '#231c1e',
      }
    : {
        completed: '#16a34a',
        inProgress: '#eab308',
        pending: '#fca5a5',
        overdue: '#b91c1c',
        accent: '#9c5a52',
        accentSoft: '#e8cfca',
        grid: '#efe9e8',
        axis: '#d8cfcd',
        text: 'rgba(0,0,0,0.6)',
        strong: '#141012',
        surface: '#ffffff',
        tooltipBg: '#ffffff',
      };
}
