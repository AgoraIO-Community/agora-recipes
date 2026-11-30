"use client"

import { useAnalytics } from "@/components/analytics-provider"
import { useI18n } from "@/components/locale-provider"
import { type ReactNode, type ComponentProps } from "react"
import { useCopyFeedback } from "@/hooks/use-copy-feedback"
import { Check, Copy, LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const copyAction = (subject: string) => subject === "Recipe prompt" || subject === "Prompt" || subject === "Submission prompt" || subject === "PR prompt" ? "prompt" : subject === "Markdown" ? "guide" : subject === "Agora CLI" || subject === "Login command" || subject.startsWith("Install command for ") ? "cli_command" : "code"

/** Shared copy feedback and analytics, so a menu item and a button can confirm the same copy. */
export function useCopyAction(text: string, subject = "Text", primary = false) {
  const capture = useAnalytics()
  return useCopyFeedback(text, () => capture("content_copy", { action: copyAction(subject), placement: primary ? "hero" : "reader" }))
}

/**
 * `compact` hugs icon and label with no reserved width: the label stays the same in every state,
 * the icon swap (progress, drawn check) shows feedback, and the status text carries the result
 * for screen readers and the visible failure message.
 */
export function CopyTextButton({ text, label = "Copy", subject = "Text", primary = false, iconOnly = false, compact = false, variant, action }: { text: string; label?: string; subject?: string; primary?: boolean; iconOnly?: boolean; compact?: boolean; variant?: ComponentProps<typeof Button>["variant"]; action?: ReturnType<typeof useCopyAction> }) {
  const { t } = useI18n()
  const own = useCopyAction(text, subject, primary)
  const { state, copy } = action ?? own
  const accessibleLabel = t(state === "copied" ? "{subject} copied" : "Copy {subject}", { subject: t(subject) })
  const button = <Button type="button" variant={variant ?? (primary ? "primary" : "quiet")} size={iconOnly ? primary ? "icon" : "icon-sm" : primary ? "default" : "sm"} onClick={copy} busy={state === "copying"} busyIndicator={false} className="copy-action" data-copy-state={state} data-compact={compact || undefined} aria-label={accessibleLabel}>
      <span className="copy-action__icon" aria-hidden="true"><Copy /><Check /><LoaderCircle /></span>
      {!iconOnly && (compact
        ? <span className="copy-action__label"><span aria-hidden="false">{t(label)}</span></span>
        : <span className="copy-action__label"><span aria-hidden={state !== "idle"}>{t(label)}</span><span aria-hidden={state !== "copied"}>{t("Copied")}</span><span aria-hidden={state !== "failed"}>{t("Try copying again")}</span><span aria-hidden={state !== "copying"}>{t("Copying…")}</span></span>)}
    </Button>
  return <>
    {iconOnly ? <Tooltip><TooltipTrigger asChild>{button}</TooltipTrigger><TooltipContent sideOffset={8}>{accessibleLabel}</TooltipContent></Tooltip> : button}
    <span role="status" className={state === "failed" ? "copy-error" : "sr-only"}>{state === "copying" ? t("Copying…") : state === "copied" ? t("{subject} copied to clipboard.", { subject: t(subject) }) : state === "failed" ? t("Copy failed. Select the text and copy it manually.") : ""}</span>
  </>
}

/**
 * default: a reading frame with a labelled header and copy action.
 * document: fills its reading panel edge to edge as one fixed-height scroller, without a second frame.
 * embedded: code inside a floating panel Body, which owns scrolling; copy sits beside the code.
 */
export function CodePanel({ code, label = "Text", wrap = false, copyable = true, children, variant = "default" }: { code: string; label?: string; wrap?: boolean; copyable?: boolean; children?: ReactNode; variant?: "default" | "document" | "embedded" }) {
  const { t } = useI18n()
  return <div data-variant={variant} data-copyable={copyable} className={cn("code-block", wrap && "code-block--wrap")}>
    {copyable && variant === "default" && <div className="code-block__header"><span className="code-block__label">{t(label)}</span><CopyTextButton text={code} subject={label} iconOnly /></div>}
    {children || <pre role="group" tabIndex={0} aria-label={t("{label} code", { label: t(label) })}><code>{code}</code></pre>}
    {copyable && variant === "embedded" && <div className="code-block__inline-copy"><CopyTextButton text={code} subject={label} iconOnly /></div>}
  </div>
}
