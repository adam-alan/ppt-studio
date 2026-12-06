import { useState } from 'react'
import type {
  AISettings,
  DeckSpec,
  ImageRef,
  LayoutId,
  PageSpec,
  Project
} from '@shared/types'
import type { ToastMessage } from '../App'
import { LAYOUT_LIST, LAYOUTS, isLayoutId } from '@shared/layouts'
import { SlideView } from '../components/SlideView'
import { applyInstruction, generateDeck } from '../lib/ai'

interface Props {
  project: Project
  setProject: (project: Project) => void
  settings: AISettings | null
  setBusy: (value: string | null) => void
  showToast: (kind: ToastMessage['kind'], text: string) => void
  onBack: () => void
  onNext: () => void
}

const QUICK_INSTRUCTIONS = ['文字更精简', '换一种版式', '突出关键数据', '标题更口语化']

export default function PreviewStep(props: Props) {
  const { project, setProject, settings, setBusy, showToast, onBack, onNext } = props
  const [currentIndex, setCurrentIndex] = useState(0)
  const [instruction, setInstruction] = useState('')
  const [scope, setScope] = useState<'page' | 'all'>('page')
  const [history, setHistory] = useState<DeckSpec[]>([])
  const hasKey = Boolean(settings?.hasKey)

  const deck = project.deck
  const slides = deck?.slides ?? []
  const safeIndex = slides.length === 0 ? 0 : Math.min(currentIndex, slides.length - 1)
  const current: PageSpec | null = slides[safeIndex] ?? null

  const imageOptions = project.materials.flatMap((material) => {
    if (material.kind === 'image') {
      return [{ value: `${material.id}::`, label: `图片：${material.name}` }]
    }
    return (material.pages ?? [])
      .filter((page) => page.thumbPath)
      .map((page) => ({
        value: `${material.id}::${page.index}`,
        label: `PDF：${material.name} 第 ${page.index} 页`
      }))
  })

  const updateCurrent = (patch: Partial<PageSpec>) => {
    if (!deck || !current) return
    setProject({
      ...project,
      deck: {
        slides: deck.slides.map((slide, index) =>
          index === safeIndex ? { ...slide, ...patch } : slide
        )
      }
    })
  }

  const changeLayout = (value: string) => {
    if (!isLayoutId(value) || !current) return
    const layout: LayoutId = value
    updateCurrent({
      layout,
      image: LAYOUTS[layout].usesImage ? current.image : null
    })
  }

  const changeImage = (value: string) => {
    if (!current) return
    if (!value) {
      updateCurrent({ image: null })
      return
    }
    const [materialId, page] = value.split('::')
    const image: ImageRef = {
      materialId,
      page: page ? Number(page) : undefined,
      fit: current.image?.fit ?? 'cover'
    }
    updateCurrent({ image })
  }

  const imageValue = current?.image
    ? `${current.image.materialId}::${current.image.page ?? ''}`
    : ''

  const runInstruction = async () => {
    const text = instruction.trim()
    if (!text || !deck || !current) return
    const ids = scope === 'page' ? [current.id] : deck.slides.map((slide) => slide.id)
    setBusy('正在应用修改…')
    try {
      const next = await applyInstruction(project, ids, text, hasKey)
      setHistory((prev) => [...prev, deck])
      setProject({ ...project, deck: { slides: next } })
      setInstruction('')
      showToast('success', '已应用修改')
    } catch (error) {
      showToast('error', `修改失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const undo = () => {
    if (history.length === 0) return
    const last = history[history.length - 1]
    setHistory(history.slice(0, -1))
    setProject({ ...project, deck: last })
    showToast('info', '已撤销上一次修改')
  }

  const regenerate = async () => {
    if (!window.confirm('重新生成会覆盖当前页面与修改，确定继续？')) return
    setBusy('正在重新生成页面…')
    try {
      const next = await generateDeck(project, hasKey)
      if (deck) setHistory((prev) => [...prev, deck])
      setProject({ ...project, deck: { slides: next } })
      setCurrentIndex(0)
      showToast('success', `已重新生成 ${next.length} 页`)
    } catch (error) {
      showToast('error', `生成页面失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  if (!deck || slides.length === 0 || !current) {
    return (
      <div className="step">
        <header className="step-head">
          <div>
            <h1>预览与修改</h1>
            <p>还没有生成页面。</p>
          </div>
        </header>
        <div className="empty-state large">
          <p>请先在大纲页生成 PPT 页面。</p>
          <div className="empty-actions">
            <button className="btn btn-ghost" onClick={onBack}>
              返回大纲
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="step preview-step">
      <header className="step-head">
        <div>
          <h1>预览与修改</h1>
          <p>可以直接改表单，也可以用自然语言指令让 AI 调整。</p>
        </div>
        <div className="preview-nav">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setCurrentIndex(Math.max(0, safeIndex - 1))}
            disabled={safeIndex === 0}
          >
            上一页
          </button>
          <span className="page-indicator">
            {safeIndex + 1} / {slides.length}
          </span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setCurrentIndex(Math.min(slides.length - 1, safeIndex + 1))}
            disabled={safeIndex === slides.length - 1}
          >
            下一页
          </button>
          <select className="select compact" value={current.layout} onChange={(event) => changeLayout(event.target.value)}>
            {LAYOUT_LIST.map((layout) => (
              <option key={layout.id} value={layout.id}>
                {layout.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="preview-grid">
        <aside className="preview-list">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              className={`preview-list-item ${index === safeIndex ? 'active' : ''}`}
              onClick={() => setCurrentIndex(index)}
            >
              <span className="preview-list-index">{index + 1}</span>
              <span className="preview-list-title">{slide.title || '未命名页面'}</span>
            </button>
          ))}
        </aside>

        <section className="preview-main">
          <div className="preview-canvas">
            <div
              className="preview-frame"
              style={{ aspectRatio: `${project.theme.slideW} / ${project.theme.slideH}` }}
            >
              <SlideView
                page={current}
                theme={project.theme}
                projectId={project.id}
                materials={project.materials}
              />
            </div>
          </div>
          <div className="preview-thumbs">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                className={`preview-thumb ${index === safeIndex ? 'active' : ''}`}
                onClick={() => setCurrentIndex(index)}
              >
                <SlideView
                  page={slide}
                  theme={project.theme}
                  projectId={project.id}
                  materials={project.materials}
                />
                <span>{index + 1}</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="inspector">
          <div className="inspector-scroll">
            <h2>本页内容</h2>
            <label className="field">
              <span>标题</span>
              <input
                className="input"
                value={current.title}
                onChange={(event) => updateCurrent({ title: event.target.value })}
              />
            </label>
            <label className="field">
              <span>副标题</span>
              <input
                className="input"
                value={current.subtitle ?? ''}
                onChange={(event) => updateCurrent({ subtitle: event.target.value })}
              />
            </label>
            <label className="field">
              <span>要点（每行一条）</span>
              <textarea
                className="textarea"
                rows={5}
                value={(current.bullets ?? []).join('\n')}
                onChange={(event) => updateCurrent({ bullets: event.target.value.split('\n') })}
              />
            </label>
            <label className="field">
              <span>引用</span>
              <input
                className="input"
                value={current.quote ?? ''}
                onChange={(event) => updateCurrent({ quote: event.target.value })}
              />
            </label>
            <label className="field">
              <span>讲稿</span>
              <textarea
                className="textarea"
                rows={3}
                value={current.notes}
                onChange={(event) => updateCurrent({ notes: event.target.value })}
              />
            </label>

            <div className="form-row">
              <label className="field">
                <span>版式</span>
                <select
                  className="select"
                  value={current.layout}
                  onChange={(event) => changeLayout(event.target.value)}
                >
                  {LAYOUT_LIST.map((layout) => (
                    <option key={layout.id} value={layout.id}>
                      {layout.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>配图</span>
                <select className="select" value={imageValue} onChange={(event) => changeImage(event.target.value)}>
                  <option value="">无配图</option>
                  {imageOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {current.image && (
              <label className="field">
                <span>图片填充</span>
                <select
                  className="select"
                  value={current.image.fit ?? 'cover'}
                  onChange={(event) =>
                    updateCurrent({
                      image: {
                        ...current.image!,
                        fit: event.target.value === 'contain' ? 'contain' : 'cover'
                      }
                    })
                  }
                >
                  <option value="cover">裁剪填满</option>
                  <option value="contain">完整显示</option>
                </select>
              </label>
            )}

            <div className="divider" />

            <h2>指令修改</h2>
            <div className="scope-row">
              <button
                className={`chip ${scope === 'page' ? 'active' : ''}`}
                onClick={() => setScope('page')}
              >
                当前页
              </button>
              <button
                className={`chip ${scope === 'all' ? 'active' : ''}`}
                onClick={() => setScope('all')}
              >
                全部页
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={undo}
                disabled={history.length === 0}
              >
                撤销
              </button>
            </div>
            <textarea
              className="textarea"
              rows={3}
              placeholder="例如：文字再精简一些，突出图片"
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
            />
            <div className="chip-row">
              {QUICK_INSTRUCTIONS.map((text) => (
                <button key={text} className="chip" onClick={() => setInstruction(text)}>
                  {text}
                </button>
              ))}
            </div>
            <button
              className="btn btn-primary full"
              onClick={runInstruction}
              disabled={!instruction.trim()}
            >
              执行修改
            </button>
            <button className="btn btn-ghost full" onClick={regenerate}>
              重新生成全部页面
            </button>
          </div>
        </aside>
      </div>

      <footer className="step-footer">
        <button className="btn btn-ghost" onClick={onBack}>
          上一步
        </button>
        <button className="btn btn-primary" onClick={onNext}>
          去导出
        </button>
      </footer>
    </div>
  )
}
