import React, { useMemo } from 'react';
import { motion } from 'motion/react';

interface HexViewerProps {
  buffer: ArrayBuffer;
  offset?: number;
  highlightRange?: { start: number; end: number };
}

export const HexViewer: React.FC<HexViewerProps> = ({ buffer, offset = 0, highlightRange }) => {
  const bytes = new Uint8Array(buffer);
  
  const hexLines = useMemo(() => {
    const lines = [];
    const chunkSize = 16;
    
    for (let i = 0; i < Math.min(bytes.length, 1024 * 5); i += chunkSize) {
      const chunk = bytes.slice(i, i + chunkSize);
      const hex = Array.from(chunk).map(b => b.toString(16).padStart(2, '0')).join(' ');
      const ascii = Array.from(chunk).map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
      
      lines.push({
        addr: (offset + i).toString(16).padStart(8, '0'),
        hex,
        ascii
      });
    }
    return lines;
  }, [bytes, offset]);

  return (
    <div className="font-mono text-[13px] overflow-auto h-full custom-scrollbar selection:bg-brand-primary/30">
      <div className="sticky top-0 bg-brand-surface border-b border-brand-border z-10 px-4 py-1.5 text-text-muted flex text-[10px] uppercase tracking-wider font-bold">
        <div className="w-24">OFFSET</div>
        <div className="flex-1 px-4">HEX DUMP</div>
        <div className="w-40 text-right">ASCII</div>
      </div>
      <div className="p-4 space-y-0.5">
        {hexLines.map((line, idx) => (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: idx * 0.005 }}
            key={line.addr} 
            className="flex hover:bg-brand-surface-light rounded px-2 -mx-2 group cursor-default transition-colors"
          >
            <span className="text-text-muted w-24 shrink-0">0x{line.addr}</span>
            <span className="flex-1 px-4 text-text-dim group-hover:text-white transition-colors tracking-widest">{line.hex}</span>
            <span className="text-text-muted w-40 text-right shrink-0">{line.ascii}</span>
          </motion.div>
        ))}
        {bytes.length > 1024 * 5 && (
          <div className="text-text-muted/30 py-4 italic text-center text-xs">... binary truncated for performance ...</div>
        )}
      </div>
    </div>
  );
};
