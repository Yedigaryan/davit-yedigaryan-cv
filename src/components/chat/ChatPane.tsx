'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { captionClass } from '@/components/home/HomeSection'
import { useChat } from './ChatProvider'
import { visibleMessages } from './history'
import { OfflineFallbackCard, TypingDots } from './parts'
import { MessageText, useMarkdown } from './useMarkdown'

const PLACEHOLDER = "ask me anything: my experience, what I built, or whether I'm a fit for your team"

/**
 * Fig. 2 (spec 008): the assistant as a terminal pane in the hero. A view over the shared
 * ChatProvider; the floating panel is the other view. Fixed 360px box, the log scrolls inside it.
 */
export default function ChatPane() {
    const {
        hydrated,
        configured,
        messages,
        loading,
        error,
        isOffline,
        welcomeMessage,
        telegramUrl,
        telegramFallbackUrl,
        send,
        cancel,
        registerPane,
        acquireProbe,
    } = useChat()
    const fieldId = useId()
    const [input, setInput] = useState('')
    // Req 9: the first typed character after mount counts as opening the chat and starts the probe.
    // isOffline lives in the provider and survives a remount; while it is set the form is hidden, so nothing could be typed
    // and the probe would never restart. Holding it while offline lets the pane recover (isOffline is only ever true after
    // an earlier failure in this session, so no probe runs before interaction on a fresh load).
    const [engaged, setEngaged] = useState(false)
    // The log is in the prerendered markup and swaps the welcome line for restored rows after hydration: keep it
    // quiet until then so a screen reader does not announce stored history as new content on every load.
    // Restored rows change once more when the Markdown file arrives, so it also waits for that (spec 014 Req 5).
    const [live, setLive] = useState(false)
    const logRef = useRef<HTMLDivElement | null>(null)

    // Layout phase, so the pill and the pane are never painted together on client navigation to `/`.
    useLayoutEffect(() => registerPane(), [registerPane])
    const rows = visibleMessages(messages, loading)
    const hasRows = rows.length > 0
    const { Markdown, settled } = useMarkdown(hasRows || engaged, messages.length)
    useEffect(() => {
        if (hydrated && (!hasRows || settled)) setLive(true)
    }, [hydrated, hasRows, settled])
    const holdProbe = engaged || isOffline
    useEffect(() => (holdProbe ? acquireProbe() : undefined), [holdProbe, acquireProbe])

    useEffect(() => {
        const node = logRef.current
        if (node) node.scrollTop = node.scrollHeight
    }, [messages, loading, Markdown])

    const submit = () => {
        if (!send(input.trim())) return
        setInput('')
        // A send never waits for the Markdown file: the answer must be announced (spec 014 Req 5).
        setLive(true)
    }

    const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const value = e.target.value
        setInput(value)
        if (!engaged && value.length > 0) {
            setEngaged(true)
            trackEvent('chat_open')
        }
    }

    const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // An Enter that commits an IME composition is not a send (keyCode 229 on browsers that report it that way).
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
        }
    }

    return (
        <figure id="chat-pane" data-meter-skip className="min-w-0">
            <figcaption className={`${captionClass} mb-3 leading-relaxed text-muted-foreground`}>
                <span className="text-link">Fig. 2</span> Assistant
            </figcaption>
            <div
                id="chat-pane-box"
                className="flex h-[360px] flex-col rounded-[var(--r-4)] border border-[var(--term-line)] bg-[var(--term)] font-mono text-[length:var(--fs-m3)] text-[var(--term-ink)]"
            >
                <div
                    ref={logRef}
                    role="log"
                    tabIndex={0}
                    aria-label="Conversation"
                    aria-live={live ? 'polite' : 'off'}
                    aria-busy={loading}
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden break-words px-[22px] pt-5 pb-4 leading-[1.7] [overflow-wrap:anywhere]"
                >
                    {rows.length === 0 && welcomeMessage && (
                        <div className="grid grid-cols-[24px_minmax(0,1fr)]">
                            <span aria-hidden="true" className="text-[var(--term-muted)]">
                                {'//'}
                            </span>
                            <p className="text-[var(--term-muted)]">{welcomeMessage}</p>
                        </div>
                    )}
                    {rows.map((m) => {
                        const isUser = m.role === 'user'
                        const isSystem = m.role === 'system'
                        const pending = loading && m.role === 'assistant' && m.content === ''
                        return (
                            <div key={m.id} className="grid grid-cols-[24px_minmax(0,1fr)]">
                                <span
                                    aria-hidden="true"
                                    className={isUser ? 'text-[var(--button-primary-bg)]' : isSystem ? 'text-[var(--term-muted)]' : ''}
                                >
                                    {isUser ? '>' : isSystem ? '//' : 'dy'}
                                </span>
                                <div className={`min-w-0 ${isSystem ? 'text-[var(--term-muted)]' : ''}`}>
                                    {!isSystem && <span className="sr-only">{isUser ? 'You' : 'Assistant'}</span>}
                                    {pending ? (
                                        <TypingDots animated={false} />
                                    ) : (
                                        <MessageText content={m.content} Markdown={Markdown} pane />
                                    )}
                                </div>
                            </div>
                        )
                    })}
                    {error && !isOffline && (
                        <div role="alert" className="rounded-md bg-card px-3 py-2 text-destructive">
                            {error}
                        </div>
                    )}
                    {isOffline && (
                        <OfflineFallbackCard
                            telegramUrl={telegramUrl}
                            fallbackUrl={telegramFallbackUrl}
                            className="bg-card"
                        />
                    )}
                    {!configured && (
                        <div className="rounded-md bg-card px-3 py-2 text-xs text-card-foreground">
                            Set <code className="font-mono">NEXT_PUBLIC_CHAT_API_URL</code> to point this widget at a backend (Render, Vercel, etc.).
                        </div>
                    )}
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault()
                        submit()
                    }}
                    className={`border-t border-[var(--term-line)] px-[22px] py-3 ${isOffline ? 'hidden' : ''}`}
                >
                    <div className="flex items-start gap-3">
                        <span aria-hidden="true" className="pt-[10px] leading-6 text-[var(--button-primary-bg)]">
                            &gt;
                        </span>
                        <label htmlFor={fieldId} className="sr-only">
                            Message
                        </label>
                        {/* The hidden twin sizes the cell to the typed text, or to the placeholder while
                            the field is empty, so a wrapped placeholder is never clipped (Req 15). */}
                        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
                            <div
                                aria-hidden="true"
                                className="invisible col-start-1 row-start-1 max-h-40 overflow-hidden whitespace-pre-wrap break-words py-[10px] leading-6 [overflow-wrap:anywhere] max-sm:text-[16px]"
                            >
                                {`${input || PLACEHOLDER} `}
                            </div>
                            <textarea
                                id={fieldId}
                                rows={1}
                                value={input}
                                onChange={onChange}
                                onKeyDown={onKeyDown}
                                placeholder={PLACEHOLDER}
                                disabled={!hydrated}
                                readOnly={loading}
                                className="col-start-1 row-start-1 max-h-40 min-h-[44px] w-full resize-none py-[10px] leading-6 read-only:opacity-60"
                            />
                        </div>
                        {loading ? (
                            <button
                                type="button"
                                onClick={cancel}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-3)] border border-[var(--term-ctl)] text-[var(--button-primary-bg)]"
                                aria-label="Stop response"
                                title="Stop response"
                            >
                                <span className="block h-3 w-3 rounded-sm bg-current" aria-hidden="true" />
                            </button>
                        ) : (
                            <button
                                type="submit"
                                disabled={!hydrated || !input.trim() || !configured}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-3)] border border-[var(--term-ctl)] text-[var(--button-primary-bg)] disabled:opacity-60"
                                aria-label="Send message"
                            >
                                <span aria-hidden="true">↵</span>
                            </button>
                        )}
                    </div>
                    <p className="mt-2 text-[length:var(--fs-m4)] text-[var(--term-muted)]">
                        Press Enter to send · Shift+Enter for newline
                    </p>
                </form>
            </div>
        </figure>
    )
}
