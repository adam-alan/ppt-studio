import type { AISettings, Project } from '@shared/types'
import type { ToastMessage } from '../App'
import MaterialsStep from './MaterialsStep'
import OutlineStep from './OutlineStep'
import PreviewStep from './PreviewStep'
import ExportStep from './ExportStep'
import { DEFAULT_THEMES, cloneTheme } from '@shared/theme'

export type Step = 'materials' | 'outline' | 'preview' | 'export'

interface Props {
  project: Project
  setProject: (project: Project) => void
  step: Step
  setStep: (step: Step) => void
  settings: AISettings | null
  saveState: 'saved' | 'saving'
  onOpenSettings: () => void
  onBack: () => void
  setBusy: (value: string | null) => void
  showToast: (kind: ToastMessage['kind'], text: string) => void
}

const STEPS: Array<{ id: Step; label: string }> = [
  { id: 'materials', label: '素材' },
  { id: 'outline', label: '大纲' },
  { id: 'preview', label: '预览与修改' },
  { id: 'export', label: '导出' }
]

export default function Workspace(props: Props) {
  const {
    project,
    setProject,
    step,
    setStep,
    settings,
    saveState,
    onOpenSettings,
    onBack,
    setBusy,
    showToast
  } = props
  const hasKey = Boolean(settings?.hasKey)

  const themes = [...DEFAULT_THEMES]
  if (project.theme.source === 'pptx' && !themes.some((item) => item.name === project.theme.name)) {
    themes.push(project.theme)
  }
  const themeValue = `${project.theme.source}::${project.theme.name}`

  const changeTheme = (value: string) => {
    const theme = themes.find((item) => `${item.source}::${item.name}` === value)
    if (theme) setProject({ ...project, theme: cloneTheme(theme) })
  }

  const importTemplate = async () => {
    setBusy('正在读取模板主题…')
    try {
      const theme = await window.api.template.pick()
      if (theme) {
        setProject({ ...project, theme })
        showToast('success', `已应用模板主题：${theme.name}`)
      }
    } catch (error) {
      showToast('error', `模板解析失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const stepMeta = (id: Step): string => {
    if (id === 'materials') return `${project.materials.length} 个素材`
    if (id === 'outline') return project.outline.length ? `${project.outline.length} 页` : '待生成'
    if (id === 'preview') return project.deck ? `${project.deck.slides.length} 页` : '待生成'
    return project.deck ? 'PPTX' : '待生成'
  }

  return (
    <div className="workspace">
      <aside className="rail">
        <div className="rail-brand">
          <span className="brand-mark small">P</span>
          <div>
            <div className="rail-title">PPT Studio</div>
            <div className="rail-sub">素材驱动生成</div>
          </div>
        </div>

        <nav className="rail-steps">
          {STEPS.map((item, index) => (
            <button
              key={item.id}
              className={`rail-step ${step === item.id ? 'active' : ''}`}
              onClick={() => setStep(item.id)}
            >
              <span className="rail-index">{index + 1}</span>
              <span className="rail-label">{item.label}</span>
              <span className="rail-meta">{stepMeta(item.id)}</span>
            </button>
          ))}
        </nav>

        <div className="rail-tip">
          <div className="rail-tip-title">当前模板</div>
          <div className="rail-theme">{project.theme.name}</div>
          <div className="rail-tip-sub">
            {project.theme.slideW} × {project.theme.slideH} pt
          </div>
        </div>

        <div className="rail-foot">
          <button className="rail-action" onClick={onOpenSettings}>
            接口设置
            <span className={`status-dot ${hasKey ? 'ok' : ''}`} />
          </button>
          <button className="rail-action" onClick={onBack}>
            返回项目列表
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <input
              className="project-name"
              value={project.name}
              onChange={(event) => setProject({ ...project, name: event.target.value })}
              aria-label="项目名称"
            />
            <span className={`save-state ${saveState}`}>
              <span className="status-dot" />
              {saveState === 'saving' ? '保存中…' : '已保存'}
            </span>
          </div>
          <div className="topbar-right">
            <span className={`mode-badge ${hasKey ? 'ok' : 'demo'}`}>
              {hasKey ? 'AI 已连接' : '演示模式'}
            </span>
            <select className="select compact" value={themeValue} onChange={(event) => changeTheme(event.target.value)}>
              {themes.map((theme) => (
                <option key={`${theme.source}::${theme.name}`} value={`${theme.source}::${theme.name}`}>
                  主题：{theme.name}
                </option>
              ))}
            </select>
            <button className="btn btn-ghost btn-sm" onClick={importTemplate}>
              导入 .pptx 模板
            </button>
            <button className="icon-btn" onClick={onOpenSettings} title="接口设置">
              ⚙
            </button>
          </div>
        </header>

        <div className="content">
          {step === 'materials' && (
            <MaterialsStep
              project={project}
              setProject={setProject}
              settings={settings}
              setBusy={setBusy}
              showToast={showToast}
              onOpenSettings={onOpenSettings}
              onNext={() => setStep('outline')}
            />
          )}
          {step === 'outline' && (
            <OutlineStep
              project={project}
              setProject={setProject}
              settings={settings}
              setBusy={setBusy}
              showToast={showToast}
              onBack={() => setStep('materials')}
              onNext={() => setStep('preview')}
            />
          )}
          {step === 'preview' && (
            <PreviewStep
              project={project}
              setProject={setProject}
              settings={settings}
              setBusy={setBusy}
              showToast={showToast}
              onBack={() => setStep('outline')}
              onNext={() => setStep('export')}
            />
          )}
          {step === 'export' && (
            <ExportStep
              project={project}
              setProject={setProject}
              setBusy={setBusy}
              showToast={showToast}
              onBack={() => setStep('preview')}
              onImportTemplate={importTemplate}
              hasKey={hasKey}
            />
          )}
        </div>
      </div>
    </div>
  )
}
