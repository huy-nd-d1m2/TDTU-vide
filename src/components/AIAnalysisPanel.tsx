import React from 'react';
import { Shield, AlertTriangle, Cpu, FunctionSquare, Info } from 'lucide-react';
import { AnalysisResult } from '../services/geminiService';
import { motion, AnimatePresence } from 'motion/react';

interface AIAnalysisPanelProps {
  result: AnalysisResult | null;
  loading: boolean;
}

export const AIAnalysisPanel: React.FC<AIAnalysisPanelProps> = ({ result, loading }) => {
  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4 bg-brand-surface">
        <div className="relative">
          <div className="w-12 h-12 border border-brand-primary/20 rounded-full animate-ping" />
          <div className="absolute inset-0 flex items-center justify-center">
             <Cpu className="text-brand-primary animate-pulse" size={24} />
          </div>
        </div>
        <div>
          <h3 className="font-bold text-xs uppercase tracking-widest text-text-dim">Consulting Nova.AI</h3>
          <p className="text-text-muted text-[10px] mt-1 italic">Researching vulnerabilities and control flow.</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-text-muted italic bg-brand-surface">
        <Info size={32} strokeWidth={1} className="mb-4 opacity-20" />
        <p className="text-[11px] leading-relaxed">Select a section and click "ANALYZE BINARY" to start the vulnerability research.</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto custom-scrollbar p-5 space-y-8 bg-brand-surface">
      {/* Overview */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold uppercase tracking-widest text-[10px] text-text-muted">Logic Insights</h3>
        </div>
        <div className="p-3 bg-black/40 rounded border border-brand-border italic text-[11px] text-text-dim leading-relaxed">
          "{result.summary}"
        </div>
      </section>

      {/* Vulnerability Lab */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold uppercase tracking-widest text-[10px] text-text-muted\">Vulnerability Lab</h3>
        </div>
        <div className="space-y-3">
          {result.vulnerabilities.map((v, i) => (
            <motion.div 
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: i * 0.1 }}
              key={i} 
              className="p-3 rounded bg-red-500/5 border border-red-500/20 text-[#E0E0E0]"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold text-red-500 uppercase tracking-tighter\">Critical</span>
                <span className="text-[9px] text-text-muted font-mono\">CVE-PND</span>
              </div>
              <p className="text-xs leading-relaxed\">{v}</p>
              <button className="mt-3 w-full py-1.5 bg-red-600/10 hover:bg-red-600/20 border border-red-600/30 text-red-400 text-[9px] font-bold uppercase tracking-tighter rounded transition-colors">Generate Exploit</button>
            </motion.div>
          ))}
          {result.vulnerabilities.length === 0 && (
            <p className="text-text-muted text-[10px] italic\">No critical vulnerabilities detected in this chunk.</p>
          )}
        </div>
      </section>

      {/* Functions Identified */}
      <section>
        <h3 className="font-bold uppercase tracking-widest text-[10px] text-text-muted mb-4\">Function Signatures</h3>
        <div className="space-y-2">
          {result.functions.map((f, i) => (
            <div key={i} className="p-2.5 rounded bg-brand-surface-light border border-brand-border">
              <div className="flex justify-between items-center mb-1">
                <span className="font-mono text-[11px] text-blue-400\">{f.name}</span>
                <span className="text-[9px] text-text-muted font-mono uppercase\">{f.offset}</span>
              </div>
              <p className="text-[10px] text-text-muted leading-relaxed\">{f.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
