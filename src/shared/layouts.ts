import type { LayoutId } from './types'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface LayoutDef {
  id: LayoutId
  name: string
  slots: {
    title?: Rect
    subtitle?: Rect
    bullets?: Rect
    image?: Rect
    body?: Rect
    quote?: Rect
    accent?: Rect
  }
  titleSize: number
  subtitleSize: number
  bodySize: number
  titleAlign?: 'left' | 'center'
  usesImage?: boolean
}

export const LAYOUTS: Record<LayoutId, LayoutDef> = {
  cover: {
    id: 'cover',
    name: '封面',
    titleSize: 42,
    subtitleSize: 18,
    bodySize: 18,
    slots: {
      title: { x: 0.08, y: 0.28, w: 0.76, h: 0.22 },
      subtitle: { x: 0.08, y: 0.53, w: 0.62, h: 0.1 },
      accent: { x: 0.08, y: 0.235, w: 0.12, h: 0.014 }
    }
  },
  section: {
    id: 'section',
    name: '章节页',
    titleSize: 36,
    subtitleSize: 16,
    bodySize: 16,
    slots: {
      title: { x: 0.1, y: 0.34, w: 0.8, h: 0.2 },
      subtitle: { x: 0.1, y: 0.56, w: 0.6, h: 0.09 },
      accent: { x: 0.1, y: 0.295, w: 0.08, h: 0.014 }
    }
  },
  bullets: {
    id: 'bullets',
    name: '要点页',
    titleSize: 30,
    subtitleSize: 14,
    bodySize: 18,
    slots: {
      title: { x: 0.07, y: 0.1, w: 0.86, h: 0.13 },
      subtitle: { x: 0.07, y: 0.215, w: 0.8, h: 0.06 },
      bullets: { x: 0.07, y: 0.3, w: 0.86, h: 0.58 },
      accent: { x: 0.07, y: 0.26, w: 0.1, h: 0.012 }
    }
  },
  twoCol: {
    id: 'twoCol',
    name: '双栏',
    titleSize: 30,
    subtitleSize: 14,
    bodySize: 17,
    slots: {
      title: { x: 0.07, y: 0.1, w: 0.86, h: 0.13 },
      subtitle: { x: 0.07, y: 0.215, w: 0.8, h: 0.06 },
      bullets: { x: 0.07, y: 0.3, w: 0.86, h: 0.58 },
      accent: { x: 0.07, y: 0.26, w: 0.1, h: 0.012 }
    }
  },
  imageLeft: {
    id: 'imageLeft',
    name: '左图右文',
    titleSize: 26,
    subtitleSize: 13,
    bodySize: 16,
    usesImage: true,
    slots: {
      image: { x: 0.05, y: 0.18, w: 0.44, h: 0.72 },
      title: { x: 0.54, y: 0.14, w: 0.41, h: 0.16 },
      bullets: { x: 0.54, y: 0.33, w: 0.41, h: 0.56 },
      accent: { x: 0.54, y: 0.305, w: 0.08, h: 0.012 }
    }
  },
  imageRight: {
    id: 'imageRight',
    name: '右图左文',
    titleSize: 26,
    subtitleSize: 13,
    bodySize: 16,
    usesImage: true,
    slots: {
      image: { x: 0.51, y: 0.18, w: 0.44, h: 0.72 },
      title: { x: 0.05, y: 0.14, w: 0.41, h: 0.16 },
      bullets: { x: 0.05, y: 0.33, w: 0.41, h: 0.56 },
      accent: { x: 0.05, y: 0.305, w: 0.08, h: 0.012 }
    }
  },
  fullImage: {
    id: 'fullImage',
    name: '全图',
    titleSize: 34,
    subtitleSize: 16,
    bodySize: 16,
    usesImage: true,
    slots: {
      image: { x: 0, y: 0, w: 1, h: 1 },
      title: { x: 0.07, y: 0.64, w: 0.72, h: 0.15 },
      subtitle: { x: 0.07, y: 0.8, w: 0.6, h: 0.08 }
    }
  },
  quote: {
    id: 'quote',
    name: '引用',
    titleSize: 28,
    subtitleSize: 14,
    bodySize: 16,
    slots: {
      quote: { x: 0.1, y: 0.26, w: 0.8, h: 0.38 },
      subtitle: { x: 0.1, y: 0.68, w: 0.6, h: 0.08 },
      accent: { x: 0.1, y: 0.22, w: 0.08, h: 0.014 }
    }
  },
  closing: {
    id: 'closing',
    name: '结尾',
    titleSize: 38,
    subtitleSize: 16,
    bodySize: 16,
    slots: {
      title: { x: 0.1, y: 0.36, w: 0.8, h: 0.18 },
      subtitle: { x: 0.1, y: 0.56, w: 0.6, h: 0.08 },
      accent: { x: 0.1, y: 0.315, w: 0.08, h: 0.014 }
    }
  }
}

export const LAYOUT_LIST = Object.values(LAYOUTS)

export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[]

export function isLayoutId(value: unknown): value is LayoutId {
  return typeof value === 'string' && value in LAYOUTS
}

export function layoutName(id: LayoutId): string {
  return LAYOUTS[id]?.name ?? id
}
