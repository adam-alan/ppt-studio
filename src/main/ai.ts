import type { ChatMessage } from '@shared/types'
import { getApiKey, readRawSettings } from './store'

export async function chat(messages: ChatMessage[]): Promise<string> {
  const settings = await readRawSettings()
  const apiKey = await getApiKey()
  if (!apiKey) {
    throw new Error('未配置 API Key，当前为演示模式')
  }
  const baseUrl = settings.baseUrl.replace(/\/+$/, '')
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: settings.model,
      messages,
      temperature: 0.4
    }),
    signal: AbortSignal.timeout(150000)
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(
      `AI 接口请求失败（${response.status}）：${detail.slice(0, 400) || response.statusText}`
    )
  }

  const json: any = await response.json()
  const content = json?.choices?.[0]?.message?.content
  if (typeof content === 'string' && content.trim()) return content
  if (Array.isArray(content)) {
    const text = content
      .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim()
    if (text) return text
  }
  throw new Error('AI 返回内容为空')
}
