import { useState } from "react";

interface CodeViewerProps {
  code: string;
  language: string;
  title: string;
  highlights?: number[]; // risky lines
}

export default function CodeViewer({ code, language, title, highlights = [] }: CodeViewerProps) {
  const lines = code.split("\n");
  const [collapsed, setCollapsed] = useState(lines.length > 50);
  const displayLines = collapsed ? lines.slice(0, 50) : lines;

  return (
    <div className="rounded-lg border border-border overflow-hidden bg-code-bg">
      <div className="flex items-center justify-between px-4 py-2 bg-secondary/50 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-destructive/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-warning/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-success/60" />
          </div>
          <span className="text-xs font-mono text-muted-foreground ml-2">{title}</span>
        </div>
        <span className="text-xs text-muted-foreground">{language} · {lines.length} lines</span>
      </div>
      <div className="overflow-x-auto scrollbar-thin max-h-[500px] overflow-y-auto">
        <pre className="p-4 text-sm leading-6">
          {displayLines.map((line, i) => (
            <div
              key={i}
              className={`flex ${highlights.includes(i + 1) ? "bg-warning/10 border-l-2 border-warning" : ""}`}
            >
              <span className="w-10 shrink-0 text-right pr-4 text-muted-foreground/50 select-none font-mono text-xs leading-6">
                {i + 1}
              </span>
              <code className="font-mono text-foreground/90 whitespace-pre">{line || " "}</code>
            </div>
          ))}
          {collapsed && lines.length > 50 && (
            <button
              onClick={() => setCollapsed(false)}
              className="text-primary text-xs mt-2 hover:underline"
            >
              Show all {lines.length} lines…
            </button>
          )}
        </pre>
      </div>
    </div>
  );
}
