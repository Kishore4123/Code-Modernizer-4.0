import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileCode, X, FileText } from "lucide-react";
import { detectLanguage, detectLanguageFromExtension, type DetectedLanguage } from "@/lib/languageDetection";

export interface UploadedFile {
  name: string;
  content: string;
  language: DetectedLanguage;
  confidence: number;
  signals: string[];
}

interface FileUploadProps {
  onFilesProcessed: (files: UploadedFile[]) => void;
  isProcessing: boolean;
}

const LANGUAGE_COLORS: Record<string, string> = {
  cobol: "bg-warning/15 text-warning border-warning/30",
  java: "bg-info/15 text-info border-info/30",
  unknown: "bg-muted text-muted-foreground border-border",
};

const LANGUAGE_LABELS: Record<string, string> = {
  cobol: "COBOL",
  java: "Java",
  unknown: "Unknown",
};

export default function FileUpload({ onFilesProcessed, isProcessing }: FileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);

  const onDrop = useCallback(
    (accepted: File[]) => {
      const readers = accepted.map(
        (file) =>
          new Promise<UploadedFile>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const content = reader.result as string;
              const extLang = detectLanguageFromExtension(file.name);

              let language: DetectedLanguage;
              let confidence = 1;
              let signals: string[] = [];

              if (extLang) {
                language = extLang;
                signals = [`Detected from extension: .${file.name.split(".").pop()}`];
              } else {
                const result = detectLanguage(content);
                language = result.language;
                confidence = result.confidence;
                signals = result.signals;
              }

              resolve({ name: file.name, content, language, confidence, signals });
            };
            reader.readAsText(file);
          })
      );

      Promise.all(readers).then((processed) => {
        setFiles((prev) => [...prev, ...processed]);
      });
    },
    []
  );

  const removeFile = (name: string) => {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  };

  const handleProcess = () => {
    if (files.length > 0) onFilesProcessed(files);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/plain": [".txt", ".cob", ".cbl", ".java"],
    },
    multiple: true,
  });

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={`
          relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
          transition-all duration-300 ease-out
          ${isDragActive
            ? "border-primary bg-primary/5 glow-primary"
            : "border-border hover:border-primary/50 hover:bg-secondary/30"
          }
        `}
      >
        <input {...getInputProps()} />
        <Upload className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
        <p className="text-foreground font-medium mb-1">
          {isDragActive ? "Drop files here" : "Drag & drop legacy code files"}
        </p>
        <p className="text-sm text-muted-foreground">
          Supports .cob, .cbl, .java, and .txt files
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, i) => (
            <div
              key={file.name}
              className="flex items-center gap-3 p-3 rounded-md bg-secondary/50 border border-border animate-fade-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <FileCode className="h-4 w-4 text-primary shrink-0" />
              <span className="font-mono text-sm truncate flex-1">{file.name}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full border font-medium ${LANGUAGE_COLORS[file.language]}`}
              >
                {LANGUAGE_LABELS[file.language]}
                {file.language !== "unknown" && file.confidence < 1 && (
                  <span className="ml-1 opacity-70">{Math.round(file.confidence * 100)}%</span>
                )}
              </span>
              <button
                onClick={() => removeFile(file.name)}
                className="text-muted-foreground hover:text-destructive transition-colors p-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <button
            onClick={handleProcess}
            disabled={isProcessing}
            className={`
              w-full mt-3 py-2.5 px-4 rounded-md font-medium text-sm
              transition-all duration-200 ease-out
              active:scale-[0.98]
              ${isProcessing
                ? "bg-primary/30 text-primary/50 cursor-wait"
                : "bg-primary text-primary-foreground hover:brightness-110 glow-primary"
              }
            `}
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                Analyzing & Converting…
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <FileText className="h-4 w-4" />
                Analyze {files.length} file{files.length > 1 ? "s" : ""}
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
