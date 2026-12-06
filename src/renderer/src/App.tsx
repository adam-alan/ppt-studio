import { useCallback, useEffect, useRef, useState } from 'react'
import type { AISettings, Project } from '@shared/types'
import Welcome from './features/Welcome'
import Workspace, { type Step } from './features/Workspace'
import SettingsModal from './features/SettingsModal'

export interface ToastMessage {
  kind: 'error' | 'success' | 'info'
  text: string
}

export default function App() {
  const [project, setProject] = useState<Project | null>(null)
  const [step, setStep] = useState<Step>('materials')
  const [settings, setSettings] = useState<AISettings | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved')
  const toastTimer = useRef<number | undefined>(undefined)

  const showToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    setToast({ kind, text })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4600)
  }, [])

  useEffect(() => {
    window.api.settings
      .get()
      .then(setSettings)
      .catch(() => showToast('error', '读取接口配置失败'))
  }, [showToast])

  useEffect(() => {
    if (!project) return
    setSaveState('saving')
    const timer = window.setTimeout(() => {
      window.api.projects
        .save(project)
        .then(() => setSaveState('saved'))
        .catch((error: Error) => {
          setSaveState('saved')
          showToast('error', `自动保存失败：${error.message}`)
        })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [project, showToast])

  const createProject = async (name: string) => {
    setBusy('正在创建项目…')
    try {
      const created = await window.api.projects.create(name)
      setProject(created)
      setStep('materials')
    } catch (error) {
      showToast('error', `创建项目失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const openProject = async (id: string) => {
    setBusy('正在打开项目…')
    try {
      const loaded = await window.api.projects.load(id)
      setProject(loaded)
      setStep(loaded.deck ? 'preview' : loaded.outline.length ? 'outline' : 'materials')
    } catch (error) {
      showToast('error', `打开项目失败：${(error as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const backToProjects = async () => {
    if (project) {
      await window.api.projects.save(project).catch(() => undefined)
    }
    setProject(null)
  }

  return (
    <div className="app-root">
      {project ? (
        <Workspace
          project={project}
          setProject={setProject}
          step={step}
          setStep={setStep}
          settings={settings}
          saveState={saveState}
          onOpenSettings={() => setSettingsOpen(true)}
          onBack={backToProjects}
          setBusy={setBusy}
          showToast={showToast}
        />
      ) : (
        <Welcome
          onCreate={createProject}
          onOpen={openProject}
          onOpenSettings={() => setSettingsOpen(true)}
          showToast={showToast}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onSaved={(next) => {
            setSettings(next)
            showToast('success', next.hasKey ? '接口配置已保存' : '已切换为演示模式')
          }}
        />
      )}

      {busy && (
        <div className="busy-overlay">
          <div className="busy-card">
            <span className="spinner" />
            <p>{busy}</p>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toast.kind}`}>{toast.text}</div>}
    </div>
  )
}
