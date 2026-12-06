import { jsonrepair } from 'jsonrepair'

export function parseLooseJson<T>(text: string): T {
  let cleaned = text.trim()
  cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()

  const objectStart = cleaned.indexOf('{')
  const arrayStart = cleaned.indexOf('[')
  let start = -1
  if (objectStart === -1) start = arrayStart
  else if (arrayStart === -1) start = objectStart
  else start = Math.min(objectStart, arrayStart)

  if (start >= 0) {
    const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'))
    if (end > start) cleaned = cleaned.slice(start, end + 1)
  }

  try {
    return JSON.parse(cleaned) as T
  } catch {
    return JSON.parse(jsonrepair(cleaned)) as T
  }
}
