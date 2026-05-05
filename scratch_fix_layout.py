import re
import sys

def main():
    try:
        with open('src/App.tsx', 'r', encoding='utf-8') as f:
            content = f.read()
            
        # Add PanelGroup at the start of main content area
        content = content.replace(
            '<div ref={mainLayoutRef} className="flex-1 flex overflow-hidden relative z-0">',
            '<div className="flex-1 flex overflow-hidden relative z-0">\n          <PanelGroup direction="horizontal" autoSaveId="novare-layout">'
        )
        
        # Add Panel for left sidebar
        content = content.replace(
            '<aside style={{ width: `${leftPanelWidth}px` }} className="border-r border-brand-border bg-[#12121A] flex flex-col shrink-0">',
            '<Panel defaultSize={15} minSize={10} maxSize={30} className="bg-[#12121A] flex flex-col shrink-0 relative z-10 border-r border-brand-border">\n                <aside className="h-full flex flex-col">'
        )
        
        # Replace the console part to be wrapped in Panel
        content = content.replace(
            '<div className="h-32 border-t border-brand-border bg-[#0A0A0F] p-4 overflow-hidden shrink-0">',
            '</main>\n                    </Panel>\n\n                    <PanelResizeHandle className="h-1 bg-brand-border/40 hover:bg-brand-primary/40 transition-colors cursor-row-resize z-20 shrink-0" />\n\n                    <Panel defaultSize={20} minSize={10} maxSize={60} className="bg-[#0A0A0F]">\n                        <div className="h-full p-4 overflow-auto custom-scrollbar flex flex-col border-t border-brand-border border-r">'
        )
        
        # Replace end of layout
        content = content.replace(
            '</aside>\n        </div>\n\n        {/* Bottom Status Bar */}',
            '</aside>\n            </Panel>\n\n          </PanelGroup>\n        </div>\n\n        {/* Bottom Status Bar */}'
        )

        with open('src/App.tsx', 'w', encoding='utf-8') as f:
            f.write(content)
            
        print("Successfully updated App.tsx")
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
