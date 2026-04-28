import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Search, Filter } from 'lucide-react';
import { StringInfo } from '../lib/binaryParser';

interface StringsViewProps {
  strings: StringInfo[];
  baseAddress?: number;
}

export const StringsView: React.FC<StringsViewProps> = ({ strings, baseAddress = 0 }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [minLength, setMinLength] = useState(4);

  const filteredStrings = useMemo(() => {
    return strings.filter(s => {
      const matchSearch = searchTerm === '' || s.value.toLowerCase().includes(searchTerm.toLowerCase());
      const matchLength = s.value.length >= minLength;
      return matchSearch && matchLength;
    });
  }, [strings, searchTerm, minLength]);

  // Optional highlight for sensitive/interesting strings
  const getHighlightClass = (str: string) => {
    const lower = str.toLowerCase();
    if (lower.includes('http') || lower.includes('www.') || lower.match(/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/)) {
      return 'text-blue-400 font-semibold'; // URLs, IPs
    }
    if (lower.includes('password') || lower.includes('admin') || lower.includes('key') || lower.includes('token')) {
      return 'text-red-400 font-semibold'; // Secrets
    }
    if (lower.includes('.dll') || lower.includes('.so') || lower.includes('.exe')) {
      return 'text-green-400'; // Libraries/Executables
    }
    return 'text-text-dim group-hover:text-white';
  };

  return (
    <div className="flex flex-col h-full bg-brand-background">
      {/* Strings Toolbar */}
      <div className="h-10 bg-brand-surface border-b border-brand-border flex items-center px-4 gap-4 shrink-0">
        <div className="flex items-center bg-brand-surface-light border border-brand-border rounded px-2 h-7 w-64 focus-within:border-brand-primary transition-colors">
          <Search size={14} className="text-text-muted" />
          <input
            type="text"
            placeholder="Filter strings..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-transparent border-none outline-none text-[11px] text-white ml-2 flex-1 placeholder:text-text-muted"
          />
        </div>
        
        <div className="h-4 w-px bg-brand-border" />
        
        <div className="flex items-center gap-2 text-[11px] text-text-muted">
          <Filter size={14} />
          <span>Min length:</span>
          <select 
            value={minLength} 
            onChange={(e) => setMinLength(Number(e.target.value))}
            className="bg-brand-surface-light border border-brand-border rounded px-2 py-0.5 outline-none text-white focus:border-brand-primary"
          >
            <option value={4}>4</option>
            <option value={8}>8</option>
            <option value={12}>12</option>
            <option value={16}>16</option>
          </select>
        </div>

        <div className="flex-1" />
        
        <div className="text-[11px] text-text-muted font-mono">
          Showing <span className="text-white">{filteredStrings.length}</span> of {strings.length}
        </div>
      </div>

      {/* Strings List */}
      <div className="flex-1 overflow-auto custom-scrollbar font-mono text-[12px] selection:bg-brand-primary/30">
        <div className="sticky top-0 bg-brand-surface z-10 px-4 py-1.5 border-b border-brand-border text-text-muted flex uppercase tracking-wider font-bold text-[10px]">
          <div className="w-28 shrink-0">OFFSET</div>
          <div className="w-16 shrink-0">TYPE</div>
          <div className="w-16 shrink-0 text-right pr-4">LEN</div>
          <div className="flex-1">VALUE</div>
        </div>
        
        <div className="p-4 space-y-[2px]">
          {filteredStrings.slice(0, 1000).map((str, idx) => (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: Math.min(idx * 0.002, 0.1) }} // cap delay to keep it snappy
              key={`${str.offset}-${idx}`}
              className="flex items-center hover:bg-brand-surface-light rounded px-2 -mx-2 group cursor-text transition-colors py-0.5"
            >
              <div className="w-28 shrink-0 text-text-muted">
                0x{(baseAddress + str.offset).toString(16).padStart(8, '0')}
              </div>
              <div className="w-16 shrink-0 text-text-muted/60">{str.type}</div>
              <div className="w-16 shrink-0 text-right pr-4 text-text-muted/60">{str.value.length}</div>
              <div className={`flex-1 break-all transition-colors ${getHighlightClass(str.value)}`}>
                {str.value}
              </div>
            </motion.div>
          ))}
          {filteredStrings.length > 1000 && (
             <div className="text-text-muted/50 py-4 italic text-center text-xs border-t border-brand-border/50 mt-2">
                ... displaying first 1000 results ...
             </div>
          )}
          {filteredStrings.length === 0 && (
             <div className="text-text-muted py-8 text-center text-xs flex flex-col items-center gap-2">
                <Filter size={24} className="opacity-50" />
                No strings match your filter criteria.
             </div>
          )}
        </div>
      </div>
    </div>
  );
};
