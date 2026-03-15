import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Files,
  Replace,
  MapPin,
  Layers,
  Settings,
  FolderOpen,
  Play,
  AlertCircle,
  X,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import SearchBytesView from './components/SearchBytesView';
import SearchReplaceView from './components/SearchReplaceView';
import AddressPatchView from './components/AddressPatchView';
import CompareFilesView from './components/CompareFilesView';
import MultipatchView from './components/MultipatchView';
import AboutModal from './components/AboutModal';
import {
  loadConfig,
  saveConfig,
  type AddressPatchQueueEntry,
  type AddressPatchSessionData,
  type CompareFilesSessionData,
  type MultipatchSessionData,
  type PatcherConfig,
  type PatcherMode,
  type SearchBytesSessionData,
  type SearchReplaceSessionData,
  type SessionViewHandle,
} from './core/config';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Notification {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const defaultSearchBytesData: SearchBytesSessionData = {
  filePath: '',
  fileHash: null,
  searchPattern: '',
  occurrences: [],
  hasSearched: false,
};

const defaultCompareFilesData: CompareFilesSessionData = {
  file1Path: '',
  file2Path: '',
  differences: [],
  isCompared: false,
  sizeDifference: null,
};

const defaultSearchReplaceData: SearchReplaceSessionData = {
  filePath: '',
  searchPattern: '',
  replacePattern: '',
  patterns: [],
  firstOnly: false,
  results: [],
};

const defaultAddressPatchData: AddressPatchSessionData = {
  filePath: '',
  address: '',
  newBytes: '',
  expectedBytes: '',
  patchQueue: [],
  results: [],
};

const defaultMultipatchData: MultipatchSessionData = {
  targetFile: '',
  actions: [],
  results: [],
};

export default function App() {
  const searchBytesRef = useRef<SessionViewHandle<SearchBytesSessionData>>(null);
  const compareFilesRef = useRef<SessionViewHandle<CompareFilesSessionData>>(null);
  const searchReplaceRef = useRef<SessionViewHandle<SearchReplaceSessionData>>(null);
  const addressPatchRef = useRef<SessionViewHandle<AddressPatchSessionData>>(null);
  const multipatchRef = useRef<SessionViewHandle<MultipatchSessionData>>(null);

  const [activeMode, setActiveMode] = useState<PatcherMode>('replace');
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [backupEnabled, setBackupEnabled] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [pendingPatchData, setPendingPatchData] = useState<{ address?: string; search?: string; token: number }>({ token: 0 });
  const [pendingAddressPatchQueue, setPendingAddressPatchQueue] = useState<{ entries: AddressPatchQueueEntry[]; token: number }>({ entries: [], token: 0 });

  const addNotification = (type: Notification['type'], message: string) => {
    const id = Math.random().toString(36).substring(7);
    setNotifications((previous) => [{ id, type, message }, ...previous]);
    setTimeout(() => {
      setNotifications((previous) => previous.filter((notification) => notification.id !== id));
    }, 5000);
  };

  const removeNotification = (id: string) => {
    setNotifications((previous) => previous.filter((notification) => notification.id !== id));
  };

  const sidebarItems: Array<{ id: PatcherMode; label: string; icon: typeof Search }> = [
    { id: 'search', label: 'Search Bytes', icon: Search },
    { id: 'compare', label: 'Compare Files', icon: Files },
    { id: 'replace', label: 'Search & Replace', icon: Replace },
    { id: 'address', label: 'Address Patch', icon: MapPin },
    { id: 'multipatch', label: 'Multipatch', icon: Layers },
  ];

  const handleSave = async () => {
    try {
      const config: PatcherConfig = {
        version: '1.0.0',
        projectName: 'NodeBPTDD',
        activeMode,
        backupEnabled,
        searchBytes: searchBytesRef.current?.saveData() ?? defaultSearchBytesData,
        compareFiles: compareFilesRef.current?.saveData() ?? defaultCompareFilesData,
        searchReplace: searchReplaceRef.current?.saveData() ?? defaultSearchReplaceData,
        addressPatch: addressPatchRef.current?.saveData() ?? defaultAddressPatchData,
        multipatch: multipatchRef.current?.saveData() ?? defaultMultipatchData,
      };

      const savedPath = await saveConfig(config);
      if (savedPath) {
        addNotification('success', `Session configuration exported to ${savedPath}`);
      }
    } catch (error: any) {
      addNotification('error', `Session export failed: ${error.message}`);
    }
  };

  const handleLoad = async () => {
    try {
      const config = await loadConfig();
      if (!config) {
        return;
      }

      setBackupEnabled(config.backupEnabled ?? true);
      setActiveMode(config.activeMode ?? 'replace');
      searchBytesRef.current?.loadData(config.searchBytes ?? defaultSearchBytesData);
      compareFilesRef.current?.loadData(config.compareFiles ?? defaultCompareFilesData);
      searchReplaceRef.current?.loadData(config.searchReplace ?? defaultSearchReplaceData);
      addressPatchRef.current?.loadData(config.addressPatch ?? defaultAddressPatchData);
      multipatchRef.current?.loadData(config.multipatch ?? defaultMultipatchData);
      addNotification('info', `Imported session from ${config.projectName} v${config.version}`);
    } catch (error: any) {
      addNotification('error', `Session import failed: ${error.message}`);
    }
  };

  const handleSendToPatch = (data: { address?: string; search?: string }) => {
    setPendingPatchData((previous) => ({ ...data, token: previous.token + 1 }));
    if (data.address) {
      setActiveMode('address');
    } else if (data.search) {
      setActiveMode('replace');
    }
    addNotification('info', 'Data transferred to transformation engine.');
  };

  const handleSendToAddressPatch = (entries: AddressPatchQueueEntry[]) => {
    setPendingAddressPatchQueue((prev) => ({ entries, token: prev.token + 1 }));
    setActiveMode('address');
    addNotification('info', `${entries.length} difference(s) queued for address patching.`);
  };

  useEffect(() => {
    const listener = () => setIsAboutOpen(true);
    window.ipcRenderer.on('menu-open-about', listener);
    return () => {
      window.ipcRenderer.off('menu-open-about', listener);
    };
  }, []);

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-300 font-sans selection:bg-blue-500/30 overflow-hidden">
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />

      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="glass-panel w-full max-w-md rounded-3xl p-8 space-y-8 shadow-2xl border-white/5 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-[60px] -translate-y-12 translate-x-12" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-zinc-800 rounded-xl">
                  <Settings className="w-5 h-5 text-blue-400" />
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight">Global Engine Settings</h2>
              </div>
              <button onClick={() => setIsSettingsOpen(false)} className="p-2 text-zinc-500 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">Automatic Backups</p>
                  <p className="text-[10px] text-zinc-500 font-medium">Create .bak file before every patch</p>
                </div>
                <button
                  onClick={() => setBackupEnabled(!backupEnabled)}
                  className={cn(
                    'w-12 h-6 rounded-full transition-all relative flex items-center px-1',
                    backupEnabled ? 'bg-emerald-500' : 'bg-zinc-700',
                  )}
                >
                  <div className={cn('w-4 h-4 bg-white rounded-full transition-all', backupEnabled ? 'translate-x-6' : 'translate-x-0')} />
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">Advanced Validation</p>
                  <p className="text-[10px] text-zinc-500 font-medium">Length-safe patterns and offset bounds checks</p>
                </div>
                <div className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold tracking-widest border border-emerald-500/20">
                  ACTIVE
                </div>
              </div>
            </div>

            <button onClick={() => setIsSettingsOpen(false)} className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl transition-all font-bold text-sm shadow-xl shadow-blue-500/20 active:scale-95">
              Apply Changes
            </button>
          </div>
        </div>
      )}

      <div className="fixed top-6 right-6 z-[200] space-y-3 w-80 pointer-events-none">
        {notifications.map((notification) => (
          <div
            key={notification.id}
            className={cn(
              'p-4 rounded-2xl shadow-2xl border pointer-events-auto flex items-start gap-3 animate-in slide-in-from-right-4 duration-300',
              notification.type === 'success'
                ? 'bg-zinc-900/90 border-emerald-500/30 text-emerald-400'
                : notification.type === 'error'
                  ? 'bg-zinc-900/90 border-red-500/30 text-red-400'
                  : 'bg-zinc-900/90 border-blue-500/30 text-blue-400',
            )}
          >
            {notification.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : notification.type === 'error' ? <AlertCircle className="w-5 h-5 shrink-0" /> : <Info className="w-5 h-5 shrink-0" />}
            <div className="flex-1 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider">{notification.type}</p>
              <p className="text-sm text-zinc-300 font-medium">{notification.message}</p>
            </div>
            <button onClick={() => removeNotification(notification.id)} className="p-1 hover:bg-white/5 rounded-lg transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <aside className="w-72 border-r border-zinc-800 bg-zinc-900/50 flex flex-col shadow-2xl relative z-20">
        <div className="p-8 border-b border-zinc-800 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-zinc-800/50 flex items-center justify-center shadow-lg ring-1 ring-white/10 overflow-hidden">
            <img src="./icon.ico" alt="Logo" className="w-7 h-7 object-contain" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight flex flex-col">
            NodeBPTDD
            <span className="text-[10px] text-zinc-500 font-mono tracking-widest mt-0.5">VERSION 1.0.0</span>
          </h1>
        </div>

        <nav className="flex-1 p-6 space-y-8 overflow-y-auto custom-scrollbar">
          <div className="space-y-2">
            <p className="px-4 mb-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Navigation</p>
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveMode(item.id)}
                  className={cn(
                    'w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all duration-300 group text-sm font-medium',
                    activeMode === item.id ? 'bg-zinc-800 text-white shadow-xl shadow-black/40 ring-1 ring-white/5' : 'text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-100',
                  )}
                >
                  <Icon
                    className={cn(
                      'w-5 h-5 transition-transform duration-300',
                      activeMode === item.id ? 'text-blue-400 scale-110' : 'text-zinc-500 group-hover:text-zinc-400 group-hover:scale-110',
                    )}
                  />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <p className="px-4 mb-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Control Menu</p>
            <button onClick={handleLoad} className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-100 transition-all text-sm font-medium group">
              <FolderOpen className="w-5 h-5 text-zinc-500 group-hover:text-amber-400 transition-colors" /> Load Session
            </button>
            <button onClick={handleSave} className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-100 transition-all text-sm font-medium group">
              <Play className="w-5 h-5 text-zinc-500 group-hover:text-emerald-400 transition-colors" /> Save Session
            </button>
            <button onClick={() => setIsAboutOpen(true)} className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-100 transition-all text-sm font-medium group">
              <AlertCircle className="w-5 h-5 text-zinc-500 group-hover:text-blue-400 transition-colors" /> About BPT
            </button>
          </div>
        </nav>

        <div className="p-6 border-t border-zinc-800 bg-black/10">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl bg-zinc-800/30 hover:bg-zinc-800/60 text-zinc-400 hover:text-zinc-100 transition-all text-sm font-medium group ring-1 ring-white/5"
          >
            <Settings className="w-5 h-5 text-zinc-500 group-hover:rotate-45 transition-transform duration-500" />
            Global Settings
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-hidden bg-zinc-950 flex flex-col relative">
        <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-blue-500/5 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-1/3 h-1/3 bg-purple-500/5 blur-[120px] rounded-full translate-y-1/2 -translate-x-1/2" />

        <header className="h-20 border-b border-white/5 flex items-center justify-between px-10 bg-zinc-950/50 backdrop-blur-xl sticky top-0 z-10">
          <div className="flex flex-col">
            <h2 className="text-2xl font-bold text-white tracking-tight">{sidebarItems.find((item) => item.id === activeMode)?.label}</h2>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-medium uppercase tracking-widest mt-0.5">
              <span>Operations</span>
              <div className="w-1 h-1 rounded-full bg-zinc-700" />
              <span>{activeMode}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-bold tracking-widest border border-emerald-500/20">LIVE ENGINE</div>
            {backupEnabled && (
              <div className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-bold tracking-widest border border-blue-500/20">AUTO-BACKUP ON</div>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 lg:p-7 custom-scrollbar relative z-0">
          <div className={cn(activeMode === 'search' ? 'block' : 'hidden')}>
            <SearchBytesView ref={searchBytesRef} addNotification={addNotification} onSendToPatch={handleSendToPatch} />
          </div>
          <div className={cn(activeMode === 'compare' ? 'block' : 'hidden')}>
            <CompareFilesView ref={compareFilesRef} addNotification={addNotification} onSendToAddressPatch={handleSendToAddressPatch} />
          </div>
          <div className={cn(activeMode === 'replace' ? 'block' : 'hidden')}>
            <SearchReplaceView
              ref={searchReplaceRef}
              addNotification={addNotification}
              backupEnabled={backupEnabled}
              incomingSearch={pendingPatchData.search}
              incomingSearchToken={pendingPatchData.token}
            />
          </div>
          <div className={cn(activeMode === 'address' ? 'block' : 'hidden')}>
            <AddressPatchView
              ref={addressPatchRef}
              addNotification={addNotification}
              backupEnabled={backupEnabled}
              incomingAddress={pendingPatchData.address}
              incomingAddressToken={pendingPatchData.token}
              incomingQueueEntries={pendingAddressPatchQueue.entries}
              incomingQueueToken={pendingAddressPatchQueue.token}
            />
          </div>
          <div className={cn(activeMode === 'multipatch' ? 'block' : 'hidden')}>
            <MultipatchView ref={multipatchRef} addNotification={addNotification} backupEnabled={backupEnabled} />
          </div>
        </div>
      </main>
    </div>
  );
}