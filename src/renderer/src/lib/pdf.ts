import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { MaterialPage } from '@shared/types'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const MAX_THUMBS = 6
const MAX_TEXT_CHARS = 30000

export interface ParsedPdf {
  pageCount: number
  pages: MaterialPage[]
  extractedText: string
}

export async function parsePdf(
  projectId: string,
  data: Uint8Array,
  onProgress?: (message: string) => void
): Promise<ParsedPdf> {
  const loadingTask = pdfjs.getDocument({ data })
  const doc = await loadingTask.promise
  const pages: MaterialPage[] = []
  const pageCount = doc.numPages

  for (let index = 1; index <= pageCount; index += 1) {
    onProgress?.(`正在解析 PDF 第 ${index} / ${pageCount} 页`)
    const page = await doc.getPage(index)
    const textContent = await page.getTextContent()
    const text = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    let thumbPath: string | undefined
    if (index <= MAX_THUMBS) {
      const baseViewport = page.getViewport({ scale: 1 })
      const scale = Math.min(2, 1280 / baseViewport.width)
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.floor(viewport.width))
      canvas.height = Math.max(1, Math.floor(viewport.height))
      const context = canvas.getContext('2d')
      if (context) {
        await page.render({ canvasContext: context, viewport, canvas } as never).promise
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72)
        thumbPath = await window.api.files.writeAsset(projectId, dataUrl, 'jpg')
      }
      canvas.width = 0
      canvas.height = 0
    }

    pages.push({ index, text, thumbPath })
    page.cleanup()
  }

  const extractedText = pages
    .map((page) => `[第 ${page.index} 页]\n${page.text}`)
    .join('\n')
    .slice(0, MAX_TEXT_CHARS)

  await loadingTask.destroy()
  return { pageCount, pages, extractedText }
}
