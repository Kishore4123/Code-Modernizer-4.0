// Simple AST-like code parser for COBOL and Java
// Extracts functions, classes, and dependencies

import type { DetectedLanguage } from "./languageDetection";

export interface ParsedFunction {
  name: string;
  startLine: number;
  endLine: number;
  body: string;
  calls: string[]; // functions this one calls
}

export interface ParsedClass {
  name: string;
  methods: ParsedFunction[];
  fields: string[];
  extends?: string;
  implements?: string[];
}

export interface ParsedFile {
  filename: string;
  language: DetectedLanguage;
  functions: ParsedFunction[];
  classes: ParsedClass[];
  imports: string[];
  dependencies: string[]; // files or modules depended on
  lineCount: number;
  deadCode: string[]; // unused function names
}

export interface DependencyEdge {
  from: string;
  to: string;
  type: "calls" | "imports" | "extends" | "implements";
}

function parseCobol(code: string, filename: string): ParsedFile {
  const lines = code.split("\n");
  const functions: ParsedFunction[] = [];
  const imports: string[] = [];
  const dependencies: string[] = [];

  // Extract COPY statements (imports)
  const copyPattern = /COPY\s+([\w-]+)/gi;
  let match;
  while ((match = copyPattern.exec(code)) !== null) {
    imports.push(match[1]);
    dependencies.push(match[1]);
  }

  // Extract CALL statements
  const callPattern = /CALL\s+['"]?([\w-]+)['"]?/gi;
  const calls: string[] = [];
  while ((match = callPattern.exec(code)) !== null) {
    calls.push(match[1]);
    if (!dependencies.includes(match[1])) dependencies.push(match[1]);
  }

  // Extract paragraphs/sections (COBOL "functions")
  const paragraphPattern = /^[\s]{0,6}([\w-]+)\s*(SECTION)?\.\s*$/gm;
  const paragraphStarts: { name: string; line: number }[] = [];

  lines.forEach((line, i) => {
    const trimmed = line.trimStart();
    // Skip division/section headers
    if (/^(IDENTIFICATION|ENVIRONMENT|DATA|PROCEDURE)\s+DIVISION/i.test(trimmed)) return;
    if (/^(WORKING-STORAGE|FILE|LINKAGE|LOCAL-STORAGE)\s+SECTION/i.test(trimmed)) return;

    const m = trimmed.match(/^([\w][\w-]*)\s*(SECTION)?\.\s*$/);
    if (m && m[1].length > 1) {
      paragraphStarts.push({ name: m[1], line: i });
    }
  });

  for (let i = 0; i < paragraphStarts.length; i++) {
    const start = paragraphStarts[i];
    const endLine = i + 1 < paragraphStarts.length ? paragraphStarts[i + 1].line - 1 : lines.length - 1;
    const body = lines.slice(start.line, endLine + 1).join("\n");

    const fnCalls: string[] = [];
    const performPattern = /PERFORM\s+([\w-]+)/gi;
    let pm;
    while ((pm = performPattern.exec(body)) !== null) {
      fnCalls.push(pm[1]);
    }

    functions.push({
      name: start.name,
      startLine: start.line + 1,
      endLine: endLine + 1,
      body,
      calls: fnCalls,
    });
  }

  // Find dead code (functions never called)
  const allCalled = new Set(functions.flatMap((f) => f.calls));
  const deadCode = functions
    .filter((f) => !allCalled.has(f.name) && f.name !== paragraphStarts[0]?.name)
    .map((f) => f.name);

  return {
    filename,
    language: "cobol",
    functions,
    classes: [],
    imports,
    dependencies,
    lineCount: lines.length,
    deadCode,
  };
}

function parseJava(code: string, filename: string): ParsedFile {
  const lines = code.split("\n");
  const imports: string[] = [];
  const dependencies: string[] = [];
  const classes: ParsedClass[] = [];

  // Extract imports
  const importPattern = /import\s+([\w.]+);/g;
  let match;
  while ((match = importPattern.exec(code)) !== null) {
    imports.push(match[1]);
    const parts = match[1].split(".");
    dependencies.push(parts[parts.length - 1]);
  }

  // Extract classes
  const classPattern = /(?:public|private|protected)?\s*(?:abstract|final)?\s*class\s+(\w+)(?:\s+extends\s+(\w+))?(?:\s+implements\s+([\w,\s]+))?/g;
  while ((match = classPattern.exec(code)) !== null) {
    const className = match[1];
    const extendsClass = match[2] || undefined;
    const implementsList = match[3]
      ? match[3].split(",").map((s) => s.trim())
      : undefined;

    if (extendsClass && !dependencies.includes(extendsClass)) {
      dependencies.push(extendsClass);
    }
    if (implementsList) {
      implementsList.forEach((i) => {
        if (!dependencies.includes(i)) dependencies.push(i);
      });
    }

    classes.push({
      name: className,
      methods: [],
      fields: [],
      extends: extendsClass,
      implements: implementsList,
    });
  }

  // Extract methods
  const methodPattern = /(?:public|private|protected)\s+(?:static\s+)?(?:final\s+)?(\w+(?:<[\w<>,\s]+>)?)\s+(\w+)\s*\(([^)]*)\)/g;
  const functions: ParsedFunction[] = [];

  while ((match = methodPattern.exec(code)) !== null) {
    const methodName = match[2];
    const startIdx = code.lastIndexOf("\n", match.index);
    const startLine = code.substring(0, startIdx).split("\n").length;

    // Find method body by counting braces
    let braceCount = 0;
    let endLine = startLine;
    let foundOpen = false;
    for (let i = startLine - 1; i < lines.length; i++) {
      for (const ch of lines[i]) {
        if (ch === "{") { braceCount++; foundOpen = true; }
        if (ch === "}") braceCount--;
      }
      if (foundOpen && braceCount === 0) {
        endLine = i + 1;
        break;
      }
    }

    const body = lines.slice(startLine - 1, endLine).join("\n");

    // Find method calls within body
    const callsInBody: string[] = [];
    const callPat = /(\w+)\s*\(/g;
    let cm;
    while ((cm = callPat.exec(body)) !== null) {
      if (!["if", "for", "while", "switch", "catch", "return", methodName].includes(cm[1])) {
        callsInBody.push(cm[1]);
      }
    }

    const fn: ParsedFunction = {
      name: methodName,
      startLine,
      endLine,
      body,
      calls: [...new Set(callsInBody)],
    };

    functions.push(fn);

    // Add to matching class
    const ownerClass = classes.find((c) => body.includes(c.name) || code.indexOf(match![0]) > code.indexOf(`class ${c.name}`));
    if (ownerClass) {
      ownerClass.methods.push(fn);
    }
  }

  // Fields
  const fieldPattern = /(?:public|private|protected)\s+(?:static\s+)?(?:final\s+)?(\w+)\s+(\w+)\s*[;=]/g;
  while ((match = fieldPattern.exec(code)) !== null) {
    const fieldName = match[2];
    // Try to add to the last class found before this position
    for (const cls of [...classes].reverse()) {
      const clsIdx = code.indexOf(`class ${cls.name}`);
      if (match.index > clsIdx) {
        cls.fields.push(fieldName);
        break;
      }
    }
  }

  // Dead code
  const allCalled = new Set(functions.flatMap((f) => f.calls));
  const deadCode = functions
    .filter((f) => !allCalled.has(f.name) && f.name !== "main")
    .map((f) => f.name);

  return {
    filename,
    language: "java",
    functions,
    classes,
    imports,
    dependencies,
    lineCount: lines.length,
    deadCode,
  };
}

export function parseCode(code: string, filename: string, language: DetectedLanguage): ParsedFile {
  if (language === "cobol") return parseCobol(code, filename);
  if (language === "java") return parseJava(code, filename);

  return {
    filename,
    language: "unknown",
    functions: [],
    classes: [],
    imports: [],
    dependencies: [],
    lineCount: code.split("\n").length,
    deadCode: [],
  };
}

export function buildDependencyGraph(files: ParsedFile[]): DependencyEdge[] {
  const edges: DependencyEdge[] = [];

  for (const file of files) {
    for (const imp of file.imports) {
      edges.push({ from: file.filename, to: imp, type: "imports" });
    }
    for (const cls of file.classes) {
      if (cls.extends) {
        edges.push({ from: cls.name, to: cls.extends, type: "extends" });
      }
      if (cls.implements) {
        for (const iface of cls.implements) {
          edges.push({ from: cls.name, to: iface, type: "implements" });
        }
      }
    }
    for (const fn of file.functions) {
      for (const call of fn.calls) {
        edges.push({ from: fn.name, to: call, type: "calls" });
      }
    }
  }

  return edges;
}

export function optimizeContext(parsed: ParsedFile): string {
  // Remove comments, dead code, and unused functions
  const liveFunctions = parsed.functions.filter(
    (f) => !parsed.deadCode.includes(f.name)
  );

  const lines: string[] = [];
  lines.push(`// File: ${parsed.filename} (${parsed.language})`);
  lines.push(`// Functions: ${liveFunctions.length}, Classes: ${parsed.classes.length}`);
  lines.push("");

  if (parsed.imports.length > 0) {
    lines.push("// Dependencies: " + parsed.imports.join(", "));
    lines.push("");
  }

  for (const cls of parsed.classes) {
    lines.push(`// Class: ${cls.name}${cls.extends ? ` extends ${cls.extends}` : ""}${cls.implements?.length ? ` implements ${cls.implements.join(", ")}` : ""}`);
  }

  for (const fn of liveFunctions) {
    // Strip comment lines from body
    const cleanBody = fn.body
      .split("\n")
      .filter((l) => {
        const trimmed = l.trim();
        return !trimmed.startsWith("//") && !trimmed.startsWith("*") && trimmed !== "/*" && trimmed !== "*/";
      })
      .join("\n");
    lines.push(cleanBody);
    lines.push("");
  }

  return lines.join("\n");
}
