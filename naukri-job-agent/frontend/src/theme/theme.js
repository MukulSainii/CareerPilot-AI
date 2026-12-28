import { createTheme, alpha } from '@mui/material/styles';

export const DESIGN_TOKENS = {
  light: {
    background: '#F7F8FC',
    sidebar: '#FFFFFF',
    card: '#FFFFFF',
    primary: '#635BFF',
    primaryHover: '#4F46E5',
    secondary: '#0EA5E9',
    textPrimary: '#172033',
    textSecondary: '#64748B',
    border: '#E5E7EB',
    success: '#16A34A',
    warning: '#D97706',
    danger: '#DC2626',
    subtleBg: '#F1F5F9',
    hoverBg: '#F3F4F9',
    chartGrid: '#E5E7EB',
  },
  dark: {
    background: '#0B1020',
    sidebar: '#111827',
    card: '#172033',
    primary: '#8178FF',
    primaryHover: '#9690FF',
    secondary: '#38BDF8',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    border: '#273449',
    success: '#4ADE80',
    warning: '#FBBF24',
    danger: '#F87171',
    subtleBg: '#1E293B',
    hoverBg: '#1F2B42',
    chartGrid: '#273449',
  },
};

export function createAppTheme(mode = 'light') {
  const isDark = mode === 'dark';
  const t = isDark ? DESIGN_TOKENS.dark : DESIGN_TOKENS.light;

  return createTheme({
    palette: {
      mode,
      primary: {
        main: t.primary,
        dark: t.primaryHover,
        light: isDark ? '#A5A0FF' : '#8178FF',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: t.secondary,
        contrastText: isDark ? '#0B1020' : '#FFFFFF',
      },
      success: {
        main: t.success,
      },
      warning: {
        main: t.warning,
      },
      error: {
        main: t.danger,
      },
      info: {
        main: t.secondary,
      },
      background: {
        default: t.background,
        paper: t.card,
      },
      text: {
        primary: t.textPrimary,
        secondary: t.textSecondary,
      },
      divider: t.border,
      custom: t,
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      h4: {
        fontWeight: 700,
        letterSpacing: '-0.025em',
        fontSize: '1.75rem',
        lineHeight: 1.25,
      },
      h5: {
        fontWeight: 700,
        letterSpacing: '-0.02em',
        fontSize: '1.375rem',
        lineHeight: 1.3,
      },
      h6: {
        fontWeight: 600,
        letterSpacing: '-0.015em',
        fontSize: '1.05rem',
        lineHeight: 1.4,
      },
      subtitle1: {
        fontWeight: 600,
        fontSize: '0.95rem',
      },
      subtitle2: {
        fontWeight: 600,
        fontSize: '0.85rem',
      },
      body1: {
        fontSize: '0.925rem',
      },
      body2: {
        fontSize: '0.85rem',
      },
      caption: {
        fontSize: '0.75rem',
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        fontSize: '0.85rem',
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: t.background,
            color: t.textPrimary,
            fontFeatureSettings: '"cv02", "cv03", "cv04", "cv11"',
            transition: 'background-color 0.2s ease, color 0.2s ease',
          },
          '*::-webkit-scrollbar': {
            width: '7px',
            height: '7px',
          },
          '*::-webkit-scrollbar-track': {
            background: 'transparent',
          },
          '*::-webkit-scrollbar-thumb': {
            background: isDark ? '#334155' : '#CBD5E1',
            borderRadius: '999px',
          },
          '*::-webkit-scrollbar-thumb:hover': {
            background: isDark ? '#475569' : '#94A3B8',
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderColor: t.border,
          },
          rounded: {
            borderRadius: 12,
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundColor: t.card,
            border: `1px solid ${t.border}`,
            borderRadius: 14,
            boxShadow: isDark
              ? '0 1px 2px rgba(0, 0, 0, 0.35)'
              : '0 1px 3px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.02)',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            padding: '7px 14px',
            transition: 'all 0.15s ease',
          },
          sizeSmall: {
            borderRadius: 8,
            padding: '5px 11px',
            fontSize: '0.8rem',
          },
          outlined: {
            borderColor: t.border,
            '&:hover': {
              borderColor: alpha(t.primary, 0.5),
              backgroundColor: alpha(t.primary, 0.05),
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
            borderRadius: 8,
          },
          sizeSmall: {
            fontSize: '0.75rem',
            height: 24,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: isDark ? alpha('#0B1020', 0.45) : '#FFFFFF',
            '& fieldset': {
              borderColor: t.border,
            },
            '&:hover fieldset': {
              borderColor: isDark ? '#3E506C' : '#CBD5E1',
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottomColor: t.border,
            padding: '12px 16px',
            fontSize: '0.85rem',
          },
          head: {
            fontWeight: 600,
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: t.textSecondary,
            backgroundColor: isDark ? alpha('#0B1020', 0.5) : '#F8FAFC',
            borderBottomColor: t.border,
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:last-child td': {
              borderBottom: 0,
            },
            '&.MuiTableRow-hover:hover': {
              backgroundColor: t.hoverBg,
            },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 14,
            border: `1px solid ${t.border}`,
            backgroundImage: 'none',
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            borderRadius: 8,
            fontSize: '0.75rem',
            fontWeight: 500,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.875rem',
            minHeight: 44,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            fontSize: '0.85rem',
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: t.border,
          },
        },
      },
    },
  });
}
