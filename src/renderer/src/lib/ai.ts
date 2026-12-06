import { z } from 'zod'
import type {
  ChatContent,
  DeckSpec,
  ImageRef,
  LayoutId,
  Material,
  OutlineSlide,
  PageSpec,
  Project
} from '@shared/types'
import { LAYOUTS, LAYOUT_IDS, isLayoutId } from '@shared/layouts'
import { parseLooseJson } from './json'
import { uid } from './id'
import { downscaleDataUrl } from './image'

const outlineSchema = z.object({
  slides: z.array(
    z.object({
      title: z.string().min(1),
      points: z.array(z.string()).default([]),
      speakerNotes: z.string().default(''),
      intent: z.string().default(''),
      layoutHint: z.string().optional()
    })
  )
})

const deckSchema = z.object({
  slides: z.array(
    z.object({
      outlineId: z.string(),
      layout: z.string().optional(),
      title: z.string().optional(),
      subtitle: z.string().optional(),
      bullets: z.array(z.string()).optional(),
      quote: z.string().optional(),
      body: z.string().optional(),
      imageMaterialId: z.string().optional(),
      imagePage: z.number().optional(),
      imageFit: z.enum(['cover', 'contain']).optional(),
      notes: z.string().optional()
    })
  )
})

const instructionSchema = z.object({
  pages: z.array(
    z.object({
      id: z.string(),
      layout: z.string().optional(),
      title: z.string().optional(),
      subtitle: z.string().optional(),
      bullets: z.array(z.string()).optional(),
      quote: z.string().optional(),
      body: z.string().optional()
    })
  )
})

const LAYOUT_DOC = LAYOUT_IDS.map(
  (id) => `${id}（${LAYOUTS[id].name}${LAYOUTS[id].usesImage ? '，需要配图' : ''}）`
).join('、')

function layoutOf(value: string | undefined, fallback: LayoutId): LayoutId {
  return isLayoutId(value) ? value : fallback
}

function imageMaterials(project: Project): Material[] {
  return project.materials.filter(
    (material) => material.kind === 'image' || (material.kind === 'pdf' && material.pages?.length)
  )
}

function fallbackImage(project: Project, outline?: OutlineSlide): ImageRef | null {
  if (outline?.imageRefs.length) return outline.imageRefs[0]
  const material = imageMaterials(project)[0]
  if (!material) return null
  if (material.kind === 'pdf') {
    const page = material.pages?.find((item) => item.thumbPath)?.index
    return { materialId: material.id, page, fit: 'cover' }
  }
  return { materialId: material.id, fit: 'cover' }
}

function materialText(project: Project): string {
  const chunks: string[] = []
  for (const material of project.materials) {
    if (material.kind === 'pdf' && material.extractedText) {
      chunks.push(`【PDF：${material.name}】\n${material.extractedText.slice(0, 6000)}`)
    } else if (material.kind === 'image') {
      chunks.push(`【图片素材：${material.name}】`)
    }
  }
  return chunks.join('\n\n').slice(0, 14000)
}

async function collectImages(project: Project, max = 8): Promise<Array<{ label: string; url: string }>> {
  const result: Array<{ label: string; url: string }> = []
  for (const material of project.materials) {
    if (result.length >= max) break
    if (material.kind === 'image' && material.assetPath) {
      const data = await window.api.files.readAsset(project.id, material.assetPath)
      result.push({ label: `图片素材：${material.name}`, url: await downscaleDataUrl(data) })
    } else if (material.kind === 'pdf' && material.pages) {
      let used = 0
      for (const page of material.pages) {
        if (used >= 3 || result.length >= max) break
        if (!page.thumbPath) continue
        const data = await window.api.files.readAsset(project.id, page.thumbPath)
        result.push({
          label: `PDF 页面：${material.name} 第 ${page.index} 页`,
          url: await downscaleDataUrl(data, 1000)
        })
        used += 1
      }
    }
  }
  return result.slice(0, max)
}

export async function generateOutline(
  project: Project,
  hasKey: boolean
): Promise<OutlineSlide[]> {
  if (!hasKey) return mockOutline(project)

  const images = await collectImages(project)
  const system = `你是一名资深演示文稿策划。请根据用户提供的素材与描述，输出中文 PPT 大纲。
只返回严格 JSON，不要 Markdown 代码围栏，不要解释。
JSON 结构：
{"slides":[{"title":"页面标题","points":["要点1","要点2"],"speakerNotes":"演讲讲稿","intent":"本页目的","layoutHint":"bullets"}]}
要求：
1. 8-12 页；第一页 layoutHint 为 cover，最后一页为 closing。
2. 每页 title 不超过 20 字；points 3-5 条，每条不超过 30 字。
3. 内容必须来自素材或用户描述，不要编造具体数字；信息不足时写"待补充"。
4. layoutHint 只能取：${LAYOUT_DOC}。`

  const text = `用户描述：
${project.description.trim() || '（无，请根据素材提炼）'}

素材文本：
${materialText(project) || '（无文本，见附图）'}

请输出完整大纲 JSON。`

  const content: ChatContent = [{ type: 'text', text }]
  for (const image of images) {
    content.push({ type: 'text', text: image.label })
    content.push({ type: 'image_url', image_url: { url: image.url } })
  }

  const reply = await window.api.ai.chat([
    { role: 'system', content: system },
    { role: 'user', content }
  ])
  const parsed = outlineSchema.parse(parseLooseJson(reply))
  return parsed.slides.slice(0, 14).map((slide, index) => ({
    id: uid(),
    title: slide.title.trim(),
    points: slide.points.map((point) => point.trim()).filter(Boolean).slice(0, 6),
    speakerNotes: slide.speakerNotes,
    intent: slide.intent,
    layoutHint: isLayoutId(slide.layoutHint) ? slide.layoutHint : undefined,
    imageRefs: [],
    order: index
  }))
}

function splitSentences(text: string, min = 6): string[] {
  return text
    .split(/[。！？!?\n；;]/)
    .map((item) => item.trim())
    .filter((item) => item.length >= min && item.length <= 40)
}

function pick(items: string[], start: number, count: number, fallback: string[]): string[] {
  const picked = items.slice(start, start + count)
  if (picked.length >= count) return picked
  return [...picked, ...fallback.slice(0, count - picked.length)]
}

export function mockOutline(project: Project): OutlineSlide[] {
  const descriptionSentences = splitSentences(project.description)
  const pdfSentences = project.materials.flatMap((material) =>
    splitSentences(material.extractedText ?? '')
  )
  const seeds = [...descriptionSentences, ...pdfSentences]
  const imageNames = project.materials
    .filter((material) => material.kind === 'image')
    .map((material) => material.name)

  const raw: Array<{ title: string; points: string[]; notes: string; intent: string; layoutHint?: LayoutId }> = [
    {
      title: project.name || '项目方案',
      points: [],
      notes: '大家好，今天用一页页的结论把方案讲清楚。',
      intent: '开场',
      layoutHint: 'cover'
    },
    {
      title: '背景与目标',
      points: pick(seeds, 0, 3, ['当前业务背景', '本次汇报的目标', '需要达成的共识']),
      notes: '先交代为什么做这件事，以及希望今天达成什么结果。',
      intent: '建立上下文'
    },
    {
      title: '核心洞察',
      points: pick(seeds, 3, 3, ['从素材中发现的关键信号', '用户最关心的问题', '值得优先投入的方向']),
      notes: '把素材里的信息收敛成三条洞察。',
      intent: '给出判断'
    },
    {
      title: '素材解读',
      points:
        [...imageNames.slice(0, 2), ...pick(seeds, 6, 2, ['图表反映的趋势', '页面信息补充'])].slice(0, 4),
      notes: '对应素材中的图片和 PDF 页面，解释它们支持的结论。',
      intent: '证据支撑'
    },
    {
      title: '方案概览',
      points: ['整体思路', '关键动作', '需要的资源'],
      notes: '用一页把方案骨架讲完。',
      intent: '介绍方案'
    },
    {
      title: '实施路径',
      points: ['第一阶段：验证', '第二阶段：铺开', '第三阶段：复盘'],
      notes: '按阶段说明节奏和里程碑。',
      intent: '落地计划',
      layoutHint: 'twoCol'
    },
    {
      title: '预期收益',
      points: ['效率提升', '成本优化', '体验改善'],
      notes: '说明投入产出，具体数字待业务确认。',
      intent: '价值说明'
    },
    {
      title: '谢谢',
      points: [],
      notes: '留出提问时间。',
      intent: '结尾',
      layoutHint: 'closing'
    }
  ]

  return raw.map((slide, index) => ({
    id: uid(),
    title: slide.title,
    points: slide.points,
    speakerNotes: slide.notes,
    intent: slide.intent,
    layoutHint: slide.layoutHint,
    imageRefs: [],
    order: index
  }))
}

export async function generateDeck(
  project: Project,
  hasKey: boolean
): Promise<PageSpec[]> {
  if (!hasKey) return mockDeck(project)
  const outline = project.outline
  if (outline.length === 0) throw new Error('大纲为空，请先生成大纲')

  const materialList = project.materials
    .map((material) => {
      if (material.kind === 'pdf') {
        return `- ${material.name}（PDF，id=${material.id}，共 ${material.pageCount ?? 0} 页）`
      }
      return `- ${material.name}（图片，id=${material.id}）`
    })
    .join('\n')

  const system = `你是一名 PPT 版式设计师。把给定大纲转换成逐页页面数据。
只返回严格 JSON，不要 Markdown 解释。结构：
{"slides":[{"outlineId":"大纲ID","layout":"bullets","title":"标题","subtitle":"副标题（可选）","bullets":["要点"],"quote":"引用（可选）","imageMaterialId":"素材ID（可选）","imagePage":1,"imageFit":"cover","notes":"讲稿"}]}
要求：
1. 每页必须原样返回 outlineId。
2. layout 只能取：${LAYOUT_DOC}。
3. 只有 cover、section、closing 可以不配图；imageLeft/imageRight/fullImage 需要配图时填 imageMaterialId。
4. 页面文字要精简：标题不超过 20 字，每条要点不超过 30 字，最多 5 条。
5. 不要编造素材中没有的具体数字。
6. 封面用 cover，最后一页用 closing。`

  const theme = project.theme
  const text = `主题：${theme.name}，画布 ${theme.slideW}×${theme.slideH}pt
配色：背景 ${theme.colors.bg}、正文 ${theme.colors.text}、强调 ${theme.colors.accent}
可用素材：
${materialList || '（无）'}

大纲 JSON：
${JSON.stringify(
  outline.map((slide) => ({
    outlineId: slide.id,
    title: slide.title,
    points: slide.points,
    speakerNotes: slide.speakerNotes,
    layoutHint: slide.layoutHint
  })),
  null,
  2
)}`

  const reply = await window.api.ai.chat([
    { role: 'system', content: system },
    { role: 'user', content: text }
  ])
  const parsed = deckSchema.parse(parseLooseJson(reply))

  return outline.map((outlineSlide, index) => {
    const ai =
      parsed.slides.find((slide) => slide.outlineId === outlineSlide.id) ?? parsed.slides[index]
    let layout = layoutOf(ai?.layout, outlineSlide.layoutHint ?? (index === 0 ? 'cover' : 'bullets'))
    let image = ai?.imageMaterialId
      ? {
          materialId: ai.imageMaterialId,
          page: ai.imagePage,
          fit: ai.imageFit ?? 'cover'
        }
      : fallbackImage(project, outlineSlide)
    if (LAYOUTS[layout].usesImage && !image) layout = 'bullets'
    if (!LAYOUTS[layout].usesImage) image = null

    return {
      id: uid(),
      outlineId: outlineSlide.id,
      layout,
      title: ai?.title?.trim() || outlineSlide.title,
      subtitle: ai?.subtitle?.trim() || undefined,
      bullets: (ai?.bullets ?? outlineSlide.points).map((item) => item.trim()).filter(Boolean).slice(0, 5),
      quote: ai?.quote?.trim() || undefined,
      body: ai?.body?.trim() || undefined,
      image,
      notes: ai?.notes ?? outlineSlide.speakerNotes
    }
  })
}

export function mockDeck(project: Project): PageSpec[] {
  const outline = project.outline
  return outline.map((outlineSlide, index) => {
    const isFirst = index === 0
    const isLast = index === outline.length - 1
    let layout: LayoutId = isFirst ? 'cover' : isLast ? 'closing' : 'bullets'
    const image = fallbackImage(project, outlineSlide)
    if (!isFirst && !isLast) {
      if (image && index % 5 === 2) layout = 'imageRight'
      else if (outlineSlide.layoutHint === 'twoCol' || index % 7 === 4) layout = 'twoCol'
      else if (image && index % 6 === 3) layout = 'fullImage'
    }
    if (LAYOUTS[layout].usesImage && !image) layout = 'bullets'

    const description = project.description.trim()
    return {
      id: uid(),
      outlineId: outlineSlide.id,
      layout,
      title: outlineSlide.title,
      subtitle: isFirst
        ? splitSentences(description, 1)[0]?.slice(0, 36) || '由素材生成'
        : isLast
          ? '谢谢观看'
          : undefined,
      bullets: outlineSlide.points,
      image: LAYOUTS[layout].usesImage ? image : null,
      notes: outlineSlide.speakerNotes
    }
  })
}

export function mockApplyInstruction(
  project: Project,
  slideIds: string[],
  instruction: string
): PageSpec[] {
  if (!project.deck) return []
  const text = instruction.trim()

  return project.deck.slides.map((slide) => {
    if (!slideIds.includes(slide.id)) return slide
    const next: PageSpec = { ...slide }

    if (/精简|简洁|少一点|减少|缩短/i.test(text)) {
      next.bullets = (slide.bullets ?? [])
        .slice(0, 3)
        .map((item) => (item.length > 26 ? `${item.slice(0, 26)}…` : item))
    }

    if (/放大|大图|全图|full/i.test(text) && slide.image) {
      next.layout = 'fullImage'
    } else if (/双栏|两栏|左右分栏/.test(text)) {
      next.layout = 'twoCol'
    } else if (/图文|配图|图片/.test(text) && slide.layout === 'bullets' && slide.image) {
      next.layout = 'imageRight'
    } else if (/换.*版式|换个版式/.test(text)) {
      const index = LAYOUT_IDS.indexOf(slide.layout)
      const candidate = LAYOUT_IDS[(index + 1) % LAYOUT_IDS.length]
      next.layout = LAYOUTS[candidate].usesImage && !slide.image ? 'bullets' : candidate
    }

    if (/数据/.test(text)) {
      const bullets = next.bullets ?? []
      if (!bullets.some((item) => item.includes('数据'))) {
        next.bullets = [...bullets, '补充关键数据（待填写）'].slice(0, 5)
      }
    }

    const titleMatch = text.match(/标题(?:改|换)?(?:成|为)\s*[“"「]?([^”"」]{2,30})/)
    if (titleMatch) next.title = titleMatch[1].trim()

    return next
  })
}

export async function applyInstruction(
  project: Project,
  slideIds: string[],
  instruction: string,
  hasKey: boolean
): Promise<PageSpec[]> {
  if (!hasKey) return mockApplyInstruction(project, slideIds, instruction)
  if (!project.deck) throw new Error('还没有生成页面')

  const pages = project.deck.slides.filter((slide) => slideIds.includes(slide.id))
  const system = `你是 PPT 修改助手。根据用户指令修改指定页面的内容。
只返回严格 JSON，结构：
{"pages":[{"id":"页面ID","layout":"可选的新版式","title":"可选","subtitle":"可选","bullets":["可选"],"quote":"可选","body":"可选"}]}
要求：
1. 只返回需要修改的页面，id 必须与输入一致。
2. 未修改的字段不要返回；不要返回图片字段。
3. layout 只能取：${LAYOUT_DOC}。
4. 不要编造具体数据；需要数据时写"待补充"。`

  const text = `指令：${instruction}

当前页面 JSON：
${JSON.stringify(
  pages.map((slide) => ({
    id: slide.id,
    layout: slide.layout,
    title: slide.title,
    subtitle: slide.subtitle,
    bullets: slide.bullets,
    quote: slide.quote,
    body: slide.body,
    hasImage: Boolean(slide.image)
  })),
  null,
  2
)}`

  const reply = await window.api.ai.chat([
    { role: 'system', content: system },
    { role: 'user', content: text }
  ])
  const parsed = instructionSchema.parse(parseLooseJson(reply))

  return project.deck.slides.map((slide) => {
    const update = parsed.pages.find((page) => page.id === slide.id)
    if (!update) return slide
    let layout = update.layout ? layoutOf(update.layout, slide.layout) : slide.layout
    if (LAYOUTS[layout].usesImage && !slide.image) layout = 'bullets'
    return {
      ...slide,
      layout,
      title: update.title?.trim() || slide.title,
      subtitle: update.subtitle?.trim() ?? slide.subtitle,
      bullets: update.bullets?.map((item) => item.trim()).filter(Boolean).slice(0, 5) ?? slide.bullets,
      quote: update.quote?.trim() ?? slide.quote,
      body: update.body?.trim() ?? slide.body
    }
  })
}

export function newDeck(slides: PageSpec[]): DeckSpec {
  return { slides }
}
