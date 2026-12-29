'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * Tailwind-styled component map for `react-markdown`. Declared at
 * module scope so React doesn't recreate the object identity on
 * every render of every bubble.
 *
 * Headings are deliberately rendered AS paragraphs with bold weight -
 * a chat bubble shouldn't ever sport a 36px H1, the Markdown semantic
 * is "this line is a header" not "use display typography".
 */
const markdownComponents: React.ComponentProps<typeof ReactMarkdown>['components'] = {
    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
    ul: ({ children }) => (
        <ul className="mb-2 last:mb-0 list-disc list-inside space-y-0.5">{children}</ul>
    ),
    ol: ({ children }) => (
        <ol className="mb-2 last:mb-0 list-decimal list-inside space-y-0.5">{children}</ol>
    ),
    li: ({ children }) => <li className="my-0">{children}</li>,
    code: ({ className, children }) => {
        const isFenced = !!className?.startsWith('language-')
        return isFenced ? (
            <code
                className={`block overflow-x-auto rounded bg-black/20 dark:bg-white/10 p-2 text-xs font-mono ${className ?? ''}`}
            >
                {children}
            </code>
        ) : (
            <code className="rounded bg-black/15 dark:bg-white/15 px-1 py-0.5 text-[0.85em] font-mono">
                {children}
            </code>
        )
    },
    pre: ({ children }) => <pre className="mb-2 last:mb-0">{children}</pre>,
    a: ({ children, href }) => (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:opacity-80"
        >
            {children}
        </a>
    ),
    h1: ({ children }) => <p className="mt-1 mb-1 font-semibold">{children}</p>,
    h2: ({ children }) => <p className="mt-1 mb-1 font-semibold">{children}</p>,
    h3: ({ children }) => <p className="mt-1 mb-1 font-semibold">{children}</p>,
    h4: ({ children }) => <p className="mt-1 mb-1 font-semibold">{children}</p>,
    h5: ({ children }) => <p className="mt-1 mb-1 font-semibold">{children}</p>,
    h6: ({ children }) => <p className="mt-1 mb-1 font-semibold">{children}</p>,
    blockquote: ({ children }) => (
        <blockquote className="my-2 border-l-2 border-current/30 pl-3 italic opacity-90">
            {children}
        </blockquote>
    ),
    hr: () => <hr className="my-3 border-current/20" />,
    table: ({ children }) => (
        <div className="overflow-x-auto">
            <table className="my-2 w-full border-collapse text-xs">{children}</table>
        </div>
    ),
    th: ({ children }) => (
        <th className="border border-current/20 bg-current/5 px-2 py-1 text-left font-semibold">
            {children}
        </th>
    ),
    td: ({ children }) => (
        <td className="border border-current/20 px-2 py-1">{children}</td>
    ),
    img: () => null, // disallow inline images in chat bubbles
}

// The panel's map with the terminal's surfaces: code sits on --term-line, links are underlined
// amber (the token, not text-primary, which is the ink colour), tables and code blocks scroll inside the row.
const paneMarkdown: typeof markdownComponents = {
    ...markdownComponents,
    code: ({ className, children }) =>
        className?.startsWith('language-') ? (
            <code className={`block overflow-x-auto rounded bg-[var(--term-line)] p-2 text-xs font-mono ${className}`}>
                {children}
            </code>
        ) : (
            <code className="rounded bg-[var(--term-line)] px-1 py-0.5 text-[0.85em] font-mono">{children}</code>
        ),
    pre: ({ children }) => <pre className="mb-2 max-w-full overflow-x-auto last:mb-0">{children}</pre>,
    a: ({ children, href }) => (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--button-primary-bg)] underline underline-offset-2 hover:opacity-80"
        >
            {children}
        </a>
    ),
    table: ({ children }) => (
        <table className="my-2 block max-w-full overflow-x-auto border-collapse text-xs">{children}</table>
    ),
}

const markdownPlugins = [remarkGfm]

/** Loaded on demand by `useMarkdown` (spec 014): never import this file statically. */
export default function MarkdownText({ content, pane }: { content: string; pane?: boolean }) {
    return (
        <ReactMarkdown remarkPlugins={markdownPlugins} components={pane ? paneMarkdown : markdownComponents}>
            {content}
        </ReactMarkdown>
    )
}
