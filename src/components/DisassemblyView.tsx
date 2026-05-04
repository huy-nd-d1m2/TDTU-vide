import React from 'react';
import { motion } from 'motion/react';

interface DisassemblyViewProps {
  assembly: string;
  isDisassembling?: boolean;
}

export const DisassemblyView: React.FC<DisassemblyViewProps> = ({ assembly, isDisassembling }) => {
  return (
    <div className="font-mono text-[13px] overflow-auto h-full custom-scrollbar px-6 py-4 selection:bg-brand-primary/30">
        <pre className="text-text-dim font-mono leading-relaxed whitespace-pre-wrap">
            {isDisassembling 
              ? "; Disassembling section... please wait" 
              : (assembly || "; No disassembly available.")}
        </pre>
    </div>
  );
};
