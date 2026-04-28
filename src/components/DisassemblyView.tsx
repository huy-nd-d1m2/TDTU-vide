import React from 'react';
import { motion } from 'motion/react';

interface DisassemblyViewProps {
  assembly: string;
}

export const DisassemblyView: React.FC<DisassemblyViewProps> = ({ assembly }) => {
  return (
    <div className="font-mono text-[13px] overflow-auto h-full custom-scrollbar px-6 py-4 selection:bg-brand-primary/30">
        <pre className="text-text-dim font-mono leading-relaxed whitespace-pre-wrap">
            {assembly || "00401000 ; Segment: .text \n00401000 sub_401000 proc near \n; No disassembly available. Click 'ANALYZE BINARY' to process this section."}
        </pre>
    </div>
  );
};
