import type { TemplateTheme } from './types'

export const DEFAULT_THEMES: TemplateTheme[] = [
  {
    source: 'default',
    name: '商务蓝',
    slideW: 960,
    slideH: 540,
    colors: {
      bg: '#FFFFFF',
      text: '#1F2937',
      muted: '#64748B',
      accent: '#1D4ED8',
      accent2: '#3B82F6'
    },
    fonts: {
      major: 'Microsoft YaHei',
      minor: 'Microsoft YaHei',
      eastAsian: 'Microsoft YaHei'
    }
  },
  {
    source: 'default',
    name: '极简白',
    slideW: 960,
    slideH: 540,
    colors: {
      bg: '#FAFAF7',
      text: '#1A1A1A',
      muted: '#71717A',
      accent: '#18181B',
      accent2: '#A16207'
    },
    fonts: {
      major: 'Microsoft YaHei',
      minor: 'Microsoft YaHei',
      eastAsian: 'Microsoft YaHei'
    }
  },
  {
    source: 'default',
    name: '科技深色',
    slideW: 960,
    slideH: 540,
    colors: {
      bg: '#0F172A',
      text: '#E2E8F0',
      muted: '#94A3B8',
      accent: '#22D3EE',
      accent2: '#38BDF8'
    },
    fonts: {
      major: 'Microsoft YaHei',
      minor: 'Microsoft YaHei',
      eastAsian: 'Microsoft YaHei'
    }
  }
]

export const FALLBACK_THEME = DEFAULT_THEMES[0]

export function cloneTheme(theme: TemplateTheme): TemplateTheme {
  return {
    ...theme,
    colors: { ...theme.colors },
    fonts: { ...theme.fonts }
  }
}

export function hexLuminance(hex: string): number {
  const raw = hex.replace('#', '').trim()
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw.padEnd(6, '0').slice(0, 6)
  const value = Number.parseInt(full, 16)
  if (Number.isNaN(value)) return 0.5
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

export function isDarkTheme(theme: TemplateTheme): boolean {
  return hexLuminance(theme.colors.bg) < 0.45
}

export function cssFont(theme: TemplateTheme): string {
  return `"${theme.fonts.minor}", "${theme.fonts.eastAsian}", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif`
}
