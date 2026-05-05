import React, { useEffect, useMemo, useRef, useState } from 'react';

interface HexViewerProps {
  buffer: ArrayBuffer;
  offset?: number;
}

const MAX_BYTES = 1024 * 5;
const BYTES_PER_LINE = 16;
const ROW_HEIGHT = 24;
const OVERSCAN = 10;

export const HexViewer: React.FC<HexViewerProps> = ({ buffer, offset = 0 }) => {
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const lines = useMemo(() => {
    const bytes = new Uint8Array(buffer);
    const limit = Math.min(bytes.length, MAX_BYTES);
    const lineCount = Math.ceil(limit / BYTES_PER_LINE);
    const output: { addr: string; hex: string; ascii: string }[] = new Array(lineCount);

    for (let line = 0; line < lineCount; line++) {
      const start = line * BYTES_PER_LINE;
      const end = Math.min(start + BYTES_PER_LINE, limit);
      const chunk = bytes.subarray(start, end);

      let hex = '';
      let ascii = '';
      for (let i = 0; i < chunk.length; i++) {
        const value = chunk[i];
        hex += `${value.toString(16).padStart(2, '0')}${i === chunk.length - 1 ? '' : ' '}`;
        ascii += value >= 32 && value <= 126 ? String.fromCharCode(value) : '.';
      }

      output[line] = {
        addr: (offset + start).toString(16).padStart(8, '0'),
        hex,
        ascii,
      };
    }

    return { lines: output, isTruncated: bytes.length > MAX_BYTES };
  }, [buffer, offset]);

  useEffect(() => {
    const target = containerRef.current;
    if (!target) return;

    const observer = new ResizeObserver(() => setViewportHeight(target.clientHeight));
    observer.observe(target);
    setViewportHeight(target.clientHeight);
    return () => observer.disconnect();
  }, []);

  const total = lines.lines.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(total, startIndex + visibleCount);
  const topPadding = startIndex * ROW_HEIGHT;
  const bottomPadding = Math.max(0, (total - endIndex) * ROW_HEIGHT);
  const visibleLines = lines.lines.slice(startIndex, endIndex);

  return (
    <div
      ref={containerRef}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      className="font-mono text-[13px] overflow-auto h-full custom-scrollbar selection:bg-brand-primary/30"
    >
      <div className="sticky top-0 bg-brand-surface border-b border-brand-border z-10 px-4 py-1.5 text-text-muted flex text-[10px] uppercase tracking-wider font-bold">
        <div className="w-24">OFFSET</div>
        <div className="flex-1 px-4">HEX DUMP</div>
        <div className="w-40 text-right">ASCII</div>
      </div>

      <div className="p-4">
        <div style={{ height: topPadding }} />
        {visibleLines.map((line) => (
          <div key={line.addr} className="flex hover:bg-brand-surface-light rounded px-2 -mx-2 group cursor-default transition-colors h-[24px]">
            <span className="text-text-muted w-24 shrink-0">0x{line.addr}</span>
            <span className="flex-1 px-4 text-text-dim group-hover:text-white transition-colors tracking-widest">{line.hex}</span>
            <span className="text-text-muted w-40 text-right shrink-0">{line.ascii}</span>
          </div>
        ))}
        <div style={{ height: bottomPadding }} />
        {lines.isTruncated && (
          <div className="text-text-muted/30 py-4 italic text-center text-xs">... binary truncated for performance ...</div>
        )}
      </div>
    </div>
  );
};
