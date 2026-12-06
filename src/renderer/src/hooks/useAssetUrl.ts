import { useEffect, useState } from 'react'

const cache = new Map<string, string>()
const pending = new Map<string, Promise<string>>()

export function useAssetUrl(projectId: string, assetPath?: string): string | undefined {
  const key = assetPath ? `${projectId}:${assetPath}` : ''
  const [url, setUrl] = useState<string | undefined>(() =>
    key ? cache.get(key) : undefined
  )

  useEffect(() => {
    if (!assetPath) {
      setUrl(undefined)
      return
    }
    const cacheKey = `${projectId}:${assetPath}`
    const cached = cache.get(cacheKey)
    if (cached) {
      setUrl(cached)
      return
    }
    let alive = true
    let task = pending.get(cacheKey)
    if (!task) {
      task = window.api.files
        .readAsset(projectId, assetPath)
        .then((value) => {
          cache.set(cacheKey, value)
          return value
        })
        .catch(() => '')
        .finally(() => {
          pending.delete(cacheKey)
        })
      pending.set(cacheKey, task)
    }
    task.then((value) => {
      if (alive) setUrl(value || undefined)
    })
    return () => {
      alive = false
    }
  }, [projectId, assetPath])

  return url
}
