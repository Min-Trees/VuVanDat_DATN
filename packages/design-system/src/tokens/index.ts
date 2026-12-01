import './tokens.scss';

/**
 * Typed access to the VDBus design tokens.
 * Mirrors `packages/design-system/src/tokens/tokens.scss` - keep in sync.
 */
export const tokens = {
  fontSizes: {
    xs: 'var(--vdbus-font-size-xs)',
    sm: 'var(--vdbus-font-size-sm)',
    base: 'var(--vdbus-font-size-base)',
    md: 'var(--vdbus-font-size-md)',
    lg: 'var(--vdbus-font-size-lg)',
    xl: 'var(--vdbus-font-size-xl)',
    '2xl': 'var(--vdbus-font-size-2xl)',
  },
  fontWeights: {
    regular: 'var(--vdbus-font-weight-regular)',
    medium: 'var(--vdbus-font-weight-medium)',
    semibold: 'var(--vdbus-font-weight-semibold)',
    bold: 'var(--vdbus-font-weight-bold)',
  },
  spacing: {
    1: 'var(--vdbus-space-1)',
    2: 'var(--vdbus-space-2)',
    3: 'var(--vdbus-space-3)',
    4: 'var(--vdbus-space-4)',
    5: 'var(--vdbus-space-5)',
    6: 'var(--vdbus-space-6)',
    8: 'var(--vdbus-space-8)',
    10: 'var(--vdbus-space-10)',
    12: 'var(--vdbus-space-12)',
  },
  radius: {
    sm: 'var(--vdbus-radius-sm)',
    base: 'var(--vdbus-radius-base)',
    md: 'var(--vdbus-radius-md)',
    full: 'var(--vdbus-radius-full)',
    avatar: 'var(--vdbus-radius-avatar)',
  },
  colors: {
    canvas: 'var(--vdbus-color-bg-canvas)',
    surface: 'var(--vdbus-color-bg-surface)',
    subtle: 'var(--vdbus-color-bg-subtle)',
    hover: 'var(--vdbus-color-bg-hover)',
    textPrimary: 'var(--vdbus-color-text-primary)',
    textSecondary: 'var(--vdbus-color-text-secondary)',
    textMuted: 'var(--vdbus-color-text-muted)',
    textInverse: 'var(--vdbus-color-text-inverse)',
    borderSubtle: 'var(--vdbus-color-border-subtle)',
    borderDefault: 'var(--vdbus-color-border-default)',
    borderStrong: 'var(--vdbus-color-border-strong)',
    primary: 'var(--vdbus-color-primary)',
    primaryHover: 'var(--vdbus-color-primary-hover)',
    primarySubtle: 'var(--vdbus-color-primary-subtle)',
    success: 'var(--vdbus-color-success-text)',
    successBg: 'var(--vdbus-color-success-bg)',
    warning: 'var(--vdbus-color-warning-text)',
    warningBg: 'var(--vdbus-color-warning-bg)',
    error: 'var(--vdbus-color-error-text)',
    errorBg: 'var(--vdbus-color-error-bg)',
    info: 'var(--vdbus-color-info-text)',
    infoBg: 'var(--vdbus-color-info-bg)',
    mock: 'var(--vdbus-color-mock-text)',
    mockBg: 'var(--vdbus-color-mock-bg)',
    purple: 'var(--vdbus-color-purple-text)',
    purpleBg: 'var(--vdbus-color-purple-bg)',
    amber: 'var(--vdbus-color-amber)',
  },
  shadows: {
    sm: 'var(--vdbus-shadow-sm)',
    md: 'var(--vdbus-shadow-md)',
    lg: 'var(--vdbus-shadow-lg)',
    drawer: 'var(--vdbus-shadow-drawer)',
  },
} as const;

export type VDBusTokens = typeof tokens;
