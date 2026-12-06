import { app, dialog, safeStorage } from 'electron'
import { promises as fs, existsSync } from 'node:fs'
import { join, resolve, extname, basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import { cloneTheme, DEFAULT_THEMES } from '@shared/theme'
import type { AISettings, NewMaterial, Project, ProjectSummary } from '@shared/types'

const PROJECTS_DIR = () => join(app.getPath('userData'), 'projects')
const SETTINGS_FILE = () => join(app.getPath('userData'), 'settings.json')

const DEFAULT_SETTINGS = {
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini'
}

interface RawSettings {
  baseUrl: string
  model: string
  apiKeyEnc?: string
  apiKeyPlain?: string
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true })
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(file, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function projectDir(id: string): string {
  return join(PROJECTS_DIR(), id)
}

function assetsDir(id: string): string {
  return join(projectDir(id), 'assets')
}

function safeAssetPath(id: string, assetPath: string): string {
  const base = assetsDir(id)
  const target = resolve(base, assetPath)
  if (!target.startsWith(resolve(base))) {
    throw new Error('非法的素材路径')
  }
  return target
}

function sanitizeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').slice(0, 120)
}

function extOf(name: string): string {
  return extname(name).toLowerCase()
}

export async function listProjects(): Promise<ProjectSummary[]> {
  await ensureDir(PROJECTS_DIR())
  const entries = await fs.readdir(PROJECTS_DIR(), { withFileTypes: true })
  const summaries: ProjectSummary[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const project = await readJson<Project>(join(PROJECTS_DIR(), entry.name, 'project.json'))
    if (!project) continue
    summaries.push({
      id: project.id,
      name: project.name,
      updatedAt: project.updatedAt,
      slideCount: project.deck?.slides.length ?? project.outline.length,
      materialCount: project.materials.length,
      themeName: project.theme?.name ?? '默认'
    })
  }
  return summaries.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function createProject(name: string): Promise<Project> {
  const id = randomUUID()
  const now = Date.now()
  const project: Project = {
    id,
    name: name.trim() || '未命名演示',
    createdAt: now,
    updatedAt: now,
    description: '',
    materials: [],
    outline: [],
    deck: null,
    theme: cloneTheme(DEFAULT_THEMES[0])
  }
  await ensureDir(assetsDir(id))
  await saveProject(project)
  return project
}

export async function loadProject(id: string): Promise<Project> {
  const project = await readJson<Project>(join(projectDir(id), 'project.json'))
  if (!project) throw new Error('项目不存在')
  return project
}

export async function saveProject(project: Project): Promise<void> {
  if (!project?.id) throw new Error('项目 ID 缺失')
  await ensureDir(assetsDir(project.id))
  const next = { ...project, updatedAt: Date.now() }
  const file = join(projectDir(project.id), 'project.json')
  const tmp = `${file}.tmp`
  await fs.writeFile(tmp, JSON.stringify(next, null, 2), 'utf-8')
  await fs.rename(tmp, file)
}

export async function removeProject(id: string): Promise<void> {
  await fs.rm(projectDir(id), { recursive: true, force: true })
}

export async function pickMaterials(projectId: string): Promise<NewMaterial[]> {
  const result = await dialog.showOpenDialog({
    title: '选择素材',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: '图片与 PDF', extensions: ['png', 'jpg', 'jpeg', 'webp', 'pdf'] }]
  })
  if (result.canceled || result.filePaths.length === 0) return []
  await ensureDir(assetsDir(projectId))
  const materials: NewMaterial[] = []
  for (const filePath of result.filePaths) {
    const ext = extOf(filePath)
    const kind: 'image' | 'pdf' = ext === '.pdf' ? 'pdf' : 'image'
    const fileName = `${Date.now()}-${randomUUID().slice(0, 8)}-${sanitizeName(basename(filePath))}`
    const target = join(assetsDir(projectId), fileName)
    await fs.copyFile(filePath, target)
    const stat = await fs.stat(target)
    materials.push({
      id: randomUUID(),
      name: basename(filePath),
      kind,
      assetPath: fileName,
      size: stat.size
    })
  }
  return materials
}

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf'
}

export async function readAsset(projectId: string, assetPath: string): Promise<string> {
  const file = safeAssetPath(projectId, assetPath)
  if (!existsSync(file)) throw new Error('素材文件不存在')
  const ext = extOf(assetPath)
  const mime = MIME[ext] ?? 'application/octet-stream'
  const buffer = await fs.readFile(file)
  return `data:${mime};base64,${buffer.toString('base64')}`
}

export async function writeAsset(
  projectId: string,
  dataUrl: string,
  ext: string
): Promise<string> {
  const match = /^data:[^;]+;base64,(.+)$/.exec(dataUrl)
  if (!match) throw new Error('图片数据格式错误')
  await ensureDir(assetsDir(projectId))
  const cleanExt = ext.startsWith('.') ? ext : `.${ext}`
  const fileName = `${randomUUID()}${cleanExt}`
  await fs.writeFile(join(assetsDir(projectId), fileName), Buffer.from(match[1], 'base64'))
  return fileName
}

export async function saveExport(
  fileName: string,
  data: ArrayBuffer
): Promise<{ saved: boolean; path?: string }> {
  const result = await dialog.showSaveDialog({
    title: '导出 PPT',
    defaultPath: fileName.endsWith('.pptx') ? fileName : `${fileName}.pptx`,
    filters: [{ name: 'PowerPoint 演示文稿', extensions: ['pptx'] }]
  })
  if (result.canceled || !result.filePath) return { saved: false }
  const target = result.filePath
  const tmp = `${target}.tmp`
  try {
    await fs.writeFile(tmp, Buffer.from(data))
    await fs.rm(target, { force: true })
    await fs.rename(tmp, target)
    return { saved: true, path: target }
  } catch (error) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw new Error(
      `保存失败，请确认文件未被占用：${error instanceof Error ? error.message : String(error)}`
    )
  }
}

export async function readRawSettings(): Promise<RawSettings> {
  const raw = await readJson<Partial<RawSettings>>(SETTINGS_FILE())
  return {
    baseUrl: raw?.baseUrl?.trim() || DEFAULT_SETTINGS.baseUrl,
    model: raw?.model?.trim() || DEFAULT_SETTINGS.model,
    apiKeyEnc: raw?.apiKeyEnc,
    apiKeyPlain: raw?.apiKeyPlain
  }
}

export async function getAISettings(): Promise<AISettings> {
  const raw = await readRawSettings()
  return {
    baseUrl: raw.baseUrl,
    model: raw.model,
    hasKey: Boolean(getApiKeyFromRaw(raw))
  }
}

export function getApiKeyFromRaw(raw: RawSettings): string {
  if (raw.apiKeyEnc && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(raw.apiKeyEnc, 'base64'))
    } catch {
      return ''
    }
  }
  return raw.apiKeyPlain ?? ''
}

export async function getApiKey(): Promise<string> {
  return getApiKeyFromRaw(await readRawSettings())
}

export async function saveAISettings(input: {
  baseUrl: string
  model: string
  apiKey?: string
}): Promise<AISettings> {
  const previous = await readRawSettings()
  const next: RawSettings = {
    baseUrl: input.baseUrl.trim() || DEFAULT_SETTINGS.baseUrl,
    model: input.model.trim() || DEFAULT_SETTINGS.model
  }
  if (input.apiKey !== undefined) {
    if (input.apiKey.trim() === '') {
      next.apiKeyEnc = undefined
      next.apiKeyPlain = undefined
    } else if (safeStorage.isEncryptionAvailable()) {
      next.apiKeyEnc = safeStorage.encryptString(input.apiKey.trim()).toString('base64')
    } else {
      next.apiKeyPlain = input.apiKey.trim()
    }
  } else {
    next.apiKeyEnc = previous.apiKeyEnc
    next.apiKeyPlain = previous.apiKeyPlain
  }
  await ensureDir(app.getPath('userData'))
  await fs.writeFile(SETTINGS_FILE(), JSON.stringify(next, null, 2), 'utf-8')
  return getAISettings()
}
