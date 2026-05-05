import React, { useState } from 'react';
import {
  Shield, ShieldAlert, ShieldCheck, ShieldX,
  FileText, Hash, Cpu, Lock, Unlock,
  ChevronDown, ChevronRight, AlertTriangle, 
  Search, Box, Activity, Bug, Terminal, Eye, Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FileAnalysisResult, SecurityFeatures } from '../services/analysisService';

interface FileAnalysisPanelProps {
  result: FileAnalysisResult | null;
  loading: boolean;
}

// ─── Security Badge ────────────────────────────────────────────────────
function SecurityBadge({ label, enabled, value }: { label: string; enabled: boolean | string; value?: string }) {
  const isEnabled = enabled === true || enabled === 'Full' || enabled === 'Partial';
  const isPartial = enabled === 'Partial';
  const displayValue = value || (typeof enabled === 'string' ? enabled : (enabled ? 'Enabled' : 'Disabled'));
  
  return (
    <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded border text-[10px] font-bold uppercase tracking-wider transition-all
      ${isEnabled 
        ? isPartial 
          ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'
          : 'bg-green-500/10 border-green-500/30 text-green-400' 
        : 'bg-red-500/10 border-red-500/30 text-red-400'
      }`}
    >
      {isEnabled 
        ? <ShieldCheck size={12} /> 
        : <ShieldX size={12} />
      }
      <span>{label}</span>
      <span className="ml-auto opacity-60 text-[9px]">{displayValue}</span>
    </div>
  );
}

// ─── Entropy Bar ───────────────────────────────────────────────────────
function EntropyBar({ value, small }: { value: number; small?: boolean }) {
  const pct = (value / 8) * 100;
  const color = value > 7.0 ? 'bg-red-500' : value > 6.0 ? 'bg-yellow-500' : value > 4.0 ? 'bg-blue-500' : 'bg-green-500';
  return (
    <div className="flex items-center gap-2">
      <div className={`flex-1 ${small ? 'h-1' : 'h-1.5'} bg-white/5 rounded-full overflow-hidden`}>
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`font-mono ${small ? 'text-[9px]' : 'text-[10px]'} text-text-muted w-8 text-right`}>{value.toFixed(2)}</span>
    </div>
  );
}

// ─── Collapsible Section ───────────────────────────────────────────────
function CollapsibleSection({ title, icon: Icon, count, children, defaultOpen = true }: {
  title: string; icon: any; count?: number; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 w-full mb-2 group">
        {open ? <ChevronDown size={10} className="text-text-muted" /> : <ChevronRight size={10} className="text-text-muted" />}
        <Icon size={12} className="text-brand-primary" />
        <h3 className="font-bold uppercase tracking-widest text-[10px] text-text-muted group-hover:text-white transition-colors">{title}</h3>
        {count !== undefined && (
          <span className="ml-auto bg-brand-surface-light px-1.5 rounded text-[9px] text-text-dim">{count}</span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// ─── Main Component ────────────────────────────────────────────────────
export const FileAnalysisPanel: React.FC<FileAnalysisPanelProps> = ({ result, loading }) => {
  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4 bg-brand-surface">
        <div className="relative">
          <div className="w-14 h-14 border border-brand-primary/20 rounded-full animate-ping" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Activity className="text-brand-primary animate-pulse" size={24} />
          </div>
        </div>
        <div>
          <h3 className="font-bold text-xs uppercase tracking-widest text-text-dim">Analyzing Binary</h3>
          <p className="text-text-muted text-[10px] mt-1 italic">Running static analysis, checksec, strings extraction...</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-text-muted italic bg-brand-surface">
        <Search size={32} strokeWidth={1} className="mb-4 opacity-20" />
        <p className="text-[11px] leading-relaxed">Click <span className="text-brand-primary font-bold">"ANALYZE BINARY"</span> to run comprehensive static analysis on the loaded file.</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto custom-scrollbar p-4 space-y-5 bg-brand-surface">

      {/* ─── File Overview ─── */}
      <CollapsibleSection title="File Overview" icon={FileText}>
        <div className="space-y-1.5 text-[11px] font-mono">
          <div className="flex justify-between"><span className="text-text-muted">Name</span><span className="text-text-dim truncate ml-4 max-w-[150px]">{result.filename}</span></div>
          <div className="flex justify-between"><span className="text-text-muted">Size</span><span className="text-text-dim">{result.fileSizeHuman} ({result.fileSize.toLocaleString()} bytes)</span></div>
          <div className="flex justify-between"><span className="text-text-muted">Format</span>
            <span className={`font-bold ${result.format === 'ELF' ? 'text-blue-400' : result.format === 'PE' ? 'text-purple-400' : 'text-yellow-400'}`}>
              {result.format} {result.bitClass ? `${result.bitClass}-bit` : ''}
            </span>
          </div>
          <div className="flex justify-between"><span className="text-text-muted">Arch</span><span className="text-cyan-400">{result.architecture}</span></div>
          <div className="flex justify-between"><span className="text-text-muted">Endian</span><span className="text-text-dim">{result.endianness}</span></div>
          <div className="flex justify-between"><span className="text-text-muted">Entry</span><span className="text-green-400">0x{result.entryPoint?.toString(16)}</span></div>
          {result.elfType && <div className="flex justify-between"><span className="text-text-muted">ELF Type</span><span className="text-text-dim">{result.elfType}</span></div>}
          {result.peType && <div className="flex justify-between"><span className="text-text-muted">PE Type</span><span className="text-text-dim">{result.peType}</span></div>}
          <div className="flex justify-between"><span className="text-text-muted">Magic</span><span className="text-text-dim text-[9px]">{result.magicBytes}</span></div>
        </div>
      </CollapsibleSection>

      {/* ─── Hashes ─── */}
      <CollapsibleSection title="Hashes" icon={Hash} defaultOpen={false}>
        <div className="space-y-1.5">
          <div>
            <span className="text-[9px] text-text-muted uppercase tracking-wider">MD5</span>
            <div className="font-mono text-[10px] text-text-dim bg-black/30 px-2 py-1 rounded break-all select-all">{result.md5}</div>
          </div>
          <div>
            <span className="text-[9px] text-text-muted uppercase tracking-wider">SHA-256</span>
            <div className="font-mono text-[9px] text-text-dim bg-black/30 px-2 py-1 rounded break-all select-all">{result.sha256}</div>
          </div>
        </div>
      </CollapsibleSection>

      {/* ─── Entropy ─── */}
      <CollapsibleSection title="Entropy Analysis" icon={Activity}>
        <div className="space-y-2">
          <div>
            <div className="flex justify-between text-[10px] mb-1">
              <span className="text-text-muted">Overall Entropy</span>
              <span className={`font-bold ${result.overallEntropy > 7.0 ? 'text-red-400' : result.overallEntropy > 6.0 ? 'text-yellow-400' : 'text-green-400'}`}>
                {result.packingStatus}
              </span>
            </div>
            <EntropyBar value={result.overallEntropy} />
          </div>
        </div>
      </CollapsibleSection>

      {/* ─── Security Features ─── */}
      <CollapsibleSection title="Security (checksec)" icon={Shield}>
        <div className="grid grid-cols-2 gap-1.5">
          <SecurityBadge label="NX/DEP" enabled={result.security.nx} />
          <SecurityBadge label="PIE/ASLR" enabled={result.security.pie} />
          <SecurityBadge label="Canary" enabled={result.security.canary} />
          <SecurityBadge label="RELRO" enabled={result.security.relro} value={result.security.relro} />
          <SecurityBadge label="Stripped" enabled={!result.security.stripped} value={result.security.stripped ? 'Yes' : 'No'} />
          {result.security.cfg !== undefined && <SecurityBadge label="CFG" enabled={result.security.cfg} />}
        </div>
      </CollapsibleSection>

      {/* ─── Sections ─── */}
      <CollapsibleSection title="Sections" icon={Layers} count={result.sections.length} defaultOpen={false}>
        <div className="space-y-1">
          {result.sections.filter(s => s.size > 0).map((sec, i) => (
            <div key={i} className="p-2 bg-black/20 rounded border border-brand-border/50 text-[10px]">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono font-bold text-blue-400">{sec.name}</span>
                <span className="text-text-muted">{sec.type}</span>
              </div>
              <div className="flex gap-3 text-[9px] text-text-dim font-mono">
                <span>@{sec.address}</span>
                <span>{(sec.size / 1024).toFixed(1)}K</span>
                <span className={`font-bold ${sec.permissions.includes('X') ? 'text-red-400' : sec.permissions.includes('W') ? 'text-yellow-400' : 'text-text-muted'}`}>{sec.permissions}</span>
              </div>
              <EntropyBar value={sec.entropy} small />
            </div>
          ))}
        </div>
      </CollapsibleSection>

      {/* ─── Imports ─── */}
      {result.imports.length > 0 && (
        <CollapsibleSection title="Imports" icon={Box} count={result.imports.length} defaultOpen={false}>
          <div className="max-h-40 overflow-auto custom-scrollbar space-y-0.5">
            {result.imports.map((imp, i) => (
              <div key={i} className="flex items-center gap-2 text-[10px] font-mono py-0.5 px-1.5 rounded hover:bg-white/5">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${imp.type === 'FUNC' ? 'bg-blue-500' : 'bg-yellow-500'}`} />
                <span className={`truncate ${
                  ['gets', 'strcpy', 'strcat', 'sprintf', 'system', 'popen', 'exec'].some(d => imp.name.includes(d)) 
                    ? 'text-red-400 font-bold' 
                    : 'text-text-dim'
                }`}>{imp.name}</span>
                <span className="ml-auto text-[8px] text-text-muted uppercase">{imp.type}</span>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* ─── Notable Strings ─── */}
      {result.notableStrings.length > 0 && (
        <CollapsibleSection title="Notable Strings" icon={Terminal} count={result.notableStrings.length} defaultOpen={false}>
          <div className="max-h-48 overflow-auto custom-scrollbar space-y-0.5">
            {result.notableStrings.map((s, i) => (
              <div key={i} className="flex gap-2 text-[10px] font-mono py-0.5 px-1.5 rounded hover:bg-white/5">
                <span className="text-text-muted shrink-0 w-16">0x{s.offset.toString(16)}</span>
                <span className={`truncate ${
                  s.value.toLowerCase().includes('flag') || s.value.includes('/bin/sh') 
                    ? 'text-yellow-400 font-bold' 
                    : s.value.includes('http') || s.value.includes('password')
                      ? 'text-red-400'
                      : 'text-text-dim'
                }`}>{s.value}</span>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* ─── AI Summary ─── */}
      {result.aiSummary && (
        <CollapsibleSection title="AI CTF Analysis" icon={Bug}>
          <div className="p-3 bg-black/30 rounded border border-brand-primary/20 text-[11px] text-text-dim leading-relaxed whitespace-pre-wrap">
            {result.aiSummary}
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
};
