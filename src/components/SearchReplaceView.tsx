import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import {
  FolderOpen,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileSearch,
  FileText,
  Replace,
} from 'lucide-react';
import { applySearchReplace, ensureEqualPatternLength, validatePattern } from '../core/patcher';
import type { SearchReplaceSessionData, SessionViewHandle } from '../core/config';

function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(' ');
}

interface Props {
  addNotification: (type: 'success' | 'error' | 'info', message: string) => void;
  backupEnabled: boolean;
  incomingSearch?: string;
  incomingSearchToken?: number;
}

const SearchReplaceView = forwardRef<SessionViewHandle<SearchReplaceSessionData>, Props>(function SearchReplaceView(
  { addNotification, backupEnabled, incomingSearch, incomingSearchToken }: Props,
  ref,
) {
  const [filePath, setFilePath] = useState('');
  const [searchPattern, setSearchPattern] = useState('');
  const [replacePattern, setReplacePattern] = useState('');
  const [patterns, setPatterns] = useState<Array<{ search: string; replace: string }>>([]);
  const [firstOnly, setFirstOnly] = useState(false);
  const [results, setResults] = useState<Array<{ type: 'success' | 'error' | 'info'; message: string }>>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (incomingSearchToken && incomingSearch) {
      setSearchPattern(incomingSearch);
    }
  }, [incomingSearch, incomingSearchToken]);

  useImperativeHandle(ref, () => ({
    saveData: () => ({
      filePath,
      searchPattern,
      replacePattern,
      patterns,
      firstOnly,
      results,
    }),
    loadData: (data) => {
      setFilePath(data?.filePath ?? '');
      setSearchPattern(data?.searchPattern ?? '');
      setReplacePattern(data?.replacePattern ?? '');
      setPatterns(data?.patterns ?? []);
      setFirstOnly(data?.firstOnly ?? false);
      setResults(data?.results ?? []);
    },
  }), [filePath, firstOnly, patterns, replacePattern, results, searchPattern]);

  const clearResults = () => {
    setResults([]);
    setPatterns([]);
  };

  const browseFile = async () => {
    const result = await window.ipcRenderer.invoke('show-open-dialog', {
      properties: ['openFile'],
      filters: [{ name: 'All Files', extensions: ['*'] }],
    });
    if (!result.canceled && result.filePaths.length > 0) {
      setFilePath(result.filePaths[0]);
    }
  };

  const formatHex = (value: string) => {
    const cleaned = value.replace(/[^0-9A-Fa-f?]/g, '');
    const blocks = cleaned.match(/.{1,2}/g) || [];
    return blocks.join(' ').toUpperCase();
  };

  const addPattern = () => {
    if (!searchPattern || !replacePattern) return;
    if (!validatePattern(searchPattern) || !validatePattern(replacePattern)) {
      addNotification('error', 'Transformation engine rejected invalid hex pattern.');
      return;
    }

    try {
      ensureEqualPatternLength(searchPattern, replacePattern);
    } catch (error: any) {
      addNotification('error', error.message);
      return;
    }

    setPatterns([...patterns, { search: searchPattern, replace: replacePattern }]);
    setSearchPattern('');
    setReplacePattern('');
    addNotification('info', 'Transformation added to sequence queue.');
  };

  const removePattern = (index: number) => {
    setPatterns(patterns.filter((_, patternIndex) => patternIndex !== index));
  };

  const applyPatch = async () => {
    if (!filePath) {
      addNotification('error', 'No target binary selected for modification.');
      return;
    }

    const activePatterns = patterns.length > 0 ? patterns : [{ search: searchPattern, replace: replacePattern }];
    if (activePatterns.length === 0 || activePatterns.some((pattern) => !pattern.search || !pattern.replace)) {
      addNotification('error', 'Transformation queue is empty.');
      return;
    }

    setIsProcessing(true);
    try {
      const data = await window.ipcRenderer.invoke('read-file', filePath);
      let uint8Data = new Uint8Array(data);
      let totalOccurrences = 0;

      for (const pattern of activePatterns) {
        if (!validatePattern(pattern.search) || !validatePattern(pattern.replace)) {
          throw new Error('Every queued pattern must be a valid hex byte sequence.');
        }

        ensureEqualPatternLength(pattern.search, pattern.replace);
        const { patchedData, occurrences } = applySearchReplace(uint8Data, pattern.search, pattern.replace, firstOnly);
        uint8Data = patchedData;
        totalOccurrences += occurrences.length;
      }

      if (totalOccurrences > 0 && backupEnabled) {
        await window.ipcRenderer.invoke('backup-file', filePath);
        addNotification('info', 'Safety backup created successfully.');
      }

      await window.ipcRenderer.invoke('write-file', filePath, uint8Data);

      if (totalOccurrences > 0) {
        const message = `Sequence successful. ${totalOccurrences} total occurrences replaced in binary.`;
        addNotification('success', message);
        setResults((previous) => [{ type: 'success', message: `Operation Result: ${totalOccurrences} hex signatures transformed.` }, ...previous]);
      } else {
        addNotification('info', 'No data signatures matched during execution.');
        setResults((previous) => [{ type: 'info', message: 'No occurrences found in target file.' }, ...previous]);
      }
    } catch (error: any) {
      addNotification('error', `Engine Execution Failed: ${error.message}`);
      setResults((previous) => [{ type: 'error', message: `Engine Execution Failed: ${error.message}` }, ...previous]);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <section className="glass-panel rounded-3xl p-6 space-y-5 shadow-2xl relative overflow-hidden group border-white/5">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-3xl -translate-y-16 translate-x-16 group-hover:bg-blue-600/10 transition-colors duration-700" />

            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-500/10 rounded-xl">
                <FileSearch className="w-5 h-5 text-blue-400" />
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Binary Configuration</h3>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Target Binary</label>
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
                    className="px-6 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl flex items-center gap-2 transition-all font-semibold shadow-lg active:scale-95 border border-white/5"
                  >
                    <FolderOpen className="w-4 h-4 text-blue-400" />
                    Browse
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-3 p-4 bg-white/5 hover:bg-white/10 rounded-2xl cursor-pointer transition-all border border-white/5 group">
                  <div className={cn('w-5 h-5 rounded-md border-2 border-zinc-600 flex items-center justify-center transition-all', firstOnly && 'bg-blue-500 border-blue-500')}>
                    {firstOnly && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <input type="checkbox" checked={firstOnly} onChange={(event) => setFirstOnly(event.target.checked)} className="hidden" />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-zinc-300 group-hover:text-white transition-colors">Stop After First Match</span>
                    <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">Single Occurrence Mode</span>
                  </div>
                </label>
              </div>

              <div className="pt-1 border-t border-white/5" />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Original Hex</label>
                  <input
                    type="text"
                    value={searchPattern}
                    onChange={(event) => setSearchPattern(formatHex(event.target.value))}
                    placeholder="e.g. 55 8B EC ?? ??"
                    className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-3 text-[13px] font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all uppercase"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Engine Output</label>
                  <input
                    type="text"
                    value={replacePattern}
                    onChange={(event) => setReplacePattern(formatHex(event.target.value))}
                    placeholder="e.g. 33 C0 C3"
                    className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-3 text-[13px] font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3">
                <button
                  onClick={addPattern}
                  disabled={!searchPattern || !replacePattern}
                  className="w-full py-3.5 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 hover:text-white rounded-2xl flex items-center justify-center gap-2 transition-all font-bold text-sm border border-white/5 active:scale-95 shadow-lg"
                >
                  <Plus className="w-4 h-4" />
                  Queue Pattern Transformation
                </button>

                <button
                  onClick={applyPatch}
                  disabled={isProcessing || !filePath}
                  className="w-full sm:w-auto px-6 py-3.5 premium-gradient disabled:opacity-30 disabled:grayscale text-white rounded-2xl flex items-center justify-center gap-2 transition-all font-bold text-sm shadow-xl shadow-blue-500/20 active:scale-[0.98] group"
                >
                  {isProcessing ? (
                    <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Replace className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                      Execute
                    </>
                  )}
                </button>

                <button
                  onClick={clearResults}
                  disabled={(results.length === 0 && patterns.length === 0) || isProcessing}
                  title="Clear Records"
                  className="w-full sm:w-auto px-6 py-3.5 bg-zinc-800 disabled:opacity-30 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-2xl transition-all border border-white/5 active:scale-95 shadow-lg flex items-center justify-center group"
                >
                  <Trash2 className="w-5 h-5 group-hover:text-red-400 transition-colors" />
                </button>
              </div>
            </div>
      </section>

      <section className="glass-panel rounded-3xl p-6 flex flex-col shadow-2xl border-white/5 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-zinc-500/10 rounded-xl">
                <FileText className="w-5 h-5 text-zinc-400" />
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Active Operation Queue</h3>
            </div>
            <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-zinc-500 uppercase tracking-widest border border-white/5">
              {patterns.length} Steps
            </span>
          </div>

          <div className="space-y-2 overflow-y-auto pr-2 custom-scrollbar min-h-[420px] max-h-[58vh]">
            {patterns.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-3 py-16 grayscale opacity-40">
                <FileSearch className="w-12 h-12" />
                <p className="text-xs font-medium uppercase tracking-wider">No operations queued</p>
              </div>
            ) : (
              patterns.map((pattern, index) => (
                <div key={index} className="group flex items-center gap-3 p-3 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition-all animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="w-7 h-7 rounded-lg bg-zinc-800/80 flex items-center justify-center text-[10px] font-bold text-zinc-400 shrink-0">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest w-12 shrink-0">Search:</span>
                      <code className="text-[11px] text-blue-400 font-mono bg-blue-500/5 px-2 py-1 rounded truncate flex-1">{pattern.search}</code>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest w-12 shrink-0">Replace:</span>
                      <code className="text-[11px] text-emerald-400 font-mono bg-emerald-500/5 px-2 py-1 rounded truncate flex-1">{pattern.replace}</code>
                    </div>
                  </div>
                  <button onClick={() => removePattern(index)} className="p-2 text-zinc-600 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all active:scale-95">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
      </section>

      {results.length > 0 && (
        <div className="space-y-3 max-h-[200px] overflow-y-auto custom-scrollbar pr-2 pb-4">
          {results.map((result, index) => (
            <div
              key={index}
              className={cn(
                'p-5 rounded-2xl flex items-center gap-4 border animate-in slide-in-from-top-4 duration-500 shadow-xl',
                result.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : result.type === 'error'
                    ? 'bg-red-500/10 border-red-500/20 text-red-400'
                    : 'bg-blue-500/10 border-blue-500/20 text-blue-400',
              )}
            >
              {result.type === 'success' ? <CheckCircle2 className="w-6 h-6 flex-shrink-0" /> : <AlertCircle className="w-6 h-6 flex-shrink-0" />}
              <p className="font-semibold">{result.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

export default SearchReplaceView;