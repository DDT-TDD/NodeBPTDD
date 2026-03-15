import type { FileDifference } from './patcher';

export type PatcherMode = 'search' | 'compare' | 'replace' | 'address' | 'multipatch';

export interface SessionViewHandle<T> {
  saveData: () => T;
  loadData: (data: T) => void;
}

export interface SearchBytesSessionData {
  filePath: string;
  fileHash: string | null;
  searchPattern: string;
  occurrences: number[];
  hasSearched: boolean;
}

export interface CompareFilesSessionData {
  file1Path: string;
  file2Path: string;
  differences: FileDifference[];
  isCompared: boolean;
  sizeDifference: {
    file1Size: number;
    file2Size: number;
  } | null;
}

export interface SearchReplaceSessionData {
  filePath: string;
  searchPattern: string;
  replacePattern: string;
  patterns: Array<{ search: string; replace: string }>;
  firstOnly: boolean;
  results: Array<{ type: 'success' | 'error' | 'info'; message: string }>;
}

export interface AddressPatchQueueEntry {
  address: string;
  newBytes: string;
  expectedBytes: string;
}

export interface AddressPatchSessionData {
  filePath: string;
  address: string;
  newBytes: string;
  expectedBytes: string;
  patchQueue: AddressPatchQueueEntry[];
  results: Array<{ type: 'success' | 'error' | 'info'; message: string }>;
}

export type PatchAction =
  | { type: 'replace'; search: string; replace: string }
  | { type: 'address'; address: string; newBytes: string };

export interface MultipatchSessionData {
  targetFile: string;
  actions: PatchAction[];
  results: Array<{ type: 'success' | 'error'; message: string }>;
}

export interface PatcherConfig {
  version: string;
  projectName: string;
  activeMode: PatcherMode;
  backupEnabled: boolean;
  searchBytes: SearchBytesSessionData;
  compareFiles: CompareFilesSessionData;
  searchReplace: SearchReplaceSessionData;
  addressPatch: AddressPatchSessionData;
  multipatch: MultipatchSessionData;
}

const decodeText = (data: ArrayBuffer | Uint8Array) => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return new TextDecoder().decode(bytes);
};

export const saveConfig = async (config: PatcherConfig) => {
  const result = await window.ipcRenderer.invoke('show-save-dialog', {
    title: 'Save Session Configuration',
    defaultPath: 'patcher-session.json',
    filters: [{ name: 'JSON Config', extensions: ['json'] }],
  });

  if (!result.canceled && result.filePath) {
    await window.ipcRenderer.invoke('write-file', result.filePath, JSON.stringify(config, null, 2));
    return result.filePath as string;
  }

  return null;
};

export const loadConfig = async (): Promise<PatcherConfig | null> => {
  const result = await window.ipcRenderer.invoke('show-open-dialog', {
    title: 'Load Session Configuration',
    filters: [{ name: 'JSON Config', extensions: ['json'] }],
    properties: ['openFile'],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const data = await window.ipcRenderer.invoke('read-file', result.filePaths[0]);
    return JSON.parse(decodeText(data as Uint8Array)) as PatcherConfig;
  }

  return null;
};