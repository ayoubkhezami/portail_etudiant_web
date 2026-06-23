"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeRaw from "rehype-raw";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";

import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

/**
 * Renders LLM Markdown with GFM (tables, lists), LaTeX math, syntax-highlighted
 * code blocks, inline code, blockquotes and inline HTML.
 *
 * Wrap output in `.md` for typography styling (see globals.css).
 */

const COMPONENTS = {
  // Tables scroll horizontally inside their own container so the page never does.
  table: ({ node, ...props }) => (
    <div className="md-table-wrap">
      <table {...props} />
    </div>
  ),
  // Open links safely in a new tab.
  a: ({ node, ...props }) => (
    <a target="_blank" rel="noopener noreferrer" {...props} />
  ),
};

export default function Markdown({ children, className = "" }) {
  return (
    <div className={`md ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeRaw,
          [rehypeKatex, { throwOnError: false, strict: false }],
          [rehypeHighlight, { detect: true, ignoreMissing: true }],
        ]}
        components={COMPONENTS}
      >
        {typeof children === "string" ? children : ""}
      </ReactMarkdown>
    </div>
  );
}
