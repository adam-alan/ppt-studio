import { promises as fs } from 'node:fs'
import { basename } from 'node:path'
import JSZip from 'jszip'
import { XMLParser } from 'fast-xml-parser'
import { hexLuminance, FALLBACK_THEME, cloneTheme } from '@shared/theme'
import type { TemplateTheme } from '@shared/types'

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  allowBooleanAttributes: true
})

function normalizeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim().replace(/^#/, '').toUpperCase()
  if (/^[0-9A-F]{6}$/.test(raw)) return `#${raw}`
  if (/^[0-9A-F]{8}$/.test(raw)) return `#${raw.slice(0, 6)}`
  return null
}

function readColor(scheme: any, key: string): string | null {
  const node = scheme?.[`a:${key}`]
  if (!node) return null
  return (
    normalizeHex(node['a:srgbClr']?.['@_val']) ??
    normalizeHex(node['a:sysClr']?.['@_lastClr']) ??
    null
  )
}

function readColorMap(scheme: any): Record<string, string | null> {
  return {
    dk1: readColor(scheme, 'dk1'),
    lt1: readColor(scheme, 'lt1'),
    dk2: readColor(scheme, 'dk2'),
    lt2: readColor(scheme, 'lt2'),
    accent1: readColor(scheme, 'accent1'),
    accent2: readColor(scheme, 'accent2'),
    accent3: readColor(scheme, 'accent3'),
    accent4: readColor(scheme, 'accent4')
  }
}

function mix(hexA: string, hexB: string, ratio: number): string {
  const parse = (hex: string) => {
    const value = Number.parseInt(hex.replace('#', ''), 16)
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
  }
  const a = parse(hexA)
  const b = parse(hexB)
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  return `#${toHex(a.r * (1 - ratio) + b.r * ratio)}${toHex(a.g * (1 - ratio) + b.g * ratio)}${toHex(
    a.b * (1 - ratio) + b.b * ratio
  )}`.toUpperCase()
}

function readFont(node: any, key: 'a:latin' | 'a:ea'): string | null {
  const typeface = node?.[key]?.['@_typeface']
  if (typeof typeface !== 'string' || !typeface.trim()) return null
  if (typeface.startsWith('+')) return null
  return typeface.trim()
}

function findThemeFile(zip: JSZip): JSZip.JSZipObject | null {
  const preferred = zip.file('ppt/theme/theme1.xml')
  if (preferred) return preferred
  const candidates = Object.keys(zip.files)
    .filter((name) => /^ppt\/theme\/theme\d+\.xml$/i.test(name))
    .sort()
  return candidates.length > 0 ? zip.file(candidates[0]) : null
}

export async function parsePptxTheme(filePath: string): Promise<TemplateTheme> {
  const buffer = await fs.readFile(filePath)
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch {
    throw new Error('无法读取该文件，请确认它是有效的 .pptx 文件')
  }
  const themeName = basename(filePath).replace(/\.pptx$/i, '') || '导入模板'

  const themeFile = findThemeFile(zip)
  const presentationFile = zip.file('ppt/presentation.xml')
  if (!themeFile) throw new Error('该文件不是有效的 .pptx 模板（缺少主题信息）')

  const themeXml = parser.parse(await themeFile.async('string'))
  const elements = themeXml?.['a:theme']?.['a:themeElements']
  const scheme = elements?.['a:clrScheme']
  const fontScheme = elements?.['a:fontScheme']
  if (!scheme && !fontScheme) {
    throw new Error('未读取到模板主题的配色或字体信息')
  }
  const colors = readColorMap(scheme)

  let slideW = FALLBACK_THEME.slideW
  let slideH = FALLBACK_THEME.slideH
  if (presentationFile) {
    const presXml = parser.parse(await presentationFile.async('string'))
    const size = presXml?.['p:presentation']?.['p:sldSz']
    const cx = Number(size?.['@_cx'])
    const cy = Number(size?.['@_cy'])
    if (Number.isFinite(cx) && Number.isFinite(cy) && cx > 0 && cy > 0) {
      slideW = Math.round(cx / 12700)
      slideH = Math.round(cy / 12700)
    }
  }

  const bg = colors.lt1 ?? FALLBACK_THEME.colors.bg
  let text = colors.dk1 ?? FALLBACK_THEME.colors.text
  if (hexLuminance(bg) < 0.45 && hexLuminance(text) < 0.35) {
    text = colors.lt1 ?? '#F8FAFC'
  }
  if (hexLuminance(bg) >= 0.45 && hexLuminance(text) > 0.72) {
    text = colors.dk2 ?? '#111827'
  }

  const muted =
    colors.accent3 && destinationsDiff(colors.accent3, bg)
      ? colors.accent3
      : mix(text, bg, 0.45)

  const accent = colors.accent1 ?? FALLBACK_THEME.colors.accent
  const accent2 = colors.accent2 ?? colors.accent4 ?? FALLBACK_THEME.colors.accent2

  const major = readFont(fontScheme?.['a:majorFont'], 'a:latin')
  const minor = readFont(fontScheme?.['a:minorFont'], 'a:latin')
  const eastAsian =
    readFont(fontScheme?.['a:majorFont'], 'a:ea') ??
    readFont(fontScheme?.['a:minorFont'], 'a:ea') ??
    'Microsoft YaHei'

  const theme: TemplateTheme = cloneTheme({
    ...FALLBACK_THEME,
    source: 'pptx',
    name: themeName,
    slideW,
    slideH,
    colors: {
      bg,
      text,
      muted,
      accent,
      accent2
    },
    fonts: {
      major: major ?? minor ?? 'Microsoft YaHei',
      minor: minor ?? major ?? 'Microsoft YaHei',
      eastAsian
    }
  })
  return theme
}

function destinationsDiff(color: string, background: string): boolean {
  return Math.abs(hexLuminance(color) - hexLuminance(background)) > 0.12
}
