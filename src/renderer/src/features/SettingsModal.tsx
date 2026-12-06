import { useEffect, useState } from 'react'
import type { AISettings } from '@shared/types'

interface Props {
  settings: AISettings | null
  onClose: () => void
  onSaved: (settings: AISettings) => void
}

export default function SettingsModal({ settings, onClose, onSaved }: Props) {
  const [baseUrl, setBaseUrl] = useState(settings?.baseUrl ?? 'https://api.openai.com/v1')
  const [model, setModel] = useState(settings?.model ?? 'gpt-4o-mini')
  const [apiKey, setApiKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const save = async (options?: { clearKey?: boolean }) => {
    setSaving(true)
    setError('')
    try {
      const next = await window.api.settings.save({
        baseUrl,
        model,
        apiKey: options?.clearKey ? '' : apiKey.trim() || undefined
      })
      onSaved(next)
      onClose()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="接口设置">
        <header className="modal-head">
          <h2>接口设置</h2>
          <button className="icon-btn" onClick={onClose} title="关闭">
            ×
          </button>
        </header>

        <div className="modal-body">
          <label className="field">
            <span>Base URL</span>
            <input
              className="input"
              value={baseUrl}
              placeholder="https://api.openai.com/v1"
              onChange={(event) => setBaseUrl(event.target.value)}
            />
          </label>
          <label className="field">
            <span>模型名称</span>
            <input
              className="input"
              value={model}
              placeholder="gpt-4o-mini"
              onChange={(event) => setModel(event.target.value)}
            />
          </label>
          <label className="field">
            <span>API Key</span>
            <input
              className="input"
              type="password"
              value={apiKey}
              placeholder={settings?.hasKey ? '已保存，留空则不修改' : '输入 API Key'}
              onChange={(event) => setApiKey(event.target.value)}
            />
          </label>

          <p className="hint">
            使用 OpenAI 兼容接口，需要支持图片输入的视觉模型。API Key 由系统安全存储加密保存在本机，
            不会写入项目文件。留空时不修改已保存的 Key；清除后自动进入演示模式。
          </p>
          {error && <div className="form-error">{error}</div>}
        </div>

        <footer className="modal-actions">
          {settings?.hasKey && (
            <button
              className="btn btn-ghost danger"
              onClick={() => {
                if (window.confirm('确定清除 API Key？将切换到演示模式。')) {
                  save({ clearKey: true })
                }
              }}
              disabled={saving}
            >
              清除 Key
            </button>
          )}
          <div className="modal-actions-right">
            <button className="btn btn-ghost" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button className="btn btn-primary" onClick={() => save()} disabled={saving}>
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
