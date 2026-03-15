import { forwardRef, useImperativeHandle, useState } from 'react';
import { FolderOpen, Search, AlertCircle, Hash, Clock, Play, ArrowRight, MousePointer2, Replace, Trash2 } from 'lucide-react';
import { calculateSHA256, searchBytes, validatePattern } from '../core/patcher';
import type { SearchBytesSessionData, SessionViewHandle } from '../core/config';

interface Props {
  addNotification: (type: 'success' | 'error' | 'info', message: string) => void;
  onSendToPatch: (data: { address?: string; search?: string }) => void;
}

const SearchBytesView = forwardRef<SessionViewHandle<SearchBytesSessionData>, Props>(function SearchBytesView({ addNotification, onSendToPatch }: Props, ref) {
  const [filePath, setFilePath] = useState('');
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [searchPattern, setSearchPattern] = useState('');
  const [occurrences, setOccurrences] = useState<number[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useImperativeHandle(ref, () => ({
    saveData: () => ({
      filePath,
      fileHash,
      searchPattern,
      occurrences,
      hasSearched,
    }),
    loadData: (data) => {
      setFilePath(data?.filePath ?? '');
      setFileHash(data?.fileHash ?? null);
      setSearchPattern(data?.searchPattern ?? '');
      setOccurrences(data?.occurrences ?? []);
      setHasSearched(data?.hasSearched ?? false);
    },
  }), [fileHash, filePath, hasSearched, occurrences, searchPattern]);

  const browseFile = async () => {
    const result = await window.ipcRenderer.invoke('show-open-dialog', {
      properties: ['openFile'],
      filters: [{ name: 'All Files', extensions: ['*'] }],
    });
    if (!result.canceled && result.filePaths.length > 0) {
      const selectedPath = result.filePaths[0];
      setFilePath(selectedPath);
      try {
        const data = await window.ipcRenderer.invoke('read-file', selectedPath);
        const uint8Data = new Uint8Array(data);
        const hash = await calculateSHA256(uint8Data);
        setFileHash(hash);
      } catch (error: any) {
        addNotification('error', `Hash calculation failed: ${error.message}`);
        setFileHash(null);
      }
    }
  };

  const formatHex = (value: string) => {
    const cleaned = value.replace(/[^0-9A-Fa-f?]/g, '');
    const blocks = cleaned.match(/.{1,2}/g) || [];
    return blocks.join(' ').toUpperCase();
  };

  const runSearch = async () => {
    if (!filePath || !searchPattern) return;

    if (!validatePattern(searchPattern)) {
      addNotification('error', 'Search pattern must be a valid hex byte sequence.');
      return;
    }

    setIsSearching(true);
    try {
      const data = await window.ipcRenderer.invoke('read-file', filePath);
      const uint8Data = new Uint8Array(data);
      const offsets = searchBytes(uint8Data, searchPattern);
      setOccurrences(offsets);
      setHasSearched(true);
      if (offsets.length > 0) {
        addNotification('success', `Scanning complete: ${offsets.length} locations identified in binary.`);
      } else {
        addNotification('info', 'Scanning complete: Pattern not found in target binary.');
      }
    } catch (error: any) {
      addNotification('error', `Search failed: ${error.message}`);
    } finally {
      setIsSearching(false);
    }
  };

  const clearResults = () => {
    setOccurrences([]);
    setHasSearched(false);
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 outline-none">
        <section className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-5 shadow-2xl border-white/5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-3xl -translate-y-16 translate-x-16 group-hover:bg-blue-600/10 transition-colors duration-700" />

          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-500/10 rounded-xl">
              <Search className="w-5 h-5 text-blue-400" />
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">Search Parameters</h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">File Source</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={filePath}
                  readOnly
                  placeholder="Select binary..."
                  className="flex-1 bg-black/40 border border-white/5 rounded-2xl px-5 py-3.5 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none transition-all cursor-default"
                />
                <button
                  onClick={browseFile}
                  className="px-5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl flex items-center justify-center transition-all font-semibold shadow-lg active:scale-95 border border-white/5"
                >
                  <FolderOpen className="w-5 h-5 text-blue-400" />
                </button>
              </div>
              {fileHash && (
                <div className="px-1 flex items-center gap-2 overflow-hidden">
                  <Hash className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span className="text-[10px] text-zinc-500 font-mono truncate uppercase select-all">SHA256: {fileHash}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Hex Pattern</label>
              <div className="relative group/input">
                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within/input:text-blue-400 transition-colors" />
                <input
                  type="text"
                  value={searchPattern}
                  onChange={(event) => setSearchPattern(formatHex(event.target.value))}
                  placeholder="8B 45 EC ?? ??"
                  className="w-full bg-black/40 border border-white/5 rounded-2xl pl-12 pr-5 py-3.5 text-[13px] font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all uppercase"
                />
              </div>
              <p className="text-[10px] text-zinc-600 px-1 italic">Use ?? for wildcard byte matching</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={runSearch}
                disabled={!filePath || !searchPattern || isSearching}
                className="flex-1 py-5 premium-gradient disabled:opacity-30 disabled:grayscale text-white rounded-2xl flex items-center justify-center gap-3 transition-all font-bold text-sm shadow-xl active:scale-[0.98] group relative overflow-hidden"
              >
                {isSearching ? (
                  <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Play className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    Apply Deep Scan
                  </>
                )}
              </button>

              <button
                onClick={clearResults}
                disabled={!hasSearched || isSearching}
                title="Clear Records"
                className="px-6 bg-zinc-800 disabled:opacity-30 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-2xl transition-all border border-white/5 active:scale-95 shadow-lg flex items-center justify-center group"
              >
                <Trash2 className="w-5 h-5 group-hover:text-red-400 transition-colors" />
              </button>
            </div>

            {occurrences.length > 0 && (
              <button
                onClick={() => onSendToPatch({ search: searchPattern })}
                className="w-full py-3.5 bg-zinc-800/50 hover:bg-zinc-800 text-blue-400 rounded-2xl flex items-center justify-center gap-2 transition-all font-bold text-xs border border-white/5 active:scale-95 shadow-lg group"
              >
                <Replace className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                Global Patch Pattern
              </button>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 glass-panel rounded-3xl p-6 flex flex-col shadow-2xl border-white/5 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-xl">
                <Hash className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Discovery Results</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-emerald-500 uppercase tracking-widest border border-emerald-500/20">
                {occurrences.length} Matches
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-2 custom-scrollbar min-h-[420px] max-h-[62vh]">
            {!hasSearched ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-4 py-20 grayscale opacity-40">
                <Clock className="w-16 h-16" />
                <p className="text-sm font-medium uppercase tracking-widest">Awaiting Scanner Initialization</p>
              </div>
            ) : occurrences.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4 py-20 grayscale opacity-60">
                <AlertCircle className="w-16 h-16 text-zinc-600" />
                <p className="text-sm font-medium">Binary scan complete. No data signatures matched.</p>
              </div>
            ) : (
              <div className="space-y-3 pb-8">
                {occurrences.map((offset, index) => (
                  <div key={index} className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition-all animate-in slide-in-from-right-4 duration-300 group">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-500 group-hover:bg-blue-500/10 group-hover:text-blue-400 transition-colors">
                        {index + 1}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-mono text-zinc-200 font-bold tracking-tight">0x{offset.toString(16).toUpperCase().padStart(8, '0')}</span>
                        <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-widest">Offset Decimal: {offset}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => onSendToPatch({ address: offset.toString(16).toUpperCase() })}
                      className="p-3 bg-zinc-800 hover:bg-blue-600 hover:text-white rounded-xl text-zinc-400 transition-all font-bold text-[10px] flex items-center gap-2 active:scale-90 border border-white/5 shadow-lg group/btn"
                    >
                      <MousePointer2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Patch Offset</span>
                      <ArrowRight className="w-3 h-3 group-hover/btn:translate-x-1 transition-transform" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
});

export default SearchBytesView;