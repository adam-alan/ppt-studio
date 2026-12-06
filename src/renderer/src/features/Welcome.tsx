import { useEffect, useState } from 'react'
import type { ProjectSummary } from '@shared/types'
import type { ToastMessage } from '../App'

interface Props {
  onCreate: (name: string) => Promise<void>
  onOpen: (id: string) => Promise<void>
  onOpenSettings: () => void
  showToast: (kind: ToastMessage['kind'], text: string) => void
}

export default function Welcome({ onCreate, onOpen, onOpenSettings, showToast }: Props) {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)

  const refresh = () => {
    window.api.projects
      .list()
      .then(setProjects)
      .catch((error: Error) => showToast('error', `读取项目失败：${error.message}`))
      .finally(() => setLoading(false))
  }

  useEffect(refresh, [])

  const remove = async (summary: ProjectSummary) => {
    if (!window.confirm(`确定删除项目「${summary.name}」？项目和素材会被永久删除。`)) return
    try {
      await window.api.projects.remove(summary.id)
      refresh()
      showToast('success', '项目已删除')
    } catch (error) {
      showToast('error', `删除失败：${(error as Error).message}`)
    }
  }

  return (
    <div className="welcome">
      <header className="welcome-head">
        <div className="brand">
          <span className="brand-mark">P</span>
          <div>
            <div className="brand-name">PPT Studio</div>
            <div className="brand-sub">从素材到大纲，再到可交付的演示文稿</div>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={onOpenSettings}>
          接口设置
        </button>
      </header>

      <section className="welcome-hero">
        <h1>把图片、PDF 和想法，整理成一份完整的 PPT</h1>
        <p>
          导入素材后先生成逐页大纲，确认结构再生成页面。支持预览后逐页修改，最后导出
          .pptx。
        </p>
        <div className="create-row">
          <input
            className="input"
            placeholder="给这次演示起个名字，例如：Q2 业务复盘"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !loading) onCreate(name)
            }}
          />
          <button className="btn btn-primary" onClick={() => onCreate(name)}>
            新建演示文稿
          </button>
        </div>
      </section>

      <section className="welcome-list">
        <div className="section-title">
          <h2>最近项目</h2>
          <span>{projects.length} 个</span>
        </div>
        {loading ? (
          <div className="empty-state">正在读取…</div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            还没有项目。输入名称后点击「新建演示文稿」，先导入素材再生成大纲。
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((item) => (
              <div className="project-card" key={item.id}>
                <div className="project-cover">
                  <span>{item.slideCount}</span>
                  <small>页</small>
                </div>
                <div className="project-info">
                  <h3>{item.name}</h3>
                  <p>
                    {item.materialCount} 个素材 · {item.themeName}
                  </p>
                  <p className="muted">
                    {new Date(item.updatedAt).toLocaleString('zh-CN', {
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                  <div className="project-actions">
                    <button className="btn btn-primary btn-sm" onClick={() => onOpen(item.id)}>
                      打开
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => remove(item)}>
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="welcome-foot">
        <span>数据保存在本机，不会上传到除所选 AI 接口以外的服务。</span>
        <span>Windows / macOS</span>
      </footer>
    </div>
  )
}
