import { useMemo, useState, type ReactNode } from 'react';
import { alpha, createTheme, ThemeProvider } from '@mui/material/styles';
import useEventListener from './useEventListener';

type Mode = 'light' | 'dark';

/** AppConfig.defaultCSSRadius of the main app (desktop) */
const BORDER_RADIUS = 10;

function currentMode(): Mode {
  const theme = (window as any).theme;
  if (theme === 'dark' || theme === 'light') return theme;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

/**
 * MUI theme from the host's colors. Follows the host's theme: on the
 * 'themeChanged' window event it re-reads window.theme.
 */
export default function MUIThemeProvider({
  children,
  primaryColor,
  primaryTextColor,
}: {
  children: ReactNode;
  primaryColor?: string;
  primaryTextColor?: string;
}) {
  const [mode, setMode] = useState<Mode>(currentMode);

  useEventListener('themeChanged', () => setMode(currentMode()));

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: primaryColor || cssVar('--primary-color') || '#FFFFFF',
            contrastText:
              primaryTextColor || cssVar('--primary-text-color') || '#000000',
          },
          secondary: { main: '#11cb5f', contrastText: '#ffffff' },
        },
        components: {
          // Same look as the main app (Themes.ts, TsButton, TsIconButton, TsDialogActions)
          MuiDialog: {
            styleOverrides: {
              paper: {
                borderRadius: BORDER_RADIUS,
                '&.MuiDialog-paperFullScreen': { borderRadius: 0 },
              },
            },
          },
          // Rounded, frosted-glass menus: translucent paper with a backdrop blur
          MuiMenu: {
            styleOverrides: {
              paper: ({ theme }) => ({
                borderRadius: BORDER_RADIUS,
                backgroundColor: alpha(theme.palette.background.paper, 0.7),
                // no elevation overlay on dark paper, it would dull the translucency
                backgroundImage: 'none',
                backdropFilter: 'blur(18px) saturate(180%)',
                WebkitBackdropFilter: 'blur(18px) saturate(180%)',
                border: `1px solid ${alpha(theme.palette.divider, 0.4)}`,
              }),
            },
          },
          MuiButton: {
            defaultProps: { variant: 'outlined', size: 'small' },
            styleOverrides: {
              root: {
                borderRadius: BORDER_RADIUS,
                textTransform: 'none',
                fontSize: '14px',
                fontWeight: 'normal',
              },
            },
          },
          MuiIconButton: {
            styleOverrides: { root: { borderRadius: BORDER_RADIUS } },
          },
          MuiDialogActions: {
            styleOverrides: { root: { padding: '10px 20px 20px 20px' } },
          },
        },
      }),
    [mode, primaryColor, primaryTextColor]
  );

  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
