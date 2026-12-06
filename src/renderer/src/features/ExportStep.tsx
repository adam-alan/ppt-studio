import type { Project } from '@shared/types'
import type { ToastMessage } from '../App'
import { DEFAULT_THEMES, cloneTheme } from '@shared/theme'
import { exportPptx } from '../lib/exportPptx'

interface Props {
  project: Project
  setProject: (project: Project) => void
  setBusy: (value: string | null) => void
  showToast: (kind: ToastMessage['kind'], text: string) => void
  onBack: () => void
  onImportTemplate: () => Promise<void>
  hasKey: boolean
}

export default function ExportStep(props: Props) {
  const { project, setProject, setBusy, showToast, onBack, onImportTemplate, hasKey } = props
  const themes = [...DEFAULT_THEMES]
  if (project.theme.source === 'pptx' && !themes.some((theme) => theme.name === project.theme.name)) {
    themes.push(project.theme)
  }
  const themeKey = `${project.theme.source}::${project.theme.name}`

  const exportFile = async () => {
    setBusy('正在生成 .pptx…')
    try {
      const result = await exportPptx(project)
      if (result.saved) {
        showToast('success', `已导出：${result.path ?? ''}`)
      }
    } catch (error) {
      showToast('error', `导出失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="step export-step">
      <header className="step-head">
        <div>
          <h1>选择主题并导出</h1>
          <p>主题会同时影响预览与导出的配色、字体与画布比例。</p>
        </div>
        <span className={`mode-badge ${hasKey ? 'ok' : 'demo'}`}>
          {hasKey ? 'AI 已连接' : '演示模式'}
        </span>
      </header>

      <div className="step-scroll">
        <section className="panel">
          <div className="panel-head">
            <h2>主题</h2>
            <div className="panel-actions">
              <button className="btn btn-ghost btn-sm" onClick={onImportTemplate}>
                导入 .pptx 模板
              </button>
            </div>
          </div>
          <div className="theme-grid">
            {themes.map((theme) => {
              const key = `${theme.source}::${theme.name}`
              return (
                <button
                  key={key}
                  className={`theme-card ${key === themeKey ? 'active' : ''}`}
                  onClick={() => setProject({ ...project, theme: cloneTheme(theme) })}
                >
                  <div className="theme-preview" style={{ background: theme.colors.bg }}>
                    <span className="theme-bar" style={{ background: theme.colors.accent }} />
                    <span className="theme-title" style={{ color: theme.colors.text }}>
                      标题示例
                    </span>
                    <span className="theme-line" style={{ background: theme.colors.muted }} />
                    <span className="theme-line short" style={{ background: theme.colors.muted }} />
                  </div>
                  <div className="theme-meta">
                    <strong>{theme.name}</strong>
                    <span>
                      {theme.source === 'pptx' ? '导入模板' : '内置'} · {theme.slideW}×{theme.slideH}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>导出摘要</h2>
          </div>
          <div className="summary-card">
            <div className="summary-item">
              <span>页面</span>
              <strong>{project.deck?.slides.length ?? 0} 页</strong>
            </div>
            <div className="summary-item">
              <span>素材</span>
              <strong>{project.materials.length} 个</strong>
            </div>
            <div className="summary-item">
              <span>画布</span>
              <strong>
                {project.theme.slideW} × {project.theme.slideH} pt
              </strong>
            </div>
            <div className="summary-item">
              <span>中文字体</span>
              <strong>{project.theme.fonts.eastAsian}</strong>
            </div>
            <div className="summary-item">
              <span>主色 / 辅色</span>
              <div className="swatches">
                <span style={{ background: project.theme.colors.accent }} />
                <span style={{ background: project.theme.colors.accent2 }} />
              </div>
            </div>
          </div>
          <p className="hint">
            导出的 .pptx 使用当前主题的字体名；在缺少该字体的电脑上打开时，Office
            可能自动替换字体，排版会有细微差异。macOS 安装包需在 macOS 环境构建。
          </p>
        </section>
      </div>

      <footer className="step-footer">
        <button className="btn btn-ghost" onClick={onBack}>
          上一步
        </button>
        <button
          className="btn btn-primary"
          onClick={exportFile}
          disabled={!project.deck || project.deck.slides.length === 0}
        >
          导出 .pptx
        </button>
      </footer>
    </div>
  )
}
