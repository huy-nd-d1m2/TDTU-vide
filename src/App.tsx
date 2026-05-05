import React, { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { 
  FileCode, Settings, 
  ChevronRight, Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FileUploader } from './components/FileUploader';
import { DisassemblyView } from './components/DisassemblyView';
import { DecompileView } from './components/DecompileView';
import { parseBinaryHeader, BinaryInfo, StringInfo } from './lib/binaryParser';
import { ChatMessage, sendChatMessage, decompileBinaryChunk } from './services/geminiService';
import { disassembleChunk } from './services/disassemblerService';
import { runFileAnalysis, FileAnalysisResult } from './services/analysisService';
import { getUserErrorMessage } from './services/apiError';
import { SettingsModal } from './components/SettingsModal';
import { Group, Panel, Separator } from 'react-resizable-panels';

type ViewMode = 'hex' | 'diss' | 'str' | 'decomp';

type WorkerTask = 'extractStrings' | 'chunkToHex';
type WorkerTaskResult = {
  extractStrings: StringInfo[];
  chunkToHex: { hex: string; isAllZero: boolean };
};

const LazyHexViewer = lazy(() => import('./components/HexViewer').then((module) => ({ default: module.HexViewer })));
const LazyFileAnalysisPanel = lazy(() =>
  import('./components/FileAnalysisPanel').then((module) => ({ default: module.FileAnalysisPanel }))
);
const LazyStringsView = lazy(() => import('./components/StringsView').then((module) => ({ default: module.StringsView })));
const LazyChatPanel = lazy(() => import('./components/ChatPanel').then((module) => ({ default: module.ChatPanel })));

export default function App() {
  const [file, setFile] = useState<{ buffer: ArrayBuffer, name: string } | null>(null);
  const [binaryInfo, setBinaryInfo] = useState<BinaryInfo | null>(null);
  const [stringsInfo, setStringsInfo] = useState<StringInfo[]>([]);
  const [activeMode, setActiveMode] = useState<ViewMode>('diss');
  const [selectedSectionIdx, setSelectedSectionIdx] = useState<number>(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [fileAnalysis, setFileAnalysis] = useState<FileAnalysisResult | null>(null);
  
  const [disassemblyText, setDisassemblyText] = useState<string>('');
  const [isDisassembling, setIsDisassembling] = useState(false);
  
  const [pseudocode, setPseudocode] = useState<string>('');
  const [isDecompiling, setIsDecompiling] = useState(false);
  
  const [rightTab, setRightTab] = useState<'insights' | 'chat'>('insights');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isChatting, setIsChatting] = useState(false);
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [isExtractingStrings, setIsExtractingStrings] = useState(false);
  const [hasStringsLoaded, setHasStringsLoaded] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const pendingWorkerTasksRef = useRef(new Map<number, { resolve: (value: unknown) => void; reject: (reason?: unknown) => void }>());
  const workerTaskIdRef = useRef(0);
  const fileLoadIdRef = useRef(0);

  useEffect(() => {
    const worker = new Worker(new URL('./workers/binaryWorker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<{ id: number; error?: string }>) => {
      const { id, ...payload } = event.data;
      const pending = pendingWorkerTasksRef.current.get(id);
      if (!pending) return;

      pendingWorkerTasksRef.current.delete(id);
      if ('error' in payload && payload.error) {
        pending.reject(new Error(payload.error));
        return;
      }

      pending.resolve(payload);
    };

    worker.onerror = () => {
      for (const pending of pendingWorkerTasksRef.current.values()) {
        pending.reject(new Error('Binary worker crashed.'));
      }
      pendingWorkerTasksRef.current.clear();
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
      for (const pending of pendingWorkerTasksRef.current.values()) {
        pending.reject(new Error('Binary worker terminated.'));
      }
      pendingWorkerTasksRef.current.clear();
    };
  }, []);

  const runWorkerTask = useCallback(
    <T extends WorkerTask>(
      type: T,
      buffer: ArrayBuffer,
      minLength?: number
    ): Promise<WorkerTaskResult[T]> => {
      const worker = workerRef.current;
      if (!worker) {
        return Promise.reject(new Error('Binary worker is unavailable.'));
      }

      const id = ++workerTaskIdRef.current;
      return new Promise<WorkerTaskResult[T]>((resolve, reject) => {
        pendingWorkerTasksRef.current.set(id, { resolve, reject });

        if (type === 'extractStrings') {
          worker.postMessage({ id, type, buffer, minLength }, [buffer]);
          return;
        }

        worker.postMessage({ id, type, buffer }, [buffer]);
      });
    },
    []
  );

  const handleFileLoaded = useCallback((buffer: ArrayBuffer, name: string) => {
    const fileLoadId = ++fileLoadIdRef.current;
    setUiError(null);
    setFile({ buffer, name });

    const info = parseBinaryHeader(buffer);
    setBinaryInfo(info);

    setStringsInfo([]);
    setIsExtractingStrings(true);
    setHasStringsLoaded(false);

    void (async () => {
      try {
        const payload = await runWorkerTask('extractStrings', buffer.slice(0), 4);
        if (fileLoadId !== fileLoadIdRef.current) return;
        setStringsInfo(payload);
        setHasStringsLoaded(true);
      } catch (error) {
        if (fileLoadId !== fileLoadIdRef.current) return;
        setStringsInfo([]);
        setUiError(`String extraction failed: ${getUserErrorMessage(error)}`);
      } finally {
        if (fileLoadId === fileLoadIdRef.current) {
          setIsExtractingStrings(false);
        }
      }
    })();

    setFileAnalysis(null);
    setDisassemblyText('');
    setPseudocode('');
    setSelectedSectionIdx(0);
  }, [runWorkerTask]);

  const runAnalysis = async () => {
    if (!file) return;
    setIsAnalyzing(true);
    setUiError(null);
    setRightTab('insights');
    
    try {
      // Run comprehensive file analysis (static + AI summary)
      const result = await runFileAnalysis(file.buffer, file.name, true);
      setFileAnalysis(result);
    } catch (err) {
      setUiError(`File analysis failed: ${getUserErrorMessage(err)}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fetchDisassembly = async () => {
      if (!file || !binaryInfo || binaryInfo.sections.length === 0) return;
      
      const section = binaryInfo.sections[selectedSectionIdx];
      if (!section) return;
      try {
        const chunk = file.buffer.slice(section.offset, section.offset + Math.min(section.size, 4096));
        const { hex } = await runWorkerTask('chunkToHex', chunk);
        if (cancelled) return;

        if (!hex) {
          setDisassemblyText('; Empty section');
          return;
        }

        setIsDisassembling(true);
        setUiError(null);
        const result = await disassembleChunk(hex, binaryInfo.architecture, section.addr);
        if (cancelled) return;
        setDisassemblyText(result.assembly);
      } catch (err) {
        if (cancelled) return;
        setUiError(`Disassembly failed: ${getUserErrorMessage(err)}`);
        setDisassemblyText('; Failed to automatically disassemble this section.');
      } finally {
        if (cancelled) return;
        setIsDisassembling(false);
      }
    };

    void fetchDisassembly();
    // Clear pseudocode on section change
    setPseudocode('');
    return () => {
      cancelled = true;
    };
  }, [file, binaryInfo, selectedSectionIdx, runWorkerTask]);

  useEffect(() => {
    // Only run when switching to decomp mode or changing section
    // Do NOT include isDecompiling in deps to avoid re-trigger loops
    if (activeMode !== 'decomp') return;

    let cancelled = false;

    const fetchPseudocode = async () => {
      if (!file || !binaryInfo || binaryInfo.sections.length === 0) return;
      
      const section = binaryInfo.sections[selectedSectionIdx];
      if (!section) return;

      try {
        const chunk = file.buffer.slice(section.offset, section.offset + Math.min(section.size, 4096));
        const { hex, isAllZero } = await runWorkerTask('chunkToHex', chunk);
        if (cancelled) return;

        if (!hex || isAllZero) {
          setPseudocode('// Empty or zero-filled section — no code to decompile.');
          return;
        }

        setIsDecompiling(true);
        setUiError(null);
        setPseudocode('');
        const result = await decompileBinaryChunk(hex, binaryInfo.architecture, binaryInfo.type);
        if (cancelled) return;
        setPseudocode(result.pseudocode || '// Decompilation returned no output.');
      } catch (err) {
        if (cancelled) return;
        setUiError(`Decompile failed: ${getUserErrorMessage(err)}`);
        setPseudocode('// Failed to decompile this section.');
      } finally {
        if (cancelled) return;
        setIsDecompiling(false);
      }
    };

    void fetchPseudocode();
    return () => {
      cancelled = true;
    };
  }, [activeMode, file, binaryInfo, selectedSectionIdx, runWorkerTask]);

  const handleSendChat = useCallback(async (userMessage: string) => {
    if (!userMessage.trim() || isChatting) return;

    const newMessage: ChatMessage = { role: 'user', content: userMessage };
    const updatedHistory = [...chatHistory, newMessage];
    setChatHistory(updatedHistory);
    setIsChatting(true);
    setUiError(null);
    setRightTab('chat');

    try {
      // Build context only when a binary is loaded
      const currentSection = binaryInfo?.sections[selectedSectionIdx];
      const context = binaryInfo ? {
        architecture: binaryInfo.architecture,
        fileType: binaryInfo.type,
        sectionName: currentSection?.name ?? null,
        sectionAddress: currentSection?.addr != null ? `0x${currentSection.addr.toString(16)}` : null,
        currentDisassembly: disassemblyText ? disassemblyText.substring(0, 2000) : null,
        currentPseudocode: pseudocode ? pseudocode.substring(0, 1000) : null,
      } : null;

      const result = await sendChatMessage(userMessage, chatHistory, context ?? undefined);
      if (!result?.reply) throw new Error('Empty reply from AI');
      setChatHistory([...updatedHistory, { role: 'model', content: result.reply }]);
    } catch (err) {
       const errorMessage = getUserErrorMessage(err);
       setUiError(`Chat failed: ${errorMessage}`);
       setChatHistory([...updatedHistory, { role: 'model', content: `Sorry, request failed. ${errorMessage}` }]);
    } finally {
      setIsChatting(false);
    }
  }, [binaryInfo, chatHistory, disassemblyText, isChatting, pseudocode, selectedSectionIdx]);

  if (!file) {
    return (
      <div className="h-screen w-screen bg-brand-background overflow-hidden">
        <FileUploader onFileLoaded={handleFileLoaded} />
      </div>
    );
  }

  const currentSection = binaryInfo?.sections[selectedSectionIdx];
  const currentSectionBuffer = useMemo(
    () => file.buffer.slice(currentSection?.offset || 0),
    [file.buffer, currentSection?.offset]
  );

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-brand-background text-[#E0E0E0] selection:bg-brand-primary/30">
        
        {/* Header Bar */}
        <header className="h-12 border-b border-brand-border bg-brand-surface flex items-center px-4 gap-6 relative z-10 shrink-0">
            <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-brand-primary rounded flex items-center justify-center font-bold text-xs ring-1 ring-white/10">
                    Æ
                </div>
                <span className="font-semibold text-sm tracking-tight">NOVA.RE <span className="text-text-muted font-normal ml-1">v3.1.0</span></span>
            </div>

            <div className="h-6 w-px bg-brand-border mx-2" />

            <div className="flex flex-1 items-center gap-6 overflow-hidden">
                <div className="flex items-center gap-2 group cursor-default min-w-0">
                    <FileCode size={14} className="text-text-muted shrink-0" />
                    <span className="text-xs font-medium truncate text-text-dim group-hover:text-white transition-opacity">{file.name}</span>
                </div>
                <div className="flex gap-4 text-[10px] text-text-muted uppercase tracking-widest">
                    <span>Arch: <span className="text-text-dim">{binaryInfo?.architecture}</span></span>
                    <span>Format: <span className="text-text-dim">{binaryInfo?.type}</span></span>
                    <span>Entry: <span className="text-text-dim">0x{binaryInfo?.entryPoint.toString(16)}</span></span>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-brand-surface-light px-3 py-1 rounded border border-brand-border">
                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-text-dim">Copilot Online</span>
                </div>

                <div className="flex bg-brand-surface-light p-1 rounded border border-brand-border h-8">
                    <button 
                        onClick={() => setActiveMode('diss')}
                        className={`px-3 rounded text-[11px] font-bold transition-all ${activeMode === 'diss' ? 'bg-white/10 text-white' : 'text-text-muted hover:text-white'}`}
                    >
                        ASM
                    </button>
                    <button 
                        onClick={() => setActiveMode('hex')}
                        className={`px-3 rounded text-[11px] font-bold transition-all ${activeMode === 'hex' ? 'bg-white/10 text-white' : 'text-text-muted hover:text-white'}`}
                    >
                        HEX
                    </button>
                    <button 
                        onClick={() => setActiveMode('decomp')}
                        className={`px-3 rounded text-[11px] font-bold transition-all ${activeMode === 'decomp' ? 'bg-white/10 text-white' : 'text-text-muted hover:text-white'}`}
                    >
                        DECOMP
                    </button>
                    <button 
                        onClick={() => setActiveMode('str')}
                        className={`px-3 rounded text-[11px] font-bold transition-all ${activeMode === 'str' ? 'bg-white/10 text-white' : 'text-text-muted hover:text-white'}`}
                    >
                        STRINGS
                    </button>
                </div>

                <button 
                    onClick={runAnalysis}
                    disabled={isAnalyzing}
                    className="flex items-center gap-2 bg-brand-primary px-4 h-8 rounded text-white font-bold text-[11px] hover:bg-brand-primary-hover transition-all disabled:opacity-50"
                >
                    <Activity size={14} className={isAnalyzing ? 'animate-spin' : ''} />
                    {isAnalyzing ? 'ANALYZING...' : 'ANALYZE BINARY'}
                </button>
                <button 
                    onClick={() => setIsSettingsOpen(true)}
                    className="w-8 h-8 rounded border border-brand-border flex items-center justify-center text-text-muted hover:text-white cursor-pointer transition-colors bg-brand-surface-light"
                >
                    <Settings size={16} />
                </button>
            </div>
        </header>

        {/* Sub-Header Info Bar */}
        <div className="h-8 bg-[#1A1A23] border-b border-brand-border flex items-center px-4 justify-between shrink-0">
            <div className="flex gap-4 text-[10px] text-text-muted uppercase tracking-widest">
                <span>Section: <span className="text-text-dim">{currentSection?.name || 'NONE'}</span></span>
                <span>Address: <span className="text-text-dim">0x{(currentSection?.addr || 0).toString(16)}</span></span>
            </div>
            <div className="w-64 h-2 bg-brand-border rounded-full overflow-hidden flex">
                <div className="h-full bg-blue-500 w-[40%]"></div>
                <div className="h-full bg-red-500 w-[15%]"></div>
                <div className="h-full bg-green-500 w-[25%]"></div>
                <div className="h-full bg-gray-600 w-[20%]"></div>
            </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex overflow-hidden relative z-0">
          <Group orientation="horizontal" id="novare-layout">
            
            {/* Sidebar: Segments */}
            <Panel defaultSize={15} minSize={10} maxSize={30} className="bg-[#12121A] flex flex-col shrink-0 relative z-10 border-r border-brand-border">
                <aside className="h-full flex flex-col">
                <div className="p-3 text-[10px] font-bold text-text-muted uppercase tracking-widest flex justify-between items-center">
                    Segments
                    <span className="bg-brand-surface-light px-1 rounded text-text-dim">{binaryInfo?.sections.length}</span>
                </div>
                <div className="flex-1 overflow-auto custom-scrollbar font-mono text-[11px] leading-tight">
                    {binaryInfo?.sections.map((section, i) => (
                        <button
                            key={i}
                            onClick={() => setSelectedSectionIdx(i)}
                            className={`w-full text-left px-3 py-1.5 transition-all border-l-2
                                ${selectedSectionIdx === i ? 'bg-brand-surface-light text-blue-400 border-blue-500' : 'text-text-dim border-transparent'}`}
                        >
                            <div className="truncate">{section.name || `sub_${section.addr.toString(16)}`}</div>
                            <div className="text-[9px] opacity-40">0x{section.addr.toString(16)} ({(section.size / 1024).toFixed(1)}K)</div>
                        </button>
                    ))}
                </div>
            </aside>
            </Panel>

            <Separator className="w-1 bg-brand-border/40 hover:bg-brand-primary/40 transition-colors cursor-col-resize z-20 shrink-0" />

            {/* Central Panel: Viewer */}
            <Panel defaultSize={60} minSize={30}>
                <Group orientation="vertical">
                    <Panel defaultSize={80} minSize={20} className="bg-brand-background relative">
                        <main className="h-full flex flex-col border-r border-brand-border">
                <div className="flex-1 relative">
                    <AnimatePresence mode="wait">
                        {activeMode === 'diss' && (
                            <motion.div 
                                key="diss"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="h-full absolute inset-0"
                            >
                                <DisassemblyView 
                                    assembly={disassemblyText}
                                    isDisassembling={isDisassembling}
                                />
                            </motion.div>
                        )}
                        {activeMode === 'decomp' && (
                            <motion.div 
                                key="decomp"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="h-full absolute inset-0"
                            >
                                <DecompileView 
                                    pseudocode={pseudocode} 
                                    isDecompiling={isDecompiling}
                                />
                            </motion.div>
                        )}
                        {activeMode === 'hex' && (
                            <motion.div 
                                key="hex"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="h-full absolute inset-0"
                            >
                                <Suspense fallback={<PanelFallback label="Loading HEX viewer..." />}>
                                  <LazyHexViewer
                                      buffer={currentSectionBuffer}
                                      offset={currentSection?.addr || 0}
                                  />
                                </Suspense>
                            </motion.div>
                        )}
                        {activeMode === 'str' && (
                            <motion.div 
                                key="str"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="h-full absolute inset-0"
                            >
                                <Suspense fallback={<PanelFallback label="Loading STRINGS viewer..." />}>
                                  <LazyStringsView
                                      strings={stringsInfo}
                                      baseAddress={binaryInfo?.entryPoint || 0}
                                  />
                                </Suspense>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
                
                {/* Console / Output */}
                </main>
                    </Panel>

                    <Separator className="h-1 bg-brand-border/40 hover:bg-brand-primary/40 transition-colors cursor-row-resize z-20 shrink-0" />

                    <Panel defaultSize={20} minSize={10} maxSize={60} className="bg-[#0A0A0F]">
                        <div className="h-full p-4 overflow-auto custom-scrollbar flex flex-col border-t border-brand-border border-r">
                    <div className="text-[10px] text-text-muted uppercase tracking-widest mb-2">AI Analysis Console</div>
                    <div className="font-mono text-[11px] space-y-1">
                        <div className="text-green-500/80">[+] Binary loaded successfully. {binaryInfo?.sections.length} sections indexed.</div>
                        <div className="text-text-dim">[i] Base address: 0x{binaryInfo?.entryPoint.toString(16)}</div>
                        {isExtractingStrings && <div className="text-brand-primary animate-pulse">[*] Extracting printable strings in background...</div>}
                        {!isExtractingStrings && hasStringsLoaded && <div className="text-green-400">[+] Strings extracted: {stringsInfo.length} entries.</div>}
                        {isAnalyzing && <div className="text-brand-primary animate-pulse">[*] Nova.AI is performing comprehensive static analysis...</div>}
                        {isDecompiling && <div className="text-brand-primary animate-pulse">[*] Nova.AI is decompiling segment {currentSection?.name} to C/C++...</div>}
                        {fileAnalysis && <div className="text-blue-400">[*] Analysis complete. {fileAnalysis.format} {fileAnalysis.bitClass}-bit {fileAnalysis.architecture} — {fileAnalysis.sections.length} sections, {fileAnalysis.imports.length} imports, {fileAnalysis.notableStrings.length} strings.</div>}
                        {fileAnalysis && <div className="text-text-dim">[i] Security: NX={fileAnalysis.security.nx ? 'ON' : 'OFF'} PIE={fileAnalysis.security.pie ? 'ON' : 'OFF'} Canary={fileAnalysis.security.canary ? 'ON' : 'OFF'} RELRO={fileAnalysis.security.relro}</div>}
                        {uiError && <div className="text-red-400">[!] {uiError}</div>}
                    </div>
                        </div>
                    </Panel>
                </Group>
            </Panel>

            <Separator className="w-1 bg-brand-border/40 hover:bg-brand-primary/40 transition-colors cursor-col-resize z-20 shrink-0" />

            {/* Right Sidebar: AI Copilot */}
            <Panel defaultSize={25} minSize={15} maxSize={40} className="bg-brand-surface relative z-10 border-l border-brand-border">
                <aside className="h-full flex flex-col overflow-hidden">
                
                {/* Tabs */}
                <div className="flex bg-[#1A1A23] border-b border-brand-border shrink-0">
                    <button 
                        onClick={() => setRightTab('insights')} 
                        className={`flex-1 py-2 text-[10px] font-bold tracking-widest uppercase transition-colors ${rightTab === 'insights' ? 'text-white border-b-2 border-brand-primary' : 'text-text-muted hover:text-white'}`}
                    >
                        Insights
                    </button>
                    <button 
                        onClick={() => setRightTab('chat')} 
                        className={`flex-1 py-2 text-[10px] font-bold tracking-widest uppercase transition-colors ${rightTab === 'chat' ? 'text-white border-b-2 border-brand-primary' : 'text-text-muted hover:text-white'}`}
                    >
                        Chat
                    </button>
                </div>

                <div className="flex-1 overflow-hidden h-full">
                    {rightTab === 'insights' ? (
                        <Suspense fallback={<PanelFallback label="Loading insights..." />}>
                          <LazyFileAnalysisPanel result={fileAnalysis} loading={isAnalyzing} />
                        </Suspense>
                    ) : (
                        <Suspense fallback={<PanelFallback label="Loading chat..." />}>
                          <LazyChatPanel history={chatHistory} isChatting={isChatting} />
                        </Suspense>
                    )}
                </div>

                <div className="p-4 border-t border-brand-border bg-brand-background/30">
                    <ChatComposer onSend={handleSendChat} isChatting={isChatting} />
                </div>
            </aside>
            </Panel>

          </Group>
        </div>

        {/* Bottom Status Bar */}
        <footer className="h-6 bg-brand-background border-t border-brand-border flex items-center px-4 justify-between text-[10px] text-text-muted shrink-0">
            <div className="flex gap-4 font-mono">
                <span className="text-blue-400">ID: 0x{(currentSection?.addr || 0).toString(16)}</span>
                <span>ARCH: {binaryInfo?.architecture}</span>
                <span>MODE: {activeMode.toUpperCase()}</span>
            </div>
            <div className="flex gap-4">
                <span>MEM: 124MB / 8GB</span>
                <span className="text-green-500">SYNC: OK</span>
            </div>
        </footer>

        <AnimatePresence>
            {isSettingsOpen && <SettingsModal onClose={() => setIsSettingsOpen(false)} />}
        </AnimatePresence>
    </div>
  );
}

const PanelFallback = ({ label }: { label: string }) => (
  <div className="h-full flex items-center justify-center text-text-muted text-xs italic">{label}</div>
);

const ChatComposer = memo(({ onSend, isChatting }: { onSend: (message: string) => Promise<void>; isChatting: boolean }) => {
  const [value, setValue] = useState('');

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = value.trim();
    if (!message || isChatting) return;
    setValue('');
    await onSend(message);
  };

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={isChatting}
        placeholder="Consult AI Copilot..."
        className="flex-1 bg-brand-surface-light border border-brand-border rounded px-3 py-1.5 text-[11px] focus:outline-none focus:border-brand-primary transition-colors text-white disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={!value.trim() || isChatting}
        className="bg-brand-surface-light hover:bg-brand-surface-light/80 border border-brand-border p-1.5 rounded transition-colors group disabled:opacity-50"
      >
        <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform text-brand-primary" />
      </button>
    </form>
  );
});

ChatComposer.displayName = 'ChatComposer';
