'use client'

import { useEffect, useState, type ComponentType } from 'react'

export type MarkdownRenderer = ComponentType<{ content: string; pane?: boolean }>

// Shared by the pane and the panel, so the file is requested once per page life.
let loaded: MarkdownRenderer | null = null
let inFlight: Promise<MarkdownRenderer | null> | null = null

/** Resolves to null when the file cannot be loaded; the next call then tries again. */
const load = () =>
    (inFlight ??= import('./MarkdownText')
        .then(
            (m) => (loaded = m.default),
            () => null,
        )
        .finally(() => {
            inFlight = null
        }))

/**
 * Loads the Markdown renderer once `wanted` is true (spec 014 Req 2, 6). After a failure it tries
 * again when `retryKey` changes or `wanted` turns true again. `settled` is true when the file is
 * ready or the current attempt has failed.
 */
export function useMarkdown(wanted: boolean, retryKey: number) {
    const [Markdown, setMarkdown] = useState<MarkdownRenderer | null>(() => loaded)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (Markdown) return
        if (!wanted) {
            setFailed(false)
            return
        }
        let current = true
        void load().then((renderer) => {
            if (!current) return
            if (renderer) setMarkdown(() => renderer)
            else setFailed(true)
        })
        return () => {
            current = false
        }
    }, [wanted, retryKey, Markdown])

    return { Markdown, settled: Markdown !== null || failed }
}

/** Formatted when the renderer is there, plain text with its line breaks until then. */
export function MessageText({
    content,
    Markdown,
    pane,
}: {
    content: string
    Markdown: MarkdownRenderer | null
    pane?: boolean
}) {
    return Markdown ? <Markdown content={content} pane={pane} /> : <p className="whitespace-pre-wrap">{content}</p>
}
