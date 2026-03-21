import { useState } from "react";
import { Cpu, Zap, ArrowRight, Upload, FolderGit2 } from "lucide-react";
import FileUpload, { type UploadedFile } from "@/components/FileUpload";
import ResultsPanel, { type ConversionResult } from "@/components/ResultsPanel";
import GitRepoInput from "@/components/GitRepoInput";
import { parseCode, buildDependencyGraph, optimizeContext, type ParsedFile, type DependencyEdge } from "@/lib/codeParser";

type TargetLanguage = "python" | "go";

// Mock LLM conversion (will be replaced with real LLM integration via Lovable Cloud)
function mockConvert(
  optimizedCode: string,
  sourceLanguage: string,
  targetLanguage: TargetLanguage,
  filename: string
): ConversionResult {
  const isPython = targetLanguage === "python";

  let convertedCode: string;
  let explanation: string;

  if (sourceLanguage === "cobol") {
    if (isPython) {
      convertedCode = `from dataclasses import dataclass

@dataclass
class Record:
    id: int = 0
    name: str = ""
    value: float = 0.0

def process_record(record: Record) -> None:
    record.value = record.id * 1.5
    if record.value > 100:
        record.value = 100.0

def main():
    record = Record()
    record.name = input("Enter name: ")
    process_record(record)
    print(f"Result: {record.name} = {record.value}")

if __name__ == "__main__":
    main()
`;
    } else {
      convertedCode = `package main

import "fmt"

type Record struct {
\tID    int
\tName  string
\tValue float64
}

func processRecord(r *Record) {
\tr.Value = float64(r.ID) * 1.5
\tif r.Value > 100 {
\t\tr.Value = 100.0
\t}
}

func main() {
\trecord := Record{}
\tfmt.Print("Enter name: ")
\tfmt.Scanln(&record.Name)
\tprocessRecord(&record)
\tfmt.Printf("Result: %s = %.2f\\n", record.Name, record.Value)
}
`;
    }
    explanation = `## Conversion: COBOL → ${isPython ? "Python" : "Go"}

### What changed:
- **COBOL divisions** → Modern module structure with functions/methods
- **WORKING-STORAGE variables** → ${isPython ? "Dataclass fields" : "Struct fields"}
- **PERFORM paragraphs** → ${isPython ? "Functions" : "Functions"}
- **ACCEPT/DISPLAY** → ${isPython ? "input()/print()" : "fmt.Scanln/fmt.Printf"}
- **PIC clauses** → ${isPython ? "Python type hints" : "Go typed fields"}
- **COMPUTE** → Standard arithmetic expressions
- **Conditional logic** → Standard if/else

### ⚠️ Risky conversions:
- Numeric precision: COBOL PIC 9(n)V9(n) has fixed decimal; floating-point may differ
- File I/O: COBOL file handling has no direct equivalent — needs manual adaptation
- COPY/CALL: External dependencies need separate conversion

### Notes:
- Dead code was stripped during context optimization
- Comments were removed to reduce noise
`;
  } else {
    // Java source
    if (isPython) {
      convertedCode = `from dataclasses import dataclass, field

@dataclass
class ${filename.replace(".java", "").replace(".txt", "Module")}:
    items: list[str] = field(default_factory=list)

    def process(self) -> None:
        for item in self.items:
            self._handle_item(item)

    def _handle_item(self, item: str) -> None:
        result = item.strip().lower()
        if result:
            print(f"Processed: {result}")

def main():
    instance = ${filename.replace(".java", "").replace(".txt", "Module")}()
    instance.items = ["Alpha", "Beta", "Gamma"]
    instance.process()

if __name__ == "__main__":
    main()
`;
    } else {
      convertedCode = `package main

import (
\t"fmt"
\t"strings"
)

type ${filename.replace(".java", "").replace(".txt", "Module")} struct {
\tItems []string
}

func (m *${filename.replace(".java", "").replace(".txt", "Module")}) Process() {
\tfor _, item := range m.Items {
\t\tm.handleItem(item)
\t}
}

func (m *${filename.replace(".java", "").replace(".txt", "Module")}) handleItem(item string) {
\tresult := strings.TrimSpace(strings.ToLower(item))
\tif result != "" {
\t\tfmt.Printf("Processed: %s\\n", result)
\t}
}

func main() {
\tinstance := &${filename.replace(".java", "").replace(".txt", "Module")}{
\t\tItems: []string{"Alpha", "Beta", "Gamma"},
\t}
\tinstance.Process()
}
`;
    }
    explanation = `## Conversion: Java → ${isPython ? "Python" : "Go"}

### What changed:
- **Java classes** → ${isPython ? "Python dataclasses" : "Go structs with methods"}
- **Access modifiers** → ${isPython ? "Underscore convention for private" : "Capitalization convention"}
- **Static typing** → ${isPython ? "Type hints" : "Go static types"}
- **ArrayList/Collections** → ${isPython ? "Python lists" : "Go slices"}
- **try/catch** → ${isPython ? "try/except" : "error returns"}
- **Inheritance** → ${isPython ? "Python inheritance" : "Composition/interfaces"}

### ⚠️ Risky conversions:
- Generics: Complex Java generics may not map cleanly
- Checked exceptions: Error handling patterns differ significantly
- Thread safety: synchronized blocks need manual conversion

### Notes:
- Unused imports and methods were stripped
- Method calls were preserved in dependency order
`;
  }

  return {
    originalCode: optimizedCode,
    convertedCode,
    explanation,
    targetLanguage: isPython ? "Python" : "Go",
    sourceLanguage: sourceLanguage === "cobol" ? "COBOL" : "Java",
    filename,
    riskyLines: isPython ? [15, 23] : [12, 18],
  };
}

export default function Index() {
  const [targetLang, setTargetLang] = useState<TargetLanguage>("python");
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<ConversionResult[]>([]);
  const [parsedFiles, setParsedFiles] = useState<ParsedFile[]>([]);
  const [dependencyEdges, setDependencyEdges] = useState<DependencyEdge[]>([]);
  const [step, setStep] = useState<"upload" | "results">("upload");
  const [inputMode, setInputMode] = useState<"upload" | "git">("upload");

  const handleFilesProcessed = async (files: UploadedFile[]) => {
    setIsProcessing(true);

    // Simulate processing delay
    await new Promise((r) => setTimeout(r, 1500));

    // Parse all files
    const parsed = files.map((f) => parseCode(f.content, f.name, f.language));
    setParsedFiles(parsed);

    // Build dependency graph
    const edges = buildDependencyGraph(parsed);
    setDependencyEdges(edges);

    // Optimize context and convert
    const conversions = files.map((f, i) => {
      const optimized = optimizeContext(parsed[i]);
      return mockConvert(optimized, f.language, targetLang, f.name);
    });

    setResults(conversions);
    setStep("results");
    setIsProcessing(false);
  };

  const handleReset = () => {
    setStep("upload");
    setResults([]);
    setParsedFiles([]);
    setDependencyEdges([]);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container max-w-5xl mx-auto flex items-center justify-between py-3 px-4">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-md bg-primary/10 animate-pulse-glow">
              <Cpu className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-foreground leading-tight">
                Legacy Code Modernization Engine
              </h1>
              <p className="text-xs text-muted-foreground">COBOL / Java → Python / Go</p>
            </div>
          </div>

          {step === "results" && (
            <button
              onClick={handleReset}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-md border border-border hover:border-primary/30"
            >
              ← New conversion
            </button>
          )}
        </div>
      </header>

      <main className="container max-w-5xl mx-auto px-4 py-8">
        {step === "upload" && (
          <div className="max-w-2xl mx-auto space-y-6 animate-fade-up">
            {/* Hero */}
            <div className="text-center space-y-3 mb-8">
              <h2 className="text-2xl font-semibold text-foreground text-balance" style={{ lineHeight: "1.3" }}>
                Modernize legacy code with confidence
              </h2>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Upload COBOL or Java files. We'll analyze dependencies, strip dead code,
                and convert to modern Python or Go with clear documentation.
              </p>
            </div>

            {/* Target language selector */}
            <div className="flex items-center justify-center gap-3">
              <span className="text-xs text-muted-foreground">Convert to:</span>
              <div className="flex bg-secondary/50 rounded-md border border-border p-0.5">
                {(["python", "go"] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setTargetLang(lang)}
                    className={`
                      px-4 py-1.5 rounded text-sm font-medium transition-all duration-150 active:scale-[0.97]
                      ${targetLang === lang
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                      }
                    `}
                  >
                    {lang === "python" ? "Python" : "Go"}
                  </button>
                ))}
              </div>
            </div>

            {/* Input mode tabs */}
            <div className="flex bg-secondary/50 rounded-md border border-border p-0.5 max-w-xs mx-auto">
              {([
                { id: "upload" as const, label: "Upload Files", icon: Upload },
                { id: "git" as const, label: "Git Repository", icon: FolderGit2 },
              ]).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setInputMode(id)}
                  className={`
                    flex items-center gap-1.5 px-4 py-1.5 rounded text-sm font-medium flex-1 justify-center
                    transition-all duration-150 active:scale-[0.97]
                    ${inputMode === id
                      ? "bg-card text-foreground shadow-sm border border-border"
                      : "text-muted-foreground hover:text-foreground"
                    }
                  `}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* File upload or Git input */}
            {inputMode === "upload" ? (
              <FileUpload onFilesProcessed={handleFilesProcessed} isProcessing={isProcessing} />
            ) : (
              <GitRepoInput onFilesProcessed={handleFilesProcessed} isProcessing={isProcessing} />
            )}

            {/* Pipeline info */}
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground pt-4">
              {["Upload", "Detect", "Parse", "Optimize", "Convert"].map((s, i) => (
                <span key={s} className="flex items-center gap-2">
                  <span className="flex items-center gap-1">
                    <Zap className="h-3 w-3" />
                    {s}
                  </span>
                  {i < 4 && <ArrowRight className="h-3 w-3 text-border" />}
                </span>
              ))}
            </div>
          </div>
        )}

        {step === "results" && (
          <ResultsPanel
            results={results}
            parsedFiles={parsedFiles}
            dependencyEdges={dependencyEdges}
          />
        )}
      </main>
    </div>
  );
}
