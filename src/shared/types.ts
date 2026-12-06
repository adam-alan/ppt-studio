export type ID = string

export type LayoutId =
  | 'cover'
  | 'section'
  | 'bullets'
  | 'twoCol'
  | 'imageLeft'
  | 'imageRight'
  | 'fullImage'
  | 'quote'
  | 'closing'

export interface ImageRef {
  materialId: ID
  page?: number
  fit?: 'cover' | 'contain'
}

export interface MaterialPage {
  index: number
  text: string
  thumbPath?: string
}

export type MaterialKind = 'image' | 'pdf' | 'text'

export interface Material {
  id: ID
  kind: MaterialKind
  name: string
  assetPath?: string
  size?: number
  pageCount?: number
  extractedText?: string
  pages?: MaterialPage[]
}

export interface OutlineSlide {
  id: ID
  title: string
  points: string[]
  speakerNotes: string
  intent: string
  layoutHint?: LayoutId
  imageRefs: ImageRef[]
  order: number
}

export interface PageSpec {
  id: ID
  outlineId: ID
  layout: LayoutId
  title: string
  subtitle?: string
  bullets?: string[]
  quote?: string
  body?: string
  image?: ImageRef | null
  notes: string
}

export interface DeckSpec {
  slides: PageSpec[]
}

export interface ThemeColors {
  bg: string
  text: string
  muted: string
  accent: string
  accent2: string
}

export interface TemplateTheme {
  source: 'default' | 'pptx'
  name: string
  slideW: number
  slideH: number
  colors: ThemeColors
  fonts: {
    major: string
    minor: string
    eastAsian: string
  }
}

export interface Project {
  id: ID
  name: string
  createdAt: number
  updatedAt: number
  description: string
  materials: Material[]
  outline: OutlineSlide[]
  deck: DeckSpec | null
  theme: TemplateTheme
}

export interface ProjectSummary {
  id: ID
  name: string
  updatedAt: number
  slideCount: number
  materialCount: number
  themeName: string
}

export interface NewMaterial {
  id: ID
  name: string
  kind: 'image' | 'pdf'
  assetPath: string
  size: number
}

export interface AISettings {
  baseUrl: string
  model: string
  hasKey: boolean
}

export type ChatContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: ChatContent
}

export interface SaveResult {
  saved: boolean
  path?: string
}

export interface AppApi {
  projects: {
    list(): Promise<ProjectSummary[]>
    create(name: string): Promise<Project>
    load(id: string): Promise<Project>
    save(project: Project): Promise<void>
    remove(id: string): Promise<void>
  }
  files: {
    pickMaterials(projectId: string): Promise<NewMaterial[]>
    readAsset(projectId: string, assetPath: string): Promise<string>
    writeAsset(projectId: string, dataUrl: string, ext: string): Promise<string>
    saveExport(fileName: string, data: ArrayBuffer): Promise<SaveResult>
  }
  settings: {
    get(): Promise<AISettings>
    save(input: { baseUrl: string; model: string; apiKey?: string }): Promise<AISettings>
  }
  ai: {
    chat(messages: ChatMessage[]): Promise<string>
  }
  template: {
    pick(): Promise<TemplateTheme | null>
  }
}
