import {
  taskflowPalette,
  taskflowRadius,
  taskflowSpacing,
  taskflowTypography,
} from '@taskflow/shared';

export type ThemeMode = 'light' | 'dark';
export type ThemePalette = Record<keyof (typeof taskflowPalette)['light'], string>;

export const palettes = taskflowPalette;
export const radius = taskflowRadius;
export const spacing = taskflowSpacing;
export const typeScale = taskflowTypography.mobile;

// Default static export for backward compatibility
export const colors = taskflowPalette.light;
