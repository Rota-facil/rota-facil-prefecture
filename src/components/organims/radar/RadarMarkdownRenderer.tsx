"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function RadarMarkdownRenderer({
  content,
}: {
  content: string;
}) {
  return (
    <div className="radar-markdown space-y-3 text-[0.82rem] leading-6 text-slate-700">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="text-base font-semibold tracking-tight text-slate-950">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h3 className="text-sm font-semibold tracking-tight text-slate-950">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-sm font-semibold text-slate-900">{children}</h4>
          ),
          p: ({ children }) => <p>{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5">{children}</ol>
          ),
          li: ({ children }) => <li className="pl-1">{children}</li>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-blue-700 underline decoration-blue-200 underline-offset-2 hover:text-blue-900"
            >
              {children}
            </a>
          ),
          code: ({ children, className }) =>
            className ? (
              <code className="block overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                {children}
              </code>
            ) : (
              <code className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-900">
                {children}
              </code>
            ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto">{children}</pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-blue-300 pl-3 italic text-slate-500">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-50 text-[0.68rem] uppercase tracking-wide text-slate-500">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="whitespace-nowrap px-3 py-2 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-t border-slate-100 px-3 py-2 align-top">
              {children}
            </td>
          ),
          hr: () => <hr className="border-slate-100" />,
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
