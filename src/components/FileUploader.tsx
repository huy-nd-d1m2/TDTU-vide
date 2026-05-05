import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileCode, Shield, Activity } from 'lucide-react';
import { motion } from 'motion/react';

interface FileUploaderProps {
  onFileLoaded: (buffer: ArrayBuffer, name: string) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onFileLoaded }) => {
  const noopDragHandler: React.DragEventHandler<HTMLElement> = () => {};

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          onFileLoaded(reader.result, file.name);
        }
      };
      reader.readAsArrayBuffer(file);
    }
  }, [onFileLoaded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    onDragEnter: noopDragHandler,
    onDragOver: noopDragHandler,
    onDragLeave: noopDragHandler,
  });

  return (
    <div className="flex flex-col items-center justify-center p-8 h-full max-w-2xl mx-auto bg-brand-background text-[#E0E0E0]">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-12"
      >
        <h1 className="text-5xl font-bold mb-4 tracking-tighter text-brand-primary">
          NOVA<span className="text-white">RE</span>
        </h1>
        <p className="text-text-muted text-lg">
          Precision binary analysis powered by Gemini AI.
        </p>
      </motion.div>

      <div 
        {...getRootProps()} 
        className={`w-full aspect-video flex flex-col items-center justify-center border border-dashed rounded transition-all cursor-pointer group
          ${isDragActive ? 'border-brand-primary bg-brand-primary/5 shadow-[0_0_30px_rgba(79,70,229,0.1)]' : 'border-brand-border hover:border-text-muted bg-brand-surface'}`}
      >
        <input {...getInputProps()} />
        
        <div className="relative">
          <motion.div
            animate={isDragActive ? { scale: 1.2, rotate: 5 } : { scale: 1, rotate: 0 }}
            className={`p-6 rounded-full border border-brand-border mb-6 transition-colors ${isDragActive ? 'text-brand-primary border-brand-primary/30' : 'text-text-muted group-hover:text-text-dim'}`}
          >
            <Upload size={48} strokeWidth={1} />
          </motion.div>
          {isDragActive && (
            <div className="absolute inset-0 bg-brand-primary/10 blur-3xl rounded-full" />
          )}
        </div>

        <div className="text-center px-6">
          <p className="text-xl font-medium mb-2">
            {isDragActive ? 'Drop executable here' : 'Drop binary file or click to browse'}
          </p>
          <p className="text-sm text-text-muted">
            Supports ELF, PE (EXE/DLL), MACH-O and raw binary streams.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6 mt-12 w-full">
        <FeatureCard 
          icon={<FileCode size={18} />} 
          title="Multi-Arch" 
          desc="x86, x64, ARM, MIPS disassembly and analysis."
        />
        <FeatureCard 
          icon={<Shield size={18} />} 
          title="AI Exploits" 
          desc="Automated vulnerability research via Gemini 3.1 Pro."
        />
        <FeatureCard 
          icon={<Activity size={18} />} 
          title="Fast Indexing" 
          desc="Quick section mapping and entry point discovery."
        />
      </div>
    </div>
  );
};

const FeatureCard = ({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) => (
  <div className="p-4 rounded bg-brand-surface border border-brand-border">
    <div className="text-brand-primary mb-2">{icon}</div>
    <h3 className="font-bold text-xs uppercase tracking-wider mb-2">{title}</h3>
    <p className="text-[11px] text-text-muted leading-relaxed">{desc}</p>
  </div>
);
