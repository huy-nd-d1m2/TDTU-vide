import React from 'react';
import { motion } from 'motion/react';

interface DecompileViewProps {
  pseudocode: string;
  isDecompiling?: boolean;
}

export const DecompileView: React.FC<DecompileViewProps> = ({ pseudocode, isDecompiling }) => {
  return (
    <div className="font-mono text-[13px] overflow-auto h-full custom-scrollbar px-6 py-4 selection:bg-brand-primary/30">
        <pre className="text-blue-300 font-mono leading-relaxed whitespace-pre-wrap">
            {isDecompiling 
              ? "// Decompiling section with AI... please wait" 
              : (pseudocode || "// No pseudocode available. Click DECOMPILE.")}
        </pre>
    </div>
  );
};
