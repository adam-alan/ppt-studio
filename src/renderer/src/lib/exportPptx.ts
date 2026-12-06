import PptxGenJS from 'pptxgenjs'
import type { Material, PageSpec, Project, SaveResult, TemplateTheme } from '@shared/types'
import { LAYOUTS, type Rect } from '@shared/layouts'
import { resolvePageAsset } from '../components/SlideView'

function hex(color: string): string {
  return color.replace('#', '').toUpperCase()
}

function textColor(theme: TemplateTheme, page: PageSpec): string {
  return hex(page.layout === 'fullImage' ? '#FFFFFF' : theme.colors.text)
}

function mutedColor(theme: TemplateTheme, page: PageSpec): string {
  return hex(page.layout === 'fullImage' ? '#E5E7EB' : theme.colors.muted)
}

export async function exportPptx(project: Project): Promise<SaveResult> {
  const theme = project.theme
  const deck = project.deck
  if (!deck || deck.slides.length === 0) throw new Error('还没有生成页面')

  const pptx = new PptxGenJS()
  pptx.author = 'PPT Studio'
  pptx.title = project.name
  pptx.defineLayout({ name: 'CUSTOM', width: theme.slideW / 72, height: theme.slideH / 72 })
  pptx.layout = 'CUSTOM'

  const width = theme.slideW / 72
  const height = theme.slideH / 72
  const rect = (value: Rect) => ({
    x: value.x * width,
    y: value.y * height,
    w: value.w * width,
    h: value.h * height
  })

  const imageCache = new Map<string, string>()
  const loadImage = async (materials: Material[], page: PageSpec): Promise<string | null> => {
    const path = resolvePageAsset(materials, page.image)
    if (!path) return null
    const cached = imageCache.get(path)
    if (cached) return cached
    const data = await window.api.files.readAsset(project.id, path)
    imageCache.set(path, data)
    return data
  }

  for (const page of deck.slides) {
    const slide = pptx.addSlide()
    const def = LAYOUTS[page.layout] ?? LAYOUTS.bullets
    const isFull = page.layout === 'fullImage'
    slide.background = { color: hex(theme.colors.bg) }

    if (def.slots.image && page.image) {
      const data = await loadImage(project.materials, page)
      if (data) {
        const area = rect(def.slots.image)
        slide.addImage({
          data,
          x: area.x,
          y: area.y,
          w: area.w,
          h: area.h,
          sizing: {
            type: page.image.fit === 'contain' ? 'contain' : 'cover',
            w: area.w,
            h: area.h
          }
        })
      }
    }

    if (isFull) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: width,
        h: height,
        fill: { color: '000000', transparency: 46 },
        line: { color: '000000', transparency: 100 }
      })
    }

    if (def.slots.accent) {
      slide.addShape(pptx.ShapeType.rect, {
        ...rect(def.slots.accent),
        fill: { color: hex(theme.colors.accent) },
        line: { color: hex(theme.colors.accent), transparency: 100 }
      })
    }

    if (def.slots.quote) {
      slide.addText(page.quote || page.title, {
        ...rect(def.slots.quote),
        fontFace: theme.fonts.eastAsian,
        fontSize: def.titleSize,
        color: textColor(theme, page),
        margin: 0,
        valign: 'top',
        wrap: true,
        fit: 'shrink'
      })
    }

    if (page.title && def.slots.title) {
      slide.addText(page.title, {
        ...rect(def.slots.title),
        fontFace: theme.fonts.eastAsian,
        fontSize: def.titleSize,
        bold: true,
        color: textColor(theme, page),
        margin: 0,
        valign: 'top',
        wrap: true,
        fit: 'shrink'
      })
    }

    if (page.subtitle && def.slots.subtitle) {
      slide.addText(page.subtitle, {
        ...rect(def.slots.subtitle),
        fontFace: theme.fonts.eastAsian,
        fontSize: def.subtitleSize,
        color: mutedColor(theme, page),
        margin: 0,
        valign: 'top',
        wrap: true,
        fit: 'shrink'
      })
    }

    const bullets = (page.bullets ?? []).filter(Boolean)
    if (def.slots.bullets && bullets.length > 0) {
      const area = rect(def.slots.bullets)
      const scale =
        bullets.length <= 3 ? 1 : bullets.length === 4 ? 0.94 : bullets.length === 5 ? 0.88 : 0.82
      const fontSize = def.bodySize * scale
      const columns =
        page.layout === 'twoCol'
          ? [bullets.slice(0, Math.ceil(bullets.length / 2)), bullets.slice(Math.ceil(bullets.length / 2))]
          : [bullets]
      columns.forEach((column, columnIndex) => {
        if (column.length === 0) return
        const colWidth = columns.length > 1 ? area.w / 2 - 0.08 : area.w
        const x = area.x + columnIndex * (area.w / 2 + 0.08)
        slide.addText(
          column.map((item) => ({
            text: item,
            options: { bullet: { code: '25CF' }, breakLine: true, paraSpaceAfter: 8 }
          })),
          {
            x,
            y: area.y,
            w: colWidth,
            h: area.h,
            fontFace: theme.fonts.eastAsian,
            fontSize,
            color: textColor(theme, page),
            margin: 0,
            valign: 'top',
            fit: 'shrink',
            wrap: true
          }
        )
      })
    }

    if (page.notes) slide.addNotes(page.notes)
  }

  const data = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer
  const fileName = `${project.name || '演示文稿'}.pptx`
  return window.api.files.saveExport(fileName, data)
}
