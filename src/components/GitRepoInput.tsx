import { useState } from "react";
import { GitBranch, Loader2, FolderGit2, AlertCircle } from "lucide-react";
import { detectLanguage, detectLanguageFromExtension, type DetectedLanguage } from "@/lib/languageDetection";
import type { UploadedFile } from "@/components/FileUpload";

interface GitRepoInputProps {
  onFilesProcessed: (files: UploadedFile[]) => void;
  isProcessing: boolean;
}

const SUPPORTED_EXTENSIONS = [".cob", ".cbl", ".java", ".txt"];

function parseGitHubUrl(url: string): { owner: string; repo: string; branch?: string; path?: string } | null {
  try {
    const u = new URL(url.trim());
    if (!u.hostname.includes("github.com")) return null;

    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;

    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/, "");
    let branch: string | undefined;
    let path: string | undefined;

    // github.com/owner/repo/tree/branch/path or github.com/owner/repo/blob/branch/path
    if (parts.length > 3 && (parts[2] === "tree" || parts[2] === "blob")) {
      branch = parts[3];
      if (parts.length > 4) {
        path = parts.slice(4).join("/");
      }
    }

    return { owner, repo, branch, path };
  } catch {
    return null;
  }
}

async function fetchRepoFiles(
  owner: string,
  repo: string,
  branch?: string,
  path?: string
): Promise<UploadedFile[]> {
  const ref = branch || "main";
  const apiPath = path ? `contents/${path}` : "contents";
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/${apiPath}?ref=${ref}`;

  const response = await fetch(apiUrl);
  if (!response.ok) {
    // Try "master" if "main" failed and no branch specified
    if (!branch && response.status === 404) {
      const retryUrl = `https://api.github.com/repos/${owner}/${repo}/${apiPath}?ref=master`;
      const retryResponse = await fetch(retryUrl);
      if (!retryResponse.ok) {
        throw new Error(`Repository not found or not accessible (${retryResponse.status})`);
      }
      return processApiResponse(await retryResponse.json(), owner, repo, "master");
    }
    throw new Error(`Failed to fetch repository (${response.status})`);
  }

  return processApiResponse(await response.json(), owner, repo, ref);
}

async function processApiResponse(
  data: any,
  owner: string,
  repo: string,
  ref: string
): Promise<UploadedFile[]> {
  const items = Array.isArray(data) ? data : [data];
  const files: UploadedFile[] = [];

  // Collect all supported files, including from subdirectories
  const filesToFetch: { name: string; download_url: string }[] = [];
  const dirsToExplore: string[] = [];

  for (const item of items) {
    if (item.type === "file") {
      const ext = "." + (item.name.split(".").pop()?.toLowerCase() || "");
      if (SUPPORTED_EXTENSIONS.includes(ext)) {
        filesToFetch.push({ name: item.path || item.name, download_url: item.download_url });
      }
    } else if (item.type === "dir") {
      dirsToExplore.push(item.path);
    }
  }

  // Explore up to 3 levels of subdirectories
  for (const dir of dirsToExplore.slice(0, 20)) {
    try {
      const dirUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${dir}?ref=${ref}`;
      const dirResp = await fetch(dirUrl);
      if (dirResp.ok) {
        const dirItems = await dirResp.json();
        if (Array.isArray(dirItems)) {
          for (const item of dirItems) {
            if (item.type === "file") {
              const ext = "." + (item.name.split(".").pop()?.toLowerCase() || "");
              if (SUPPORTED_EXTENSIONS.includes(ext)) {
                filesToFetch.push({ name: item.path || item.name, download_url: item.download_url });
              }
            }
          }
        }
      }
    } catch {
      // Skip inaccessible dirs
    }
  }

  // Fetch file contents
  for (const file of filesToFetch.slice(0, 30)) {
    try {
      const contentResp = await fetch(file.download_url);
      if (!contentResp.ok) continue;
      const content = await contentResp.text();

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

      files.push({ name: file.name, content, language, confidence, signals });
    } catch {
      // Skip unreadable files
    }
  }

  return files;
}

export default function GitRepoInput({ onFilesProcessed, isProcessing }: GitRepoInputProps) {
  const [repoUrl, setRepoUrl] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedFiles, setFetchedFiles] = useState<UploadedFile[]>([]);

  const handleFetch = async () => {
    setError(null);
    const parsed = parseGitHubUrl(repoUrl);
    if (!parsed) {
      setError("Please enter a valid GitHub repository URL");
      return;
    }

    setIsFetching(true);
    try {
      const files = await fetchRepoFiles(parsed.owner, parsed.repo, parsed.branch, parsed.path);
      if (files.length === 0) {
        setError("No supported files found (.cob, .cbl, .java, .txt)");
      } else {
        setFetchedFiles(files);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch repository");
    } finally {
      setIsFetching(false);
    }
  };

  const handleProcess = () => {
    if (fetchedFiles.length > 0) onFilesProcessed(fetchedFiles);
  };

  const busy = isFetching || isProcessing;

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

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <FolderGit2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => { setRepoUrl(e.target.value); setError(null); }}
            placeholder="https://github.com/owner/repo"
            className="w-full pl-10 pr-4 py-2.5 rounded-md bg-secondary/50 border border-border text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
          />
        </div>
        <button
          onClick={handleFetch}
          disabled={busy || !repoUrl.trim()}
          className={`
            px-4 py-2.5 rounded-md text-sm font-medium shrink-0
            transition-all duration-150 active:scale-[0.97]
            ${busy || !repoUrl.trim()
              ? "bg-secondary text-muted-foreground cursor-not-allowed"
              : "bg-primary text-primary-foreground hover:brightness-110"
            }
          `}
        >
          {isFetching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Fetch"
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-destructive animate-fade-up">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Public GitHub repos only. We'll scan for .cob, .cbl, .java, and .txt files and auto-detect the language.
      </p>

      {fetchedFiles.length > 0 && (
        <div className="space-y-2 animate-fade-up">
          <p className="text-xs text-muted-foreground font-medium">
            Found {fetchedFiles.length} file{fetchedFiles.length > 1 ? "s" : ""}:
          </p>
          {fetchedFiles.map((file, i) => (
            <div
              key={file.name}
              className="flex items-center gap-3 p-3 rounded-md bg-secondary/50 border border-border animate-fade-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <GitBranch className="h-4 w-4 text-primary shrink-0" />
              <span className="font-mono text-sm truncate flex-1">{file.name}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full border font-medium ${LANGUAGE_COLORS[file.language]}`}
              >
                {LANGUAGE_LABELS[file.language]}
                {file.language !== "unknown" && file.confidence < 1 && (
                  <span className="ml-1 opacity-70">{Math.round(file.confidence * 100)}%</span>
                )}
              </span>
            </div>
          ))}

          <button
            onClick={handleProcess}
            disabled={isProcessing}
            className={`
              w-full mt-3 py-2.5 px-4 rounded-md font-medium text-sm
              transition-all duration-200 ease-out active:scale-[0.98]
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
                Analyze {fetchedFiles.length} file{fetchedFiles.length > 1 ? "s" : ""}
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
