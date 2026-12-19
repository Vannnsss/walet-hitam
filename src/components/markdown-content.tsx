import React from "react";

/**
 * Renderer Markdown ringan & aman (tanpa dangerouslySetInnerHTML → bebas XSS).
 * Mendukung heading (#, ##, ###), list (- / *), quote (>), bold (**text**), italic (*text*), dan paragraf.
 */
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx} className="font-semibold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono dark:bg-slate-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyBase}`} className="list-disc space-y-1.5 pl-6 text-slate-700 dark:text-slate-300">
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2));
      return;
    }

    flushList(idx);

    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={idx} className="mt-6 text-lg font-semibold text-slate-900 dark:text-white">
          {renderInline(line.slice(4))}
        </h3>,
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={idx} className="mt-8 text-xl font-bold text-slate-900 dark:text-white">
          {renderInline(line.slice(3))}
        </h2>,
      );
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={idx} className="mt-8 text-2xl font-bold text-slate-900 dark:text-white">
          {renderInline(line.slice(2))}
        </h1>,
      );
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={idx}
          className="border-l-4 border-amber-500 bg-amber-50/70 px-4 py-2 text-sm italic text-slate-700 dark:bg-amber-950/30 dark:text-slate-300"
        >
          {renderInline(line.slice(2))}
        </blockquote>,
      );
    } else {
      blocks.push(
        <p key={idx} className="leading-relaxed text-slate-700 dark:text-slate-300">
          {renderInline(line)}
        </p>,
      );
    }
  });

  flushList(lines.length);

  return <div className="space-y-4">{blocks}</div>;
}
