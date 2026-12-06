import { useState } from 'react'
import type { AISettings, Material, Project } from '@shared/types'
import type { ToastMessage } from '../App'
import { parsePdf } from '../lib/pdf'
import { generateOutline } from '../lib/ai'
import { useAssetUrl } from '../hooks/useAssetUrl'

interface Props {
  project: Project
  setProject: (project: Project) => void
  settings: AISettings | null
  setBusy: (value: string | null) => void
  showToast: (kind: ToastMessage['kind'], text: string) => void
  onOpenSettings: () => void
  onNext: () => void
}

function base64ToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

function fileSize(size?: number): string {
  if (!size) return ''
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function MaterialThumb({ projectId, material }: { projectId: string; material: Material }) {
  const thumbPath =
    material.kind === 'pdf'
      ? material.pages?.find((page) => page.thumbPath)?.thumbPath
      : material.assetPath
  const url = useAssetUrl(projectId, thumbPath)

  if (!url) {
    return (
      <div className="material-thumb placeholder">
        <span>{material.kind === 'pdf' ? 'PDF' : '图片'}</span>
      </div>
    )
  }
  return <img className="material-thumb" src={url} alt="" draggable={false} />
}

export default function MaterialsStep(props: Props) {
  const { project, setProject, settings, setBusy, showToast, onOpenSettings, onNext } = props
  const [picking, setPicking] = useState(false)
  const hasKey = Boolean(settings?.hasKey)
  const canGenerate =
    project.materials.length > 0 || project.description.trim().length > 0

  const addMaterials = async () => {
    if (picking) return
    setPicking(true)
    setBusy('正在选择素材…')
    try {
      const picked = await window.api.files.pickMaterials(project.id)
      if (picked.length > 0) {
        const added: Material[] = []
        for (const file of picked) {
          if (file.kind === 'image') {
            added.push({
              id: file.id,
              kind: 'image',
              name: file.name,
              assetPath: file.assetPath,
              size: file.size
            })
            continue
          }
          try {
            setBusy(`正在解析 PDF：${file.name}`)
            const dataUrl = await window.api.files.readAsset(project.id, file.assetPath)
            const parsed = await parsePdf(project.id, base64ToBytes(dataUrl), setBusy)
            added.push({
              id: file.id,
              kind: 'pdf',
              name: file.name,
              assetPath: file.assetPath,
              size: file.size,
              pageCount: parsed.pageCount,
              pages: parsed.pages,
              extractedText: parsed.extractedText
            })
          } catch (error) {
            showToast('error', `PDF 解析失败：${file.name}`)
          }
        }
        if (added.length > 0) {
          setProject({ ...project, materials: [...project.materials, ...added] })
          showToast('success', `已添加 ${added.length} 个素材`)
        }
      }
    } catch (error) {
      showToast('error', `添加素材失败：${(error as Error).message}`)
    } finally {
      setPicking(false)
      setBusy(null)
    }
  }

  const removeMaterial = (materialId: string) => {
    const outline = project.outline.map((slide) =>
      slide.imageRefs.some((ref) => ref.materialId === materialId)
        ? { ...slide, imageRefs: slide.imageRefs.filter((ref) => ref.materialId !== materialId) }
        : slide
    )
    const deck = project.deck
      ? {
          slides: project.deck.slides.map((page) =>
            page.image?.materialId === materialId ? { ...page, image: null } : page
          )
        }
      : null
    setProject({
      ...project,
      materials: project.materials.filter((material) => material.id !== materialId),
      outline,
      deck
    })
  }

  const generate = async () => {
    if (!canGenerate) {
      showToast('info', '请先添加素材或填写描述')
      return
    }
    setBusy('正在生成大纲…')
    try {
      const outline = await generateOutline(project, hasKey)
      setProject({ ...project, outline })
      showToast('success', `已生成 ${outline.length} 页大纲`)
      onNext()
    } catch (error) {
      showToast('error', `生成大纲失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="step materials-step">
      <header className="step-head">
        <div>
          <h1>素材与描述</h1>
          <p>导入图片或 PDF，补充本次演示的目标，AI 会先给出逐页大纲。</p>
        </div>
        <span className={`mode-badge ${hasKey ? 'ok' : 'demo'}`}>
          {hasKey ? 'AI 已连接' : '演示模式'}
        </span>
      </header>

      {!hasKey && (
        <div className="notice">
          <div>
            当前为<strong>演示模式</strong>：使用本地规则生成大纲与页面，便于先走通流程。
            配置 OpenAI 兼容接口后可获得真实 AI 结果。
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
            去配置接口
          </button>
        </div>
      )}

      <div className="step-scroll">
        <section className="panel">
          <div className="panel-head">
            <h2>演示目标与描述</h2>
            <span className="muted">可选，但写得越清楚，大纲越贴近预期</span>
          </div>
          <textarea
            className="textarea"
            rows={4}
            placeholder="例如：面向管理层的 Q2 业务复盘，重点讲增长、留存和下一步投入计划。"
            value={project.description}
            onChange={(event) => setProject({ ...project, description: event.target.value })}
          />
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>素材</h2>
            <div className="panel-actions">
              <span className="muted">{project.materials.length} 个</span>
              <button className="btn btn-primary btn-sm" onClick={addMaterials} disabled={picking}>
                添加素材
              </button>
            </div>
          </div>

          {project.materials.length === 0 ? (
            <div className="empty-state">
              还没有素材。支持 PNG / JPG / WEBP 图片和 PDF 文件，可一次多选。
            </div>
          ) : (
            <div className="material-grid">
              {project.materials.map((material) => (
                <article className="material-card" key={material.id}>
                  <MaterialThumb projectId={project.id} material={material} />
                  <div className="material-info">
                    <div className="material-name" title={material.name}>
                      {material.name}
                    </div>
                    <div className="material-meta">
                      {material.kind === 'pdf' ? `PDF · ${material.pageCount ?? 0} 页` : '图片'}
                      {material.size ? ` · ${fileSize(material.size)}` : ''}
                    </div>
                  </div>
                  <button
                    className="icon-btn danger"
                    title="移除素材"
                    onClick={() => removeMaterial(material.id)}
                  >
                    ×
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="step-footer">
        <span className="muted">
          {canGenerate ? '素材就绪，可以生成大纲' : '添加素材或填写描述后即可生成大纲'}
        </span>
        <button className="btn btn-primary" onClick={generate} disabled={!canGenerate}>
          生成大纲
        </button>
      </footer>
    </div>
  )
}
