import { forwardRef, useImperativeHandle, useState } from 'react';
import { FolderOpen, Play, CheckCircle2, Diff, ArrowRight, FileSignature, Clock, Trash2, MapPin } from 'lucide-react';
import { compareFiles, type FileDifference } from '../core/patcher';
import type { AddressPatchQueueEntry, CompareFilesSessionData, SessionViewHandle } from '../core/config';

interface Props {
  addNotification: (type: 'success' | 'error' | 'info', message: string) => void;
  onSendToAddressPatch?: (entries: AddressPatchQueueEntry[]) => void;
}

const CompareFilesView = forwardRef<SessionViewHandle<CompareFilesSessionData>, Props>(function CompareFilesView({ addNotification, onSendToAddressPatch }: Props, ref) {
  const [file1Path, setFile1Path] = useState('');
  const [file2Path, setFile2Path] = useState('');
  const [differences, setDifferences] = useState<FileDifference[]>([]);
  const [sizeDifference, setSizeDifference] = useState<{ file1Size: number; file2Size: number } | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [isCompared, setIsCompared] = useState(false);

  useImperativeHandle(ref, () => ({
    saveData: () => ({
      file1Path,
      file2Path,
      differences,
      isCompared,
      sizeDifference,
    }),
    loadData: (data) => {
      setFile1Path(data?.file1Path ?? '');
      setFile2Path(data?.file2Path ?? '');
      setDifferences(data?.differences ?? []);
      setIsCompared(data?.isCompared ?? false);
      setSizeDifference(data?.sizeDifference ?? null);
    },
  }), [differences, file1Path, file2Path, isCompared, sizeDifference]);

  const clearResults = () => {
    setDifferences([]);
    setSizeDifference(null);
    setIsCompared(false);
  };

  const browseFile = async (setPath: (path: string) => void) => {
    const result = await window.ipcRenderer.invoke('show-open-dialog', {
      properties: ['openFile'],
      filters: [{ name: 'All Files', extensions: ['*'] }],
    });
    if (!result.canceled && result.filePaths.length > 0) {
      setPath(result.filePaths[0]);
    }
  };

  const runComparison = async () => {
    if (!file1Path || !file2Path) return;

    setIsComparing(true);
    try {
      const data1 = await window.ipcRenderer.invoke('read-file', file1Path);
      const data2 = await window.ipcRenderer.invoke('read-file', file2Path);

      const result = compareFiles(new Uint8Array(data1), new Uint8Array(data2));
      setDifferences(result.differences);
      setSizeDifference(result.sizeDifference);
      setIsCompared(true);

      if (result.differences.length === 0 && !result.sizeDifference) {
        addNotification('success', 'Binaries are bit-identical.');
      } else {
        addNotification('info', `Comparison complete: ${result.differences.length} differing byte positions found.`);
      }
    } catch (error: any) {
      addNotification('error', `Comparison failed: ${error.message}`);
    } finally {
      setIsComparing(false);
    }
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="glass-panel rounded-3xl p-6 space-y-5 shadow-2xl border-white/5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-3xl -translate-y-16 translate-x-16 group-hover:bg-blue-600/10 transition-colors duration-700" />

          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-500/10 rounded-xl">
              <Diff className="w-5 h-5 text-blue-400" />
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">Binary Comparison Setup</h3>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Original Binary</label>
              <div className="flex gap-3">
                <input type="text" value={file1Path} readOnly placeholder="Select base file..." className="flex-1 bg-black/40 border border-white/5 rounded-2xl px-5 py-3.5 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none cursor-default" />
                <button onClick={() => browseFile(setFile1Path)} className="p-3.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl border border-white/5 active:scale-95 transition-all">
                  <FolderOpen className="w-5 h-5 text-blue-400" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Modified Binary</label>
              <div className="flex gap-3">
                <input type="text" value={file2Path} readOnly placeholder="Select target file..." className="flex-1 bg-black/40 border border-white/5 rounded-2xl px-5 py-3.5 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none cursor-default" />
                <button onClick={() => browseFile(setFile2Path)} className="p-3.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl border border-white/5 active:scale-95 transition-all">
                  <FolderOpen className="w-5 h-5 text-purple-400" />
                </button>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={runComparison}
                disabled={isComparing || !file1Path || !file2Path}
                className="flex-1 py-5 premium-gradient disabled:opacity-30 disabled:grayscale text-white rounded-2xl flex items-center justify-center gap-3 transition-all font-bold text-base shadow-2xl shadow-blue-500/20 active:scale-[0.98] group"
              >
                {isComparing ? (
                  <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Play className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    Perform Deep Comparison
                  </>
                )}
              </button>

              <button
                onClick={clearResults}
                disabled={!isCompared || isComparing}
                title="Clear Records"
                className="px-6 bg-zinc-800 disabled:opacity-30 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-2xl transition-all border border-white/5 active:scale-95 shadow-lg flex items-center justify-center group"
              >
                <Trash2 className="w-5 h-5 group-hover:text-red-400 transition-colors" />
              </button>
            </div>

            {differences.length > 0 && onSendToAddressPatch && (
              <button
                onClick={() => {
                  const entries: AddressPatchQueueEntry[] = differences.map((d) => ({
                    address: d.offset.toString(16).toUpperCase().padStart(8, '0'),
                    newBytes: d.val2.toString(16).toUpperCase().padStart(2, '0'),
                    expectedBytes: d.val1.toString(16).toUpperCase().padStart(2, '0'),
                  }));
                  onSendToAddressPatch(entries);
                }}
                className="w-full py-3.5 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/20 text-purple-400 rounded-2xl flex items-center justify-center gap-2 transition-all font-bold text-xs active:scale-95"
              >
                <MapPin className="w-4 h-4" />
                Pass All Differences to Address Patch ({differences.length} entries)
              </button>
            )}
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6 flex flex-col shadow-2xl border-white/5 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-xl">
                <FileSignature className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Divergence Report</h3>
            </div>
            <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-emerald-500 uppercase tracking-widest border border-emerald-500/20">
              {differences.length} Diff Points
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-2 custom-scrollbar min-h-[420px] max-h-[62vh]">
            {!isCompared ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-4 py-20 grayscale opacity-40">
                <Clock className="w-16 h-16" />
                <p className="text-sm font-medium">Ready for divergence analysis</p>
              </div>
            ) : differences.length === 0 && !sizeDifference ? (
              <div className="h-full flex flex-col items-center justify-center text-emerald-500/40 space-y-4 py-20 grayscale-0">
                <CheckCircle2 className="w-16 h-16" />
                <p className="text-sm font-bold uppercase tracking-widest">Binaries are Bit-Identical</p>
              </div>
            ) : (
              <div className="space-y-3 pb-4">
                {sizeDifference && (
                  <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-300 font-medium">
                    Size mismatch detected: source {sizeDifference.file1Size} bytes, destination {sizeDifference.file2Size} bytes.
                  </div>
                )}
                {differences.map((diff, index) => (
                  <div key={index} className="flex items-center justify-between gap-6 p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition-all animate-in fade-in slide-in-from-right-4 duration-300 group">
                    <div className="font-mono text-[13px] text-zinc-500 flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold text-zinc-700 tracking-tighter">Offset</span>
                      <span className="text-zinc-300 group-hover:text-blue-400 transition-colors">0x{diff.offset.toString(16).toUpperCase().padStart(8, '0')}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] text-zinc-700 font-bold mb-1">SRC</span>
                        <span className="text-red-400 bg-red-400/10 px-2 py-1 rounded-lg text-xs">0x{diff.val1.toString(16).toUpperCase().padStart(2, '0')}</span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-zinc-700 mt-3" />
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] text-zinc-700 font-bold mb-1">DST</span>
                        <span className="text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-lg text-xs">0x{diff.val2.toString(16).toUpperCase().padStart(2, '0')}</span>
                      </div>
                    </div>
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

export default CompareFilesView;