Project Overview
The project is a Legacy Code Modernization Engine, designed as a web-based tool to help developers analyze, clean, and convert legacy codebases (specifically COBOL and Java) into modern programming languages (Python or Go).

Core Workflow and Capabilities
The application follows a structured pipeline: "Upload → Detect → Parse → Optimize → Convert".

Language Detection: The system automatically identifies whether the uploaded files are written in COBOL or Java. It uses a combination of file extension checking (e.g., .cbl, .java) and content analysis using regular expressions and keyword matching (e.g., detecting PROCEDURE DIVISION for COBOL or public static void main for Java).

Code Parsing & Analysis: The codeParser.ts library performs lightweight, AST-like parsing using regular expressions to extract key structural elements from the source code.

For Java, it identifies imports, classes (including extends and implements relationships), fields, and methods.

For COBOL, it identifies dependencies (via COPY and CALL statements) and functions/paragraphs.

Dead Code Detection: It tracks function calls and flags "dead code" (methods or paragraphs that are defined but never invoked within the file).

Dependency Mapping: The engine builds a directed dependency graph showing relationships between different code entities, categorizing them into calls, imports, extends, and implements.

Context Optimization: Before translation, the code is optimized. This process strips out comments and removes the identified dead code to provide a cleaner, smaller context payload for the conversion step.

Code Conversion (Mock LLM): The project currently uses a simulated Large Language Model (LLM) function to translate the optimized legacy code into Python or Go. The mock conversion outputs the translated code alongside an "explanation" detailing structural changes (e.g., changing COBOL divisions to modern modules or Java classes to Python dataclasses) and highlighting risky conversions (like numeric precision issues or thread safety).

User Interface Features
Built as a modern React application, the frontend provides several interactive panels:

Input Hub: Users can either upload files directly or input a Git repository URL (supported by the UI, though the backend integration is abstracted).

Analysis Panel: Displays aggregated statistics across the uploaded codebase, such as Total Lines, Functions, Classes, and the amount of Dead Code. It breaks down each file, showing the line numbers for functions and explicitly flagging unused functions with warning icons.

Dependency Graph: A visual list component that maps out how different parts of the code interact with each other, using color-coded badges for different connection types.

Results View: Displays the final converted code alongside the explanations of the changes made during the modernization process.
