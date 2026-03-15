import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { FolderOpen, Plus, Trash2, Play, CheckCircle2, AlertCircle, Hash, MapPin, MousePointer2, Eye } from 'lucide-react';
import { applyAddressPatch, validatePattern } from '../core/patcher';
import type { AddressPatchQueueEntry, AddressPatchSessionData, SessionViewHandle } from '../core/config';

function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(' ');
}

interface Props {
  incomingAddress?: string;
  incomingAddressToken?: number;
  incomingQueueEntries?: AddressPatchQueueEntry[];
  incomingQueueToken?: number;
  addNotification: (type: 'success' | 'error' | 'info', message: string) => void;
  backupEnabled: boolean;
}

const AddressPatchView = forwardRef<SessionViewHandle<AddressPatchSessionData>, Props>(function AddressPatchView(
  { incomingAddress, incomingAddressToken, incomingQueueEntries, incomingQueueToken, addNotification, backupEnabled }: Props,
  ref,
) {
  const [filePath, setFilePath] = useState('');
  const [address, setAddress] = useState('');
  const [newBytes, setNewBytes] = useState('');
  const [expectedBytes, setExpectedBytes] = useState('');
  const [patchQueue, setPatchQueue] = useState<AddressPatchQueueEntry[]>([]);
  const [results, setResults] = useState<Array<{ type: 'success' | 'error' | 'info'; message: string }>>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // Receive single address from Search Bytes
  useEffect(() => {
    if (incomingAddressToken && incomingAddress) {
      setAddress(incomingAddress);
    }
  }, [incomingAddress, incomingAddressToken]);

  // Receive batch queue from Compare Files
  useEffect(() => {
    if (incomingQueueToken && incomingQueueEntries && incomingQueueEntries.length > 0) {
      setPatchQueue((prev) => [...prev, ...incomingQueueEntries]);
      addNotification('info', `${incomingQueueEntries.length} difference(s) added to patch queue.`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingQueueToken]);

  useImperativeHandle(ref, () => ({
    saveData: () => ({
      filePath,
      address,
      newBytes,
      expectedBytes,
      patchQueue,
      results,
    }),
    loadData: (data) => {
      setFilePath(data?.filePath ?? '');
      setAddress(data?.address ?? '');
      setNewBytes(data?.newBytes ?? '');
      setExpectedBytes(data?.expectedBytes ?? '');
      setPatchQueue(data?.patchQueue ?? []);
      setResults(data?.results ?? []);
    },
  }), [address, expectedBytes, filePath, newBytes, patchQueue, results]);

  const clearResults = () => setResults([]);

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

  const addToQueue = () => {
    if (!address || !newBytes) {
      addNotification('error', 'Address and replacement bytes are required.');
      return;
    }
    if (!validatePattern(newBytes)) {
      addNotification('error', 'Replacement bytes must be a valid hex byte sequence.');
      return;
    }
    if (expectedBytes.trim() && !validatePattern(expectedBytes)) {
      addNotification('error', 'Expected bytes must be a valid hex byte sequence.');
      return;
    }
    if (expectedBytes.trim()) {
      const nb = newBytes.replace(/\s/g, '').length;
      const eb = expectedBytes.replace(/\s/g, '').length;
      if (nb !== eb) {
        addNotification('error', 'Expected bytes length must match replacement bytes length.');
        return;
      }
    }
    setPatchQueue((prev) => [...prev, { address, newBytes, expectedBytes }]);
    setAddress('');
    setNewBytes('');
    setExpectedBytes('');
    addNotification('info', 'Patch entry added to queue.');
  };

  const removeFromQueue = (index: number) => {
    setPatchQueue((prev) => prev.filter((_, i) => i !== index));
  };

  const applyPatches = async () => {
    if (!filePath) {
      addNotification('error', 'No target binary selected.');
      return;
    }

    const queue: AddressPatchQueueEntry[] | null =
      patchQueue.length > 0
        ? patchQueue
        : address && newBytes
          ? [{ address, newBytes, expectedBytes }]
          : null;

    if (!queue) {
      addNotification('error', 'No patches defined. Add entries to the queue or fill in the address fields.');
      return;
    }

    setIsProcessing(true);
    try {
      const data = await window.ipcRenderer.invoke('read-file', filePath);
      let uint8Data = new Uint8Array(data);

      for (const entry of queue) {
        uint8Data = applyAddressPatch(uint8Data, entry.address, entry.newBytes, entry.expectedBytes || undefined);
      }

      if (backupEnabled) {
        await window.ipcRenderer.invoke('backup-file', filePath);
        addNotification('info', 'Safety backup created successfully.');
      }

      await window.ipcRenderer.invoke('write-file', filePath, uint8Data);
      const message = `${queue.length} address patch(es) applied successfully.`;
      setResults((prev) => [{ type: 'success', message }, ...prev]);
      addNotification('success', message);
    } catch (error: any) {
      const message = `Patch Error: ${error.message}`;
      setResults((prev) => [{ type: 'error', message }, ...prev]);
      addNotification('error', message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* File + input row */}
      <section className="glass-panel rounded-3xl p-6 space-y-5 shadow-2xl border-white/5 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-3xl -translate-y-16 translate-x-16 group-hover:bg-blue-600/10 transition-colors duration-700" />

        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-blue-500/10 rounded-xl">
            <MapPin className="w-5 h-5 text-blue-400" />
          </div>
          <h3 className="text-lg font-bold text-white tracking-tight">Direct Address Modification</h3>
        </div>

        <div className="space-y-4">
          {/* File selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Target Binary</label>
            <div className="flex gap-3">
              <input
                type="text"
                value={filePath}
                readOnly
                placeholder="Select target binary..."
                className="flex-1 bg-black/40 border border-white/5 rounded-2xl px-5 py-3.5 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none cursor-default"
              />
              <button onClick={browseFile} className="px-6 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl flex items-center gap-2 transition-all font-semibold shadow-lg active:scale-95 border border-white/5">
                <FolderOpen className="w-4 h-4 text-blue-400" />
                Browse
              </button>
            </div>
          </div>

          {/* Address + newBytes + expectedBytes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Memory Offset (Hex)</label>
              <div className="relative group">
                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-blue-400 transition-colors" />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value.toUpperCase())}
                  placeholder="00401234"
                  className="w-full bg-black/40 border border-white/5 rounded-2xl pl-12 pr-4 py-3.5 text-sm font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all uppercase"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Replacement Bytes</label>
              <div className="relative group">
                <MousePointer2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-emerald-400 transition-colors" />
                <input
                  type="text"
                  value={newBytes}
                  onChange={(e) => setNewBytes(formatHex(e.target.value))}
                  placeholder="90 90 90"
                  className="w-full bg-black/40 border border-white/5 rounded-2xl pl-12 pr-4 py-3.5 text-sm font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all uppercase"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Expected Bytes (Optional)</label>
              <div className="relative group">
                <Eye className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-amber-400 transition-colors" />
                <input
                  type="text"
                  value={expectedBytes}
                  onChange={(e) => setExpectedBytes(formatHex(e.target.value))}
                  placeholder="Verify before patch"
                  className="w-full bg-black/40 border border-white/5 rounded-2xl pl-12 pr-4 py-3.5 text-sm font-mono text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition-all uppercase"
                />
              </div>
              <p className="text-[10px] text-zinc-600 px-1 italic">Aborts if bytes at address don't match</p>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              onClick={addToQueue}
              disabled={!address || !newBytes}
              className="px-6 py-4 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 hover:text-white rounded-2xl flex items-center gap-2 transition-all font-bold text-sm border border-white/5 active:scale-95 shadow-lg"
            >
              <Plus className="w-4 h-4" />
              Add to Queue
            </button>
            <button
              onClick={applyPatches}
              disabled={isProcessing || !filePath || (patchQueue.length === 0 && (!address || !newBytes))}
              className="flex-1 py-4 premium-gradient disabled:opacity-30 disabled:grayscale text-white rounded-2xl flex items-center justify-center gap-3 transition-all font-bold text-sm shadow-xl active:scale-[0.98] group"
            >
              {isProcessing ? (
                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Play className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  Apply {patchQueue.length > 0 ? `All (${patchQueue.length})` : 'Patch'}
                </>
              )}
            </button>
            <button
              onClick={clearResults}
              disabled={results.length === 0 || isProcessing}
              title="Clear Results"
              className="px-6 py-4 bg-zinc-800 disabled:opacity-30 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-2xl transition-all border border-white/5 active:scale-95 shadow-lg flex items-center justify-center group"
            >
              <Trash2 className="w-5 h-5 group-hover:text-red-400 transition-colors" />
            </button>
          </div>
        </div>
      </section>

      {/* Patch Queue */}
      {patchQueue.length > 0 && (
        <section className="glass-panel rounded-3xl p-6 shadow-2xl border-white/5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 rounded-xl">
                <MapPin className="w-5 h-5 text-purple-400" />
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Patch Queue</h3>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-purple-400 uppercase tracking-widest border border-purple-500/20">
                {patchQueue.length} Entries
              </span>
              <button
                onClick={() => setPatchQueue([])}
                className="px-3 py-1 bg-zinc-800 hover:bg-red-500/10 hover:text-red-400 text-zinc-500 rounded-xl border border-white/5 text-[10px] font-bold uppercase tracking-widest transition-all"
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="space-y-3 max-h-[62vh] min-h-[380px] overflow-y-auto custom-scrollbar pr-2">
            {patchQueue.map((entry, index) => (
              <div key={index} className="flex items-center gap-4 p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition-all group animate-in slide-in-from-right-4 duration-300">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-[10px] font-bold text-purple-400 shrink-0">
                  {index + 1}
                </div>
                <div className="flex-1 grid grid-cols-3 gap-3 font-mono text-xs min-w-0">
                  <div className="space-y-0.5">
                    <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block">Address</span>
                    <span className="text-blue-400 truncate block">{entry.address}</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block">New Bytes</span>
                    <span className="text-emerald-400 truncate block">{entry.newBytes}</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block">Expected</span>
                    <span className={cn('truncate block', entry.expectedBytes ? 'text-amber-400' : 'text-zinc-600')}>
                      {entry.expectedBytes || 'Not set'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => removeFromQueue(index)}
                  className="p-2 text-zinc-700 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar pr-2 pb-4">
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

export default AddressPatchView;