import type { CSSProperties } from "react";

/* Words written in bulbs: dots that light one letter after another. */
const HUES = ["#ffb27a", "#ff8fc4", "#c0a2ff", "#8fc0ff", "#7fe6cb", "#ffd976"];

export function Bulbs({ text, lit = true, after = 0, className = "" }: { text: string; lit?: boolean; after?: number; className?: string }) {
  return (
    <span className={`bulbs ${className}`} data-lit={lit || undefined}>
      <span className="sr">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, n, all) => {
          const before = all.slice(0, n).join(" ").length;
          return (
            <span key={n} className="word">
              {[...word].map((c, i) => (
                <i key={i} style={{ "--hue": HUES[(before + i) % HUES.length], "--n": before + i + after } as CSSProperties}>
                  {c}
                </i>
              ))}
            </span>
          );
        })}
      </span>
    </span>
  );
}
