import { ipcMain, dialog } from 'electron'
import type { ChatMessage, Project } from '@shared/types'
import { chat } from './ai'
import { parsePptxTheme } from './template'
import {
  createProject,
  getAISettings,
  listProjects,
  loadProject,
  pickMaterials,
  readAsset,
  removeProject,
  saveAISettings,
  saveExport,
  saveProject,
  writeAsset
} from './store'

export function registerIpc(): void {
  ipcMain.handle('project:list', () => listProjects())
  ipcMain.handle('project:create', (_event, name: string) => createProject(name))
  ipcMain.handle('project:load', (_event, id: string) => loadProject(id))
  ipcMain.handle('project:save', (_event, project: Project) => saveProject(project))
  ipcMain.handle('project:delete', (_event, id: string) => removeProject(id))

  ipcMain.handle('files:pickMaterials', (_event, projectId: string) => pickMaterials(projectId))
  ipcMain.handle('files:readAsset', (_event, projectId: string, assetPath: string) =>
    readAsset(projectId, assetPath)
  )
  ipcMain.handle(
    'files:writeAsset',
    (_event, projectId: string, dataUrl: string, ext: string) =>
      writeAsset(projectId, dataUrl, ext)
  )
  ipcMain.handle('files:saveExport', (_event, fileName: string, data: ArrayBuffer) =>
    saveExport(fileName, data)
  )

  ipcMain.handle('settings:get', () => getAISettings())
  ipcMain.handle(
    'settings:save',
    (_event, input: { baseUrl: string; model: string; apiKey?: string }) => saveAISettings(input)
  )

  ipcMain.handle('ai:chat', (_event, messages: ChatMessage[]) => chat(messages))

  ipcMain.handle('template:pick', async () => {
    const result = await dialog.showOpenDialog({
      title: '选择 PPT 模板',
      properties: ['openFile'],
      filters: [{ name: 'PowerPoint 模板', extensions: ['pptx'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return parsePptxTheme(result.filePaths[0])
  })
}
