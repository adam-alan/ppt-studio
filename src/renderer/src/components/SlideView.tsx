import type { CSSProperties } from 'react'
import type { ImageRef, Material, PageSpec, TemplateTheme } from '@shared/types'
import { LAYOUTS } from '@shared/layouts'
import { cssFont } from '@shared/theme'
import type { Rect } from '@shared/layouts'
import { useAssetUrl } from '../hooks/useAssetUrl'

export function resolvePageAsset(materials: Material[], ref?: ImageRef | null): string | undefined {
  if (!ref) return undefined
  const material = materials.find((item) => item.id === ref.materialId)
  if (!material) return undefined
  if (material.kind === 'image') return material.assetPath
  if (material.kind === 'pdf') {
    const page =
      ref.page != null
        ? material.pages?.find((item) => item.index === ref.page)
        : material.pages?.[0]
    return page?.thumbPath
  }
  return material.pages?.[0]?.thumbPath
}

function SlideImage({
  projectId,
  materials,
  image,
  className
}: {
  projectId: string
  materials: Material[]
  image?: ImageRef | null
  className?: string
}) {
  const path = resolvePageAsset(materials, image)
  const url = useAssetUrl(projectId, path)
  if (!path) {
    return <div className={`slide-image-placeholder ${className ?? ''}`}>配图</div>
  }
  if (!url) {
    return <div className={`slide-image-placeholder ${className ?? ''}`}>加载中…</div>
  }
  return (
    <img
      className={className}
      src={url}
      alt=""
      style={{ objectFit: image?.fit === 'contain' ? 'contain' : 'cover' }}
      draggable={false}
    />
  )
}

export interface SlideViewProps {
  page: PageSpec
  theme: TemplateTheme
  projectId: string
  materials: Material[]
  className?: string
}

export function SlideView({ page, theme, projectId, materials, className }: SlideViewProps) {
  const def = LAYOUTS[page.layout] ?? LAYOUTS.bullets
  const isFull = page.layout === 'fullImage'
  const textColor = isFull ? '#FFFFFF' : theme.colors.text
  const mutedColor = isFull ? 'rgba(255,255,255,0.82)' : theme.colors.muted
  const bullets = (page.bullets ?? []).filter(Boolean)
  const bulletScale =
    bullets.length <= 3 ? 1 : bullets.length === 4 ? 0.94 : bullets.length === 5 ? 0.88 : 0.82

  const box = (rect: Rect): CSSProperties => ({
    position: 'absolute',
    left: `${rect.x * 100}%`,
    top: `${rect.y * 100}%`,
    width: `${rect.w * 100}%`,
    height: `${rect.h * 100}%`
  })
  const font = (pt: number): string => `${((pt / theme.slideW) * 100).toFixed(3)}cqw`

  const split = Math.ceil(bullets.length / 2)
  const columns =
    page.layout === 'twoCol' ? [bullets.slice(0, split), bullets.slice(split)] : [bullets]

  return (
    <div
      className={`slide ${className ?? ''}`}
      style={{
        aspectRatio: `${theme.slideW} / ${theme.slideH}`,
        background: theme.colors.bg,
        color: textColor,
        fontFamily: cssFont(theme)
      }}
    >
      {def.slots.image && (
        <div className="slide-image-layer" style={box(def.slots.image)}>
          <SlideImage
            projectId={projectId}
            materials={materials}
            image={page.image}
            className="slide-image"
          />
        </div>
      )}
      {isFull && <div className="slide-scrim" />}

      {def.slots.accent && (
        <div
          className="slide-accent"
          style={{ ...box(def.slots.accent), background: theme.colors.accent }}
        />
      )}

      {def.slots.quote && (
        <div className="slide-quote" style={{ ...box(def.slots.quote), color: textColor }}>
          <span className="slide-quote-mark" style={{ color: theme.colors.accent }}>
            “
          </span>
          <span style={{ fontSize: font(def.titleSize), lineHeight: 1.45 }}>
            {page.quote || page.title}
          </span>
        </div>
      )}

      {page.title && def.slots.title && (
        <div
          className="slide-title"
          style={{
            ...box(def.slots.title),
            fontSize: font(def.titleSize),
            color: textColor,
            textAlign: def.titleAlign ?? 'left'
          }}
        >
          {page.title}
        </div>
      )}

      {page.subtitle && def.slots.subtitle && (
        <div
          className="slide-subtitle"
          style={{
            ...box(def.slots.subtitle),
            fontSize: font(def.subtitleSize),
            color: mutedColor
          }}
        >
          {page.subtitle}
        </div>
      )}

      {def.slots.bullets && bullets.length > 0 && (
        <div
          className={`slide-bullets ${page.layout === 'twoCol' ? 'is-two-col' : ''}`}
          style={{ ...box(def.slots.bullets), fontSize: font(def.bodySize * bulletScale) }}
        >
          {columns.map((column, columnIndex) => (
            <div className="slide-bullet-column" key={columnIndex}>
              {column.map((item, index) => (
                <div className="slide-bullet" key={`${columnIndex}-${index}`}>
                  <span
                    className="slide-bullet-dot"
                    style={{ background: theme.colors.accent }}
                  />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
