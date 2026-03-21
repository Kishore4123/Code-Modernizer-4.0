import type { DependencyEdge } from "@/lib/codeParser";

interface DependencyGraphProps {
  edges: DependencyEdge[];
}

const TYPE_COLORS: Record<string, string> = {
  calls: "border-primary/60 text-primary",
  imports: "border-info/60 text-info",
  extends: "border-warning/60 text-warning",
  implements: "border-success/60 text-success",
};

export default function DependencyGraph({ edges }: DependencyGraphProps) {
  if (edges.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        No dependencies detected
      </div>
    );
  }

  // Get unique nodes
  const nodes = new Set<string>();
  edges.forEach((e) => {
    nodes.add(e.from);
    nodes.add(e.to);
  });

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex gap-4 text-xs">
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <div key={type} className="flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full border-2 ${color}`} />
            <span className="text-muted-foreground capitalize">{type}</span>
          </div>
        ))}
      </div>

      {/* Node list with edges */}
      <div className="grid gap-2">
        {edges.map((edge, i) => (
          <div
            key={i}
            className="flex items-center gap-3 p-2.5 rounded-md bg-secondary/30 border border-border text-sm font-mono animate-fade-up"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span className="text-foreground truncate max-w-[140px]">{edge.from}</span>
            <span className={`text-xs px-2 py-0.5 rounded border ${TYPE_COLORS[edge.type]}`}>
              {edge.type}
            </span>
            <span className="text-muted-foreground">→</span>
            <span className="text-foreground truncate max-w-[140px]">{edge.to}</span>
          </div>
        ))}
      </div>

      {/* Stats */}
      <div className="text-xs text-muted-foreground pt-2 border-t border-border">
        {nodes.size} nodes · {edges.length} edges
      </div>
    </div>
  );
}
