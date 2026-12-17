import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("jarvisDesktop", {
  isDesktop: true,
  version: ipcRenderer.sendSync("jarvis:app-version"),
  executeLocalCommand: (text: string) => ipcRenderer.invoke("jarvis:local-command", text),
  showAssistant: () => ipcRenderer.invoke("jarvis:show-assistant"),
  notify: (title: string, body: string) => ipcRenderer.invoke("jarvis:notify", { title, body }),
  authorizeMicrophone: () => ipcRenderer.invoke("jarvis:authorize-microphone"),
  loadSession: () => ipcRenderer.invoke("jarvis:session-load"),
  saveSession: (token: string) => ipcRenderer.invoke("jarvis:session-save", token),
  clearSession: () => ipcRenderer.invoke("jarvis:session-clear")
});

