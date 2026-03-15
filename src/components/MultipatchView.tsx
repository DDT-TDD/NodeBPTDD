import { forwardRef, useImperativeHandle, useState } from 'react';
import { Plus, Trash2, Layers, CheckCircle2, AlertCircle, Replace, MapPin, FolderOpen } from 'lucide-react';
import { applyAddressPatch, applySearchReplace, ensureEqualPatternLength, validatePattern } from '../core/patcher';
import type { MultipatchSessionData, PatchAction, SessionViewHandle } from '../core/config';

function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(' ');
}

interface Props {
  addNotification: (type: 'success' | 'error' | 'info', message: string) => void;
  backupEnabled: boolean;
}

const MultipatchView = forwardRef<SessionViewHandle<MultipatchSessionData>, Props>(function MultipatchView(
  { addNotification, backupEnabled }: Props,
  ref,
) {
  const [actions, setActions] = useState<PatchAction[]>([]);
  const [targetFile, setTargetFile] = useState('');
  const [results, setResults] = useState<Array<{ type: 'success' | 'error'; message: string }>>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  useImperativeHandle(ref, () => ({
    saveData: () => ({
      targetFile,
      actions,
      results,
    }),
    loadData: (data) => {
      setTargetFile(data?.targetFile ?? '');
      setActions(data?.actions ?? []);
      setResults(data?.results ?? []);
    },
  }), [actions, results, targetFile]);

  const clearResults = () => {
    setResults([]);
  };

  const browseFile = async () => {
    const result = await window.ipcRenderer.invoke('show-open-dialog', {
      properties: ['openFile'],
      filters: [{ name: 'All Files', extensions: ['*'] }],
    });
    if (!result.canceled && result.filePaths.length > 0) {
      setTargetFile(result.filePaths[0]);
    }
  };

  const addAction = (type: PatchAction['type']) => {
    if (type === 'replace') {
      setActions([...actions, { type: 'replace', search: '', replace: '' }]);
      return;
    }

    setActions([...actions, { type: 'address', address: '', newBytes: '' }]);
  };

  const updateAction = (index: number, data: Partial<PatchAction>) => {
    const updatedActions = [...actions];
    updatedActions[index] = { ...updatedActions[index], ...data } as PatchAction;
    setActions(updatedActions);
  };

  const removeAction = (index: number) => {
    setActions(actions.filter((_, actionIndex) => actionIndex !== index));
  };

  const runMultipatch = async () => {
    if (!targetFile || actions.length === 0) return;

    setIsProcessing(true);
    try {
      const data = await window.ipcRenderer.invoke('read-file', targetFile);
      let uint8Data = new Uint8Array(data);
      let replacementHits = 0;

      for (const action of actions) {
        if (action.type === 'replace') {
          if (!validatePattern(action.search) || !validatePattern(action.replace)) {
            throw new Error('Every search/replace action must use valid hex byte patterns.');
          }

          ensureEqualPatternLength(action.search, action.replace);
          const { patchedData, occurrences } = applySearchReplace(uint8Data, action.search, action.replace);
          uint8Data = patchedData;
          replacementHits += occurrences.length;
        } else {
          if (!validatePattern(action.newBytes)) {
            throw new Error('Every address patch must use valid hex byte patterns.');
          }

          uint8Data = applyAddressPatch(uint8Data, action.address, action.newBytes);
        }
      }

      if (backupEnabled) {
        await window.ipcRenderer.invoke('backup-file', targetFile);
        addNotification('info', 'Safety backup created successfully.');
      }

      await window.ipcRenderer.invoke('write-file', targetFile, uint8Data);
      const message = `Batch operation complete: ${actions.length} transformations applied, ${replacementHits} replacement hits written.`;
      setResults([{ type: 'success', message }]);
      addNotification('success', message);
    } catch (error: any) {
      const message = `Multipatch Engine Error: ${error.message}`;
      setResults([{ type: 'error', message }]);
      addNotification('error', message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <section className="glass-panel rounded-3xl p-8 space-y-6 shadow-2xl border-white/5 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-3xl -translate-y-16 translate-x-16 group-hover:bg-blue-600/10 transition-colors duration-700" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2 flex-1 w-full">
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Active Batch Target</label>
            <div className="flex gap-3">
              <input type="text" value={targetFile} readOnly placeholder="Select binary for batch process..." className="flex-1 bg-black/40 border border-white/5 rounded-2xl px-5 py-3.5 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none cursor-default" />
              <button onClick={browseFile} className="px-6 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl flex items-center gap-2 transition-all font-semibold shadow-lg active:scale-95 border border-white/5 whitespace-nowrap">
                <FolderOpen className="w-4 h-4 text-blue-400" />
                Browse
              </button>
            </div>
          </div>
          {actions.length > 0 && (
            <div className="flex gap-3 w-full md:w-auto">
              <button
                onClick={runMultipatch}
                disabled={isProcessing || !targetFile}
                className="flex-1 md:w-auto px-10 py-5 premium-gradient disabled:opacity-30 disabled:grayscale text-white rounded-2xl flex items-center justify-center gap-3 transition-all font-bold text-base shadow-2xl shadow-blue-500/20 active:scale-[0.98] group"
              >
                {isProcessing ? (
                  <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Layers className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    Execute Sequence
                  </>
                )}
              </button>
              <button
                onClick={clearResults}
                disabled={results.length === 0 || isProcessing}
                title="Clear Records"
                className="px-6 bg-zinc-800 disabled:opacity-30 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-2xl transition-all border border-white/5 active:scale-95 shadow-lg flex items-center justify-center group"
              >
                <Trash2 className="w-5 h-5 group-hover:text-red-400 transition-colors" />
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 outline-none">
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-3 mb-2 px-1">
            <div className="p-2 bg-zinc-500/10 rounded-xl">
              <Plus className="w-4 h-4 text-zinc-400" />
            </div>
            <h3 className="text-sm font-bold text-white tracking-widest uppercase">Append Action</h3>
          </div>
          <button onClick={() => addAction('replace')} className="w-full py-6 bg-zinc-900 border border-zinc-800 rounded-3xl hover:bg-zinc-800 transition-all flex flex-col items-center gap-3 group shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-110 group-hover:bg-blue-500/20 transition-all">
              <Replace className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Search & Replace</span>
          </button>
          <button onClick={() => addAction('address')} className="w-full py-6 bg-zinc-900 border border-zinc-800 rounded-3xl hover:bg-zinc-800 transition-all flex flex-col items-center gap-3 group shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/10 flex items-center justify-center text-purple-400 group-hover:scale-110 group-hover:bg-purple-500/20 transition-all">
              <MapPin className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Manual Offset</span>
          </button>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between px-1 mb-2">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-zinc-500/10 rounded-xl">
                <Layers className="w-4 h-4 text-zinc-400" />
              </div>
              <h3 className="text-sm font-bold text-white tracking-widest uppercase">Sequence Pipeline</h3>
            </div>
            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest bg-white/5 px-2 py-1 rounded-full border border-white/5">{actions.length} Actions</span>
          </div>

          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar pb-8">
            {actions.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-zinc-700 bg-white/5 rounded-3xl border-2 border-dashed border-white/5 grayscale opacity-40">
                <Layers className="w-12 h-12 mb-4" />
                <p className="font-medium">Pipeline is empty. Add actions from the sidebar.</p>
              </div>
            ) : (
              actions.map((action, index) => (
                <div key={index} className="glass-panel rounded-3xl p-6 flex gap-6 items-center group relative border-white/5 hover:border-white/10 transition-all animate-in slide-in-from-right-4 duration-300">
                  <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg', action.type === 'replace' ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400')}>
                    {action.type === 'replace' ? <Replace className="w-6 h-6" /> : <MapPin className="w-6 h-6" />}
                  </div>

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {action.type === 'replace' ? (
                      <>
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-zinc-600 uppercase px-1">Search</span>
                          <input
                            placeholder="Hex Pattern"
                            value={action.search}
                            onChange={(event) => updateAction(index, { search: event.target.value.toUpperCase() })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-zinc-300 focus:border-blue-500/30 outline-none uppercase"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-zinc-600 uppercase px-1">Replace</span>
                          <input
                            placeholder="Hex Replacement"
                            value={action.replace}
                            onChange={(event) => updateAction(index, { replace: event.target.value.toUpperCase() })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-zinc-300 focus:border-emerald-500/30 outline-none uppercase"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-zinc-600 uppercase px-1">Address</span>
                          <input
                            placeholder="Offset (0x...)"
                            value={action.address}
                            onChange={(event) => updateAction(index, { address: event.target.value.toUpperCase() })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-zinc-300 focus:border-purple-500/30 outline-none uppercase"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-zinc-600 uppercase px-1">Values</span>
                          <input
                            placeholder="Hex Bytes"
                            value={action.newBytes}
                            onChange={(event) => updateAction(index, { newBytes: event.target.value.toUpperCase() })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-xs font-mono text-zinc-300 focus:border-purple-500/30 outline-none uppercase"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <button onClick={() => removeAction(index)} className="p-3 text-zinc-700 hover:text-red-400 hover:bg-red-400/10 rounded-2xl transition-all">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {results.map((result, index) => (
        <div
          key={index}
          className={cn(
            'p-5 rounded-3xl flex items-center gap-4 border animate-in slide-in-from-top-4 duration-500 shadow-2xl',
            result.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400',
          )}
        >
          {result.type === 'success' ? <CheckCircle2 className="w-6 h-6 shrink-0" /> : <AlertCircle className="w-6 h-6 shrink-0" />}
          <p className="font-bold">{result.message}</p>
        </div>
      ))}
    </div>
  );
});

export default MultipatchView;