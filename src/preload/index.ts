import { contextBridge, ipcRenderer } from 'electron'
import type { AppApi, ChatMessage, Project } from '@shared/types'

const api: AppApi = {
  projects: {
    list: () => ipcRenderer.invoke('project:list'),
    create: (name: string) => ipcRenderer.invoke('project:create', name),
    load: (id: string) => ipcRenderer.invoke('project:load', id),
    save: (project: Project) => ipcRenderer.invoke('project:save', project),
    remove: (id: string) => ipcRenderer.invoke('project:delete', id)
  },
  files: {
    pickMaterials: (projectId: string) => ipcRenderer.invoke('files:pickMaterials', projectId),
    readAsset: (projectId: string, assetPath: string) =>
      ipcRenderer.invoke('files:readAsset', projectId, assetPath),
    writeAsset: (projectId: string, dataUrl: string, ext: string) =>
      ipcRenderer.invoke('files:writeAsset', projectId, dataUrl, ext),
    saveExport: (fileName: string, data: ArrayBuffer) =>
      ipcRenderer.invoke('files:saveExport', fileName, data)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    save: (input: { baseUrl: string; model: string; apiKey?: string }) =>
      ipcRenderer.invoke('settings:save', input)
  },
  ai: {
    chat: (messages: ChatMessage[]) => ipcRenderer.invoke('ai:chat', messages)
  },
  template: {
    pick: () => ipcRenderer.invoke('template:pick')
  }
}

contextBridge.exposeInMainWorld('api', api)
