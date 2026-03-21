import type { ParsedFile } from "@/lib/codeParser";
import { AlertTriangle, CheckCircle, Code, FileText, GitBranch } from "lucide-react";

interface AnalysisPanelProps {
  parsed: ParsedFile[];
}

export default function AnalysisPanel({ parsed }: AnalysisPanelProps) {
  const totalFunctions = parsed.reduce((a, f) => a + f.functions.length, 0);
  const totalClasses = parsed.reduce((a, f) => a + f.classes.length, 0);
  const totalDead = parsed.reduce((a, f) => a + f.deadCode.length, 0);
  const totalLines = parsed.reduce((a, f) => a + f.lineCount, 0);

  const stats = [
    { label: "Total Lines", value: totalLines, icon: FileText, color: "text-foreground" },
    { label: "Functions", value: totalFunctions, icon: Code, color: "text-primary" },
    { label: "Classes", value: totalClasses, icon: GitBranch, color: "text-info" },
    { label: "Dead Code", value: totalDead, icon: AlertTriangle, color: totalDead > 0 ? "text-warning" : "text-success" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className="p-3 rounded-lg bg-secondary/40 border border-border animate-fade-up"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <div className="flex items-center gap-2 mb-1">
              <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
              <span className="text-xs text-muted-foreground">{stat.label}</span>
            </div>
            <p className={`text-xl font-semibold font-mono ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {parsed.map((file) => (
        <div key={file.filename} className="p-3 rounded-lg bg-secondary/20 border border-border space-y-2">
          <div className="flex items-center gap-2">
            <Code className="h-4 w-4 text-primary" />
            <span className="font-mono text-sm">{file.filename}</span>
            <span className="text-xs text-muted-foreground">({file.language})</span>
          </div>

          {file.functions.length > 0 && (
            <div className="pl-6 space-y-1">
              <p className="text-xs text-muted-foreground font-medium">Functions:</p>
              {file.functions.map((fn) => (
                <div key={fn.name} className="flex items-center gap-2 text-sm">
                  {file.deadCode.includes(fn.name) ? (
                    <AlertTriangle className="h-3 w-3 text-warning" />
                  ) : (
                    <CheckCircle className="h-3 w-3 text-success" />
                  )}
                  <span className="font-mono text-foreground/80">{fn.name}</span>
                  <span className="text-xs text-muted-foreground">
                    L{fn.startLine}–{fn.endLine}
                  </span>
                  {fn.calls.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      → {fn.calls.join(", ")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {file.deadCode.length > 0 && (
            <p className="text-xs text-warning pl-6">
              ⚠ Potentially unused: {file.deadCode.join(", ")}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
