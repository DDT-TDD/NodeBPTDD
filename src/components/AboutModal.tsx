import { X, Github, ExternalLink, Shield, Cpu, Code2 } from 'lucide-react';

const GITHUB_URL = 'https://github.com/DDT-TDD';
const RELEASES_URL = 'https://github.com/DDT-TDD';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const openExternal = (url: string) => {
  window.ipcRenderer.invoke('open-external', url);
};

export default function AboutModal({ isOpen, onClose }: AboutModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-md overflow-hidden glass-panel rounded-3xl shadow-2xl animate-in zoom-in-95 duration-300 border-white/10">
        {/* Decorative Background */}
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-br from-blue-600 to-purple-600 opacity-20 blur-2xl -translate-y-16" />
        <div className="absolute bottom-0 right-0 w-full h-32 bg-gradient-to-br from-blue-600 to-purple-600 opacity-10 blur-2xl translate-y-16" />

        <div className="relative p-8 flex flex-col items-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="mb-6 w-20 h-20 rounded-2xl bg-zinc-800/50 flex items-center justify-center shadow-2xl ring-1 ring-white/20 overflow-hidden">
            <img src="./icon.ico" alt="Logo" className="w-14 h-14 object-contain" />
          </div>

          <h2 className="text-2xl font-bold text-white mb-1 tracking-tight text-center">
            NodeBPTDD
          </h2>
          <p className="text-zinc-400 font-medium mb-1">Binary Patcher Tool</p>
          <p className="text-[11px] text-zinc-600 font-mono mb-6 uppercase tracking-widest">Version 1.0.0</p>

          <div className="w-full space-y-3 mb-6">
            <div className="bg-white/5 border border-white/5 rounded-2xl p-4 grid grid-cols-3 gap-4 text-center">
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-blue-400" />
                </div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Engine</span>
                <span className="text-xs text-zinc-300 font-semibold">Electron 29</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <Code2 className="w-4 h-4 text-purple-400" />
                </div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Stack</span>
                <span className="text-xs text-zinc-300 font-semibold">React / TS</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">License</span>
                <span className="text-xs text-zinc-300 font-semibold">MIT</span>
              </div>
            </div>

            <p className="text-xs text-zinc-500 text-center leading-relaxed">
              A versatile tool for analyzing, comparing, and modifying binary files with precision.
              Supports wildcard patterns, batch operations, session persistence, and integrity checks.
            </p>

            <div className="bg-white/5 border border-white/5 rounded-2xl px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-zinc-500 font-medium">Author</span>
              <span className="text-xs text-zinc-300 font-bold">DDT</span>
            </div>
          </div>

          <div className="flex gap-4 w-full">
            <button
              onClick={() => openExternal(GITHUB_URL)}
              className="flex-1 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl flex items-center justify-center gap-2 transition-all text-sm font-medium border border-white/5 active:scale-95"
            >
              <Github className="w-4 h-4" />
              GitHub
            </button>
            <button
              onClick={() => openExternal(RELEASES_URL)}
              className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl flex items-center justify-center gap-2 transition-all text-sm font-semibold shadow-lg shadow-blue-500/20 active:scale-95"
            >
              Releases
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-white/5 px-8 py-4 border-t border-white/5 flex justify-center">
          <p className="text-[10px] text-zinc-600 uppercase tracking-[0.2em] font-bold">
            © 2026 DDT Core Technologies
          </p>
        </div>
      </div>
    </div>
  );
}
