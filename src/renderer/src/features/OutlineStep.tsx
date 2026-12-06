import { useEffect, useState } from 'react'
import type { AISettings, ImageRef, OutlineSlide, Project } from '@shared/types'
import type { ToastMessage } from '../App'
import { LAYOUT_LIST, isLayoutId } from '@shared/layouts'
import { generateDeck, generateOutline } from '../lib/ai'
import { uid } from '../lib/id'
import { useAssetUrl } from '../hooks/useAssetUrl'

interface Props {
  project: Project
  setProject: (project: Project) => void
  settings: AISettings | null
  setBusy: (value: string | null) => void
  showToast: (kind: ToastMessage['kind'], text: string) => void
  onBack: () => void
  onNext: () => void
}

interface ImageCandidate {
  key: string
  materialId: string
  page?: number
  label: string
  path: string
}

function CandidateChip(props: {
  projectId: string
  candidate: ImageCandidate
  active: boolean
  onClick: () => void
}) {
  const { projectId, candidate, active, onClick } = props
  const url = useAssetUrl(projectId, candidate.path)
  return (
    <button
      className={`image-chip ${active ? 'active' : ''}`}
      title={candidate.label}
      onClick={onClick}
    >
      {url ? <img src={url} alt="" draggable={false} /> : <span className="image-chip-empty" />}
      <span className="image-chip-label">{candidate.label}</span>
    </button>
  )
}

function candidatesOf(project: Project): ImageCandidate[] {
  const list: ImageCandidate[] = []
  for (const material of project.materials) {
    if (material.kind === 'image' && material.assetPath) {
      list.push({
        key: material.id,
        materialId: material.id,
        label: material.name,
        path: material.assetPath
      })
    }
    if (material.kind === 'pdf') {
      for (const page of material.pages ?? []) {
        if (!page.thumbPath) continue
        list.push({
          key: `${material.id}:${page.index}`,
          materialId: material.id,
          page: page.index,
          label: `${material.name} 第 ${page.index} 页`,
          path: page.thumbPath
        })
      }
    }
  }
  return list
}

export default function OutlineStep(props: Props) {
  const { project, setProject, settings, setBusy, showToast, onBack, onNext } = props
  const [selectedId, setSelectedId] = useState<string | null>(project.outline[0]?.id ?? null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const hasKey = Boolean(settings?.hasKey)

  useEffect(() => {
    if (project.outline.length === 0) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !project.outline.some((slide) => slide.id === selectedId)) {
      setSelectedId(project.outline[0].id)
    }
  }, [project.outline, selectedId])

  const current = project.outline.find((slide) => slide.id === selectedId) ?? null
  const currentIndex = project.outline.findIndex((slide) => slide.id === selectedId)

  const updateSlide = (id: string, patch: Partial<OutlineSlide>) => {
    setProject({
      ...project,
      outline: project.outline.map((slide) =>
        slide.id === id ? { ...slide, ...patch } : slide
      )
    })
  }

  const reorder = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return
    const next = [...project.outline]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setProject({
      ...project,
      outline: next.map((slide, index) => ({ ...slide, order: index }))
    })
  }

  const addSlide = () => {
    const slide: OutlineSlide = {
      id: uid(),
      title: '新页面',
      points: [''],
      speakerNotes: '',
      intent: '',
      imageRefs: [],
      order: project.outline.length
    }
    setProject({ ...project, outline: [...project.outline, slide] })
    setSelectedId(slide.id)
  }

  const removeSlide = (id: string) => {
    const next = project.outline.filter((slide) => slide.id !== id)
    setProject({
      ...project,
      outline: next.map((slide, index) => ({ ...slide, order: index }))
    })
    if (selectedId === id) setSelectedId(next[0]?.id ?? null)
  }

  const updatePoint = (index: number, value: string) => {
    if (!current) return
    const points = [...current.points]
    points[index] = value
    updateSlide(current.id, { points })
  }

  const addPoint = () => {
    if (!current) return
    updateSlide(current.id, { points: [...current.points, ''] })
  }

  const removePoint = (index: number) => {
    if (!current) return
    updateSlide(current.id, { points: current.points.filter((_, item) => item !== index) })
  }

  const toggleImage = (candidate: ImageCandidate) => {
    if (!current) return
    const exists = current.imageRefs.some(
      (ref) => ref.materialId === candidate.materialId && ref.page === candidate.page
    )
    let imageRefs: ImageRef[]
    if (exists) {
      imageRefs = current.imageRefs.filter(
        (ref) => !(ref.materialId === candidate.materialId && ref.page === candidate.page)
      )
    } else {
      if (current.imageRefs.length >= 2) {
        showToast('info', '每页最多选择 2 张配图')
        return
      }
      imageRefs = [
        ...current.imageRefs,
        { materialId: candidate.materialId, page: candidate.page, fit: 'cover' }
      ]
    }
    updateSlide(current.id, { imageRefs })
  }

  const regenerateOutline = async () => {
    if (!window.confirm('重新生成会覆盖当前大纲的修改，确定继续？')) return
    setBusy('正在重新生成大纲…')
    try {
      const outline = await generateOutline(project, hasKey)
      setProject({ ...project, outline })
      setSelectedId(outline[0]?.id ?? null)
      showToast('success', `已重新生成 ${outline.length} 页大纲`)
    } catch (error) {
      showToast('error', `生成大纲失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const generatePages = async () => {
    if (project.outline.length === 0) {
      showToast('info', '请先生成或添加大纲页面')
      return
    }
    setBusy('正在生成 PPT 页面…')
    try {
      const slides = await generateDeck(project, hasKey)
      setProject({ ...project, deck: { slides } })
      showToast('success', `已生成 ${slides.length} 页`)
      onNext()
    } catch (error) {
      showToast('error', `生成页面失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const candidateList = candidatesOf(project)

  return (
    <div className="step outline-step-wrap">
      <header className="step-head">
        <div>
          <h1>大纲确认</h1>
          <p>先确认结构与每页要点，再生成页面。可拖拽调整顺序。</p>
        </div>
        <span className="muted">{project.outline.length} 页</span>
      </header>

      {project.outline.length === 0 ? (
        <div className="empty-state large">
          <p>还没有大纲。</p>
          <div className="empty-actions">
            <button className="btn btn-ghost" onClick={onBack}>
              返回补素材
            </button>
            <button className="btn btn-primary" onClick={regenerateOutline}>
              生成大纲
            </button>
          </div>
        </div>
      ) : (
        <div className="outline-step">
          <aside className="outline-list">
            <div className="outline-list-scroll">
              {project.outline.map((slide, index) => (
                <div
                  key={slide.id}
                  className={`outline-item ${slide.id === selectedId ? 'active' : ''} ${
                    overIndex === index ? 'drag-over' : ''
                  }`}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setOverIndex(index)
                  }}
                  onDragLeave={() => setOverIndex(null)}
                  onDrop={(event) => {
                    event.preventDefault()
                    if (dragIndex != null) reorder(dragIndex, index)
                    setDragIndex(null)
                    setOverIndex(null)
                  }}
                  onDragEnd={() => {
                    setDragIndex(null)
                    setOverIndex(null)
                  }}
                  onClick={() => setSelectedId(slide.id)}
                >
                  <span className="outline-index">{index + 1}</span>
                  <div className="outline-item-body">
                    <div className="outline-item-title">{slide.title || '未命名页面'}</div>
                    <div className="outline-item-meta">
                      {slide.points.filter(Boolean).length} 条要点
                      {slide.imageRefs.length > 0 ? ` · ${slide.imageRefs.length} 图` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="outline-list-actions">
              <button className="btn btn-ghost btn-sm" onClick={addSlide}>
                新增一页
              </button>
              <button
                className="btn btn-ghost btn-sm danger"
                onClick={() => {
                  if (!current) return
                  if (!window.confirm(`确定删除「${current.title || '未命名页面'}」？`)) return
                  removeSlide(current.id)
                }}
                disabled={!current}
              >
                删除本页
              </button>
            </div>
          </aside>

          <section className="outline-form">
            {current ? (
              <>
                <div className="form-row">
                  <label className="field">
                    <span>页面标题</span>
                    <input
                      className="input"
                      value={current.title}
                      onChange={(event) => updateSlide(current.id, { title: event.target.value })}
                    />
                  </label>
                  <label className="field narrow">
                    <span>建议版式</span>
                    <select
                      className="select"
                      value={current.layoutHint ?? ''}
                      onChange={(event) =>
                        updateSlide(current.id, {
                          layoutHint: isLayoutId(event.target.value)
                            ? event.target.value
                            : undefined
                        })
                      }
                    >
                      <option value="">自动选择</option>
                      {LAYOUT_LIST.map((layout) => (
                        <option key={layout.id} value={layout.id}>
                          {layout.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="field">
                  <span>本页要点</span>
                  <div className="point-list">
                    {current.points.map((point, index) => (
                      <div className="point-row" key={index}>
                        <input
                          className="input"
                          value={point}
                          placeholder={`要点 ${index + 1}`}
                          onChange={(event) => updatePoint(index, event.target.value)}
                        />
                        <button
                          className="icon-btn danger"
                          title="删除要点"
                          onClick={() => removePoint(index)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <button className="btn btn-ghost btn-sm" onClick={addPoint}>
                      + 添加要点
                    </button>
                  </div>
                </div>

                <div className="form-row">
                  <label className="field">
                    <span>本页目的</span>
                    <input
                      className="input"
                      value={current.intent}
                      placeholder="例如：建立上下文 / 给出判断"
                      onChange={(event) => updateSlide(current.id, { intent: event.target.value })}
                    />
                  </label>
                </div>

                <label className="field">
                  <span>演讲讲稿</span>
                  <textarea
                    className="textarea"
                    rows={4}
                    value={current.speakerNotes}
                    onChange={(event) =>
                      updateSlide(current.id, { speakerNotes: event.target.value })
                    }
                  />
                </label>

                <div className="field">
                  <span>配图（最多 2 张）</span>
                  {candidateList.length === 0 ? (
                    <div className="hint">还没有可用的图片或 PDF 页面，可返回素材页补充。</div>
                  ) : (
                    <div className="image-chip-grid">
                      {candidateList.map((candidate) => (
                        <CandidateChip
                          key={candidate.key}
                          projectId={project.id}
                          candidate={candidate}
                          active={current.imageRefs.some(
                            (ref) =>
                              ref.materialId === candidate.materialId &&
                              ref.page === candidate.page
                          )}
                          onClick={() => toggleImage(candidate)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="hint">
                  当前第 {currentIndex + 1} / {project.outline.length} 页 · 文字尽量精简，细节放到讲稿。
                </div>
              </>
            ) : (
              <div className="empty-state">从左侧选择一页开始编辑。</div>
            )}
          </section>
        </div>
      )}

      <footer className="step-footer">
        <div className="footer-left">
          <button className="btn btn-ghost" onClick={onBack}>
            上一步
          </button>
          <button className="btn btn-ghost" onClick={regenerateOutline}>
            重新生成大纲
          </button>
        </div>
        <button
          className="btn btn-primary"
          onClick={generatePages}
          disabled={project.outline.length === 0}
        >
          生成 PPT 页面
        </button>
      </footer>
    </div>
  )
}
