import { useState } from "react";
import CodeViewer from "./CodeViewer";
import DependencyGraph from "./DependencyGraph";
import AnalysisPanel from "./AnalysisPanel";
import type { ParsedFile, DependencyEdge } from "@/lib/codeParser";

export interface ConversionResult {
  originalCode: string;
  convertedCode: string;
  explanation: string;
  targetLanguage: string;
  sourceLanguage: string;
  filename: string;
  riskyLines?: number[];
}

interface ResultsPanelProps {
  results: ConversionResult[];
  parsedFiles: ParsedFile[];
  dependencyEdges: DependencyEdge[];
}

type Tab = "analysis" | "converted" | "dependencies" | "explanation";

export default function ResultsPanel({ results, parsedFiles, dependencyEdges }: ResultsPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>("analysis");
  const [selectedFile, setSelectedFile] = useState(0);

  const tabs: { id: Tab; label: string }[] = [
    { id: "analysis", label: "Analysis" },
    { id: "converted", label: "Converted Code" },
    { id: "explanation", label: "Explanation" },
    { id: "dependencies", label: "Dependencies" },
  ];

  const current = results[selectedFile];

  return (
    <div className="space-y-4 animate-fade-up">
      {/* File selector */}
      {results.length > 1 && (
        <div className="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
          {results.map((r, i) => (
            <button
              key={r.filename}
              onClick={() => setSelectedFile(i)}
              className={`
                px-3 py-1.5 rounded-md text-xs font-mono whitespace-nowrap
                transition-all duration-150 active:scale-[0.97]
                ${i === selectedFile
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/50 text-muted-foreground hover:text-foreground border border-border"
                }
              `}
            >
              {r.filename}
            </button>
          ))}
        </div>
      )}

      {/* Tab bar */}
      <div className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`
              px-4 py-2.5 text-sm font-medium transition-all duration-150
              border-b-2 -mb-px
              ${activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="min-h-[300px]">
        {activeTab === "analysis" && <AnalysisPanel parsed={parsedFiles} />}

        {activeTab === "converted" && current && (
          <div className="grid lg:grid-cols-2 gap-4">
            <CodeViewer
              code={current.originalCode}
              language={current.sourceLanguage}
              title={`Original (${current.sourceLanguage})`}
            />
            <CodeViewer
              code={current.convertedCode}
              language={current.targetLanguage}
              title={`Converted (${current.targetLanguage})`}
              highlights={current.riskyLines}
            />
          </div>
        )}

        {activeTab === "explanation" && current && (
          <div className="prose prose-invert max-w-none p-4 rounded-lg bg-secondary/20 border border-border">
            <div className="whitespace-pre-wrap text-sm text-foreground/85 leading-relaxed">
              {current.explanation}
            </div>
          </div>
        )}

        {activeTab === "dependencies" && (
          <DependencyGraph edges={dependencyEdges} />
        )}
      </div>
    </div>
  );
}
