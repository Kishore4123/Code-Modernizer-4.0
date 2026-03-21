// Language detection for COBOL and Java using keyword/syntax pattern matching

export type DetectedLanguage = "cobol" | "java" | "unknown";

interface DetectionResult {
  language: DetectedLanguage;
  confidence: number; // 0-1
  signals: string[];
}

const COBOL_KEYWORDS = [
  "IDENTIFICATION DIVISION",
  "ENVIRONMENT DIVISION",
  "DATA DIVISION",
  "PROCEDURE DIVISION",
  "WORKING-STORAGE SECTION",
  "FILE SECTION",
  "LINKAGE SECTION",
  "PERFORM",
  "MOVE",
  "DISPLAY",
  "ACCEPT",
  "STOP RUN",
  "GOBACK",
  "PIC ",
  "PICTURE ",
  "COMPUTE",
  "IF ",
  "EVALUATE",
  "WHEN ",
  "END-IF",
  "END-PERFORM",
  "END-EVALUATE",
  "COPY ",
  "CALL ",
  "PROGRAM-ID",
  "01 ",
  "05 ",
  "77 ",
  "88 ",
];

const COBOL_PATTERNS = [
  /^\s{6}\*/m, // comment in column 7
  /PIC\s+(X|9|S9|V9)/i,
  /\d{2}\s+\w[\w-]*\s+PIC/i,
  /PERFORM\s+\w[\w-]*\s+(THRU|THROUGH)/i,
  /MOVE\s+\w[\w-]*\s+TO\s+\w/i,
  /VALUE\s+(SPACES|ZEROS|LOW-VALUES|HIGH-VALUES)/i,
];

const JAVA_KEYWORDS = [
  "public class",
  "private class",
  "protected class",
  "public static void main",
  "import java.",
  "import javax.",
  "package ",
  "System.out.println",
  "System.err.",
  "@Override",
  "@Deprecated",
  "extends ",
  "implements ",
  "interface ",
  "abstract class",
  "final class",
  "new ",
  "try {",
  "catch (",
  "throw new",
  "throws ",
  "synchronized ",
];

const JAVA_PATTERNS = [
  /public\s+static\s+void\s+main\s*\(\s*String/,
  /import\s+[\w.]+;/,
  /package\s+[\w.]+;/,
  /(public|private|protected)\s+(static\s+)?\w+\s+\w+\s*\(/,
  /\bnew\s+\w+\s*\(/,
  /@\w+(\(.*\))?/,
  /\bclass\s+\w+\s*(extends|implements)/,
];

function countMatches(code: string, keywords: string[], patterns: RegExp[]): { count: number; signals: string[] } {
  const upperCode = code.toUpperCase();
  const signals: string[] = [];
  let count = 0;

  for (const kw of keywords) {
    if (upperCode.includes(kw.toUpperCase())) {
      count++;
      signals.push(`keyword: ${kw.trim()}`);
    }
  }

  for (const pat of patterns) {
    if (pat.test(code)) {
      count++;
      signals.push(`pattern: ${pat.source.slice(0, 30)}`);
    }
  }

  return { count, signals };
}

export function detectLanguage(code: string): DetectionResult {
  if (!code.trim()) {
    return { language: "unknown", confidence: 0, signals: [] };
  }

  const cobol = countMatches(code, COBOL_KEYWORDS, COBOL_PATTERNS);
  const java = countMatches(code, JAVA_KEYWORDS, JAVA_PATTERNS);

  const total = cobol.count + java.count;
  if (total === 0) {
    return { language: "unknown", confidence: 0, signals: ["No recognizable patterns found"] };
  }

  if (cobol.count > java.count) {
    return {
      language: "cobol",
      confidence: Math.min(cobol.count / Math.max(total, 8), 1),
      signals: cobol.signals.slice(0, 6),
    };
  }

  if (java.count > cobol.count) {
    return {
      language: "java",
      confidence: Math.min(java.count / Math.max(total, 8), 1),
      signals: java.signals.slice(0, 6),
    };
  }

  return { language: "unknown", confidence: 0.3, signals: ["Ambiguous — equal COBOL/Java signals"] };
}

export function detectLanguageFromExtension(filename: string): DetectedLanguage | null {
  const ext = filename.toLowerCase().split(".").pop();
  switch (ext) {
    case "cob":
    case "cbl":
      return "cobol";
    case "java":
      return "java";
    case "txt":
      return null; // needs content analysis
    default:
      return null;
  }
}
