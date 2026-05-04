import React, { useRef, useEffect } from 'react';
import { Bot, User } from 'lucide-react';
import { ChatMessage } from '../services/geminiService';

interface ChatPanelProps {
  history: ChatMessage[];
  isChatting: boolean;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ history, isChatting }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, isChatting]);

  if (history.length === 0 && !isChatting) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-text-muted italic bg-brand-surface">
        <Bot size={32} strokeWidth={1} className="mb-4 opacity-20" />
        <p className="text-[11px] leading-relaxed">No active conversation. Ask Nova.AI anything below.</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col p-4 bg-brand-surface overflow-auto custom-scrollbar space-y-4">
      {history.map((msg, i) => (
        <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
          <div className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-brand-primary' : 'bg-[#2A2A35]'}`}>
            {msg.role === 'user' ? <User size={12} className="text-white" /> : <Bot size={12} className="text-brand-primary" />}
          </div>
          <div className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} max-w-[85%]`}>
            <span className="text-[9px] uppercase tracking-widest text-text-muted mb-1">
              {msg.role === 'user' ? 'You' : 'Nova.AI'}
            </span>
            <div className={`p-2.5 rounded text-[11px] leading-relaxed whitespace-pre-wrap ${
              msg.role === 'user' ? 'bg-brand-primary/20 text-blue-100 border border-brand-primary/30' : 'bg-brand-surface-light border border-brand-border text-text-dim'
            }`}>
              {msg.content}
            </div>
          </div>
        </div>
      ))}
      
      {isChatting && (
        <div className="flex gap-3 flex-row">
          <div className="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-[#2A2A35]">
            <Bot size={12} className="text-brand-primary" />
          </div>
          <div className="flex flex-col items-start">
             <span className="text-[9px] uppercase tracking-widest text-text-muted mb-1">Nova.AI</span>
             <div className="p-2.5 rounded text-[11px] leading-relaxed bg-brand-surface-light border border-brand-border text-text-dim flex items-center gap-1 h-[34px]">
               <span className="w-1.5 h-1.5 bg-brand-primary/60 rounded-full animate-bounce"></span>
               <span className="w-1.5 h-1.5 bg-brand-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
               <span className="w-1.5 h-1.5 bg-brand-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
             </div>
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
};
