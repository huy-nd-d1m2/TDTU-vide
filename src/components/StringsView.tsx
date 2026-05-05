import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Filter } from 'lucide-react';
import { StringInfo } from '../lib/binaryParser';

interface StringsViewProps {
  strings: StringInfo[];
  baseAddress?: number;
}

const ROW_HEIGHT = 26;
const OVERSCAN = 12;

export const StringsView: React.FC<StringsViewProps> = ({ strings, baseAddress = 0 }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [minLength, setMinLength] = useState(4);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);
  const listRef = useRef<HTMLDivElement | null>(null);

  const filteredStrings = useMemo(() => {
    const normalizedSearch = searchTerm.toLowerCase();
    return strings.filter((str) => {
      const matchSearch = normalizedSearch === '' || str.value.toLowerCase().includes(normalizedSearch);
      const matchLength = str.value.length >= minLength;
      return matchSearch && matchLength;
    });
  }, [strings, searchTerm, minLength]);

  useEffect(() => {
    const target = listRef.current;
    if (!target) return;

    const observer = new ResizeObserver(() => {
      setViewportHeight(target.clientHeight);
    });
    observer.observe(target);
    setViewportHeight(target.clientHeight);
    return () => observer.disconnect();
  }, []);

  const total = filteredStrings.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(total, startIndex + visibleCount);
  const topPadding = startIndex * ROW_HEIGHT;
  const bottomPadding = Math.max(0, (total - endIndex) * ROW_HEIGHT);
  const visibleStrings = filteredStrings.slice(startIndex, endIndex);

  const getHighlightClass = (value: string) => {
    const lower = value.toLowerCase();
    if (lower.includes('http') || lower.includes('www.') || /\d{1,3}(?:\.\d{1,3}){3}/.test(lower)) {
      return 'text-blue-400 font-semibold';
    }
    if (lower.includes('password') || lower.includes('admin') || lower.includes('key') || lower.includes('token')) {
      return 'text-red-400 font-semibold';
    }
    if (lower.includes('.dll') || lower.includes('.so') || lower.includes('.exe')) {
      return 'text-green-400';
    }
    return 'text-text-dim group-hover:text-white';
  };

  return (
    <div className="flex flex-col h-full bg-brand-background">
      <div className="h-10 bg-brand-surface border-b border-brand-border flex items-center px-4 gap-4 shrink-0">
        <div className="flex items-center bg-brand-surface-light border border-brand-border rounded px-2 h-7 w-64 focus-within:border-brand-primary transition-colors">
          <Search size={14} className="text-text-muted" />
          <input
            type="text"
            placeholder="Filter strings..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="bg-transparent border-none outline-none text-[11px] text-white ml-2 flex-1 placeholder:text-text-muted"
          />
        </div>

        <div className="h-4 w-px bg-brand-border" />

        <div className="flex items-center gap-2 text-[11px] text-text-muted">
          <Filter size={14} />
          <span>Min length:</span>
          <select
            value={minLength}
            onChange={(event) => setMinLength(Number(event.target.value))}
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

      <div
        ref={listRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        className="flex-1 overflow-auto custom-scrollbar font-mono text-[12px] selection:bg-brand-primary/30"
      >
        <div className="sticky top-0 bg-brand-surface z-10 px-4 py-1.5 border-b border-brand-border text-text-muted flex uppercase tracking-wider font-bold text-[10px]">
          <div className="w-28 shrink-0">OFFSET</div>
          <div className="w-16 shrink-0">TYPE</div>
          <div className="w-16 shrink-0 text-right pr-4">LEN</div>
          <div className="flex-1">VALUE</div>
        </div>

        {total === 0 ? (
          <div className="text-text-muted py-8 text-center text-xs flex flex-col items-center gap-2">
            <Filter size={24} className="opacity-50" />
            No strings match your filter criteria.
          </div>
        ) : (
          <div className="p-4">
            <div style={{ height: topPadding }} />
            {visibleStrings.map((str, index) => (
              <div
                key={`${str.offset}-${startIndex + index}`}
                className="flex items-center hover:bg-brand-surface-light rounded px-2 -mx-2 group cursor-text transition-colors py-0.5 h-[26px]"
              >
                <div className="w-28 shrink-0 text-text-muted">0x{(baseAddress + str.offset).toString(16).padStart(8, '0')}</div>
                <div className="w-16 shrink-0 text-text-muted/60">{str.type}</div>
                <div className="w-16 shrink-0 text-right pr-4 text-text-muted/60">{str.value.length}</div>
                <div className={`flex-1 break-all transition-colors ${getHighlightClass(str.value)}`}>{str.value}</div>
              </div>
            ))}
            <div style={{ height: bottomPadding }} />
          </div>
        )}
      </div>
    </div>
  );
};
