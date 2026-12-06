export async function downscaleDataUrl(
  dataUrl: string,
  maxWidth = 1280,
  quality = 0.72
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl
  try {
    const blob = await (await fetch(dataUrl)).blob()
    const bitmap = await createImageBitmap(blob)
    const scale = Math.min(1, maxWidth / bitmap.width)
    if (scale >= 1 && blob.size < 900 * 1024) {
      bitmap.close()
      return dataUrl
    }
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return dataUrl
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const result = canvas.toDataURL('image/jpeg', quality)
    canvas.width = 0
    canvas.height = 0
    return result
  } catch {
    return dataUrl
  }
}
