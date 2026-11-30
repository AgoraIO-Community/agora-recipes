"use client"

import { useState } from "react"
import { ChevronDown, Code, Maximize2, SquareTerminal, type LucideIcon } from "lucide-react"
import { ClaudeGlyph, CursorGlyph, ZedGlyph } from "@/components/brand-glyphs"
import { useI18n } from "@/components/locale-provider"
import { CodePanel, CopyTextButton, useCopyAction } from "@/components/code-panel"
import { CliInstall, type CliRegion } from "@/components/cli-install"
import { ButtonGroup } from "@/components/ui/button-group"
import { IconButton } from "@/components/ui/icon-button"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@/components/ui/input-group"
import { Button } from "@/components/ui/button"
import { Popover, PopoverBody, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { SelectionIndicator } from "@/components/ui/selection-indicator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { commandBlockCli, commandBlockHints, commandBlockRegion, commandBlockViews } from "@/lib/command-block.mjs"
import { promptLinks } from "@/lib/prompt-links.mjs"

type View = "cli" | "prompt"
const viewLabel: Record<View, string> = { cli: "CLI", prompt: "Prompt" }
const viewSubject: Record<View, string> = { cli: "Agora CLI", prompt: "Recipe prompt" }

// Product glyphs where a redistributable one exists; neutral icons otherwise.
const linkIcon: Record<string, LucideIcon | typeof CursorGlyph> = { cursor: CursorGlyph, vscode: Code, zed: ZedGlyph, "claude-code": ClaudeGlyph, codex: SquareTerminal }

const regionLabel: Record<CliRegion, string> = { cn: "Agora (China)", global: "Agora (Global)" }

/** zh-Hans only: the China region setup hint, with the region choice inside its popover. */
function RegionSetup({ region, onRegionChange }: { region: CliRegion; onRegionChange: (region: CliRegion) => void }) {
  const { t } = useI18n()
  return <Popover>
    <PopoverTrigger asChild><Button variant="hint">{t("China region setup")}</Button></PopoverTrigger>
    <PopoverContent align="start" collisionPadding={16} data-size="wide" data-guide="region">
      <PopoverHeader><PopoverTitle>{t("China region setup")}</PopoverTitle></PopoverHeader>
      <PopoverBody className="cli-install__steps">
        <ToggleGroup type="single" value={region} onValueChange={value => value && onRegionChange(value as CliRegion)} aria-label={t("Agora region")}>
          <SelectionIndicator value={region} />
          {(["cn", "global"] as const).map(key => <ToggleGroupItem key={key} value={key}>{t(regionLabel[key])}</ToggleGroupItem>)}
        </ToggleGroup>
        <p className="cli-install__note">{t("The China region logs in with --region cn and has no Agora-managed model keys. Bring your own.")}</p>
      </PopoverBody>
    </PopoverContent>
  </Popover>
}

/**
 * Prompt tab only: an expand action that opens the whole active prompt in a dialog, with the
 * full text as wrapping monospace in the opaque Body and one primary Copy in the Footer.
 */
function FullPrompt({ prompt }: { prompt: string }) {
  const { t } = useI18n()
  return <Dialog>
    <DialogTrigger asChild><IconButton className="command-block__expand" label={t("View full prompt")}><Maximize2 aria-hidden="true" /></IconButton></DialogTrigger>
    <DialogContent size="reading" aria-describedby={undefined} data-dialog="full-prompt">
      <DialogHeader><DialogTitle>{t("Prompt")}</DialogTitle></DialogHeader>
      <DialogBody><CodePanel code={prompt} label="Prompt" wrap copyable={false} variant="embedded" /></DialogBody>
      <DialogFooter><CopyTextButton text={prompt} label="Copy" subject="Recipe prompt" primary compact /></DialogFooter>
    </DialogContent>
  </Dialog>
}

/**
 * The hero run block: line tabs above a read-only text-area field whose block-end
 * split Copy is the page's one primary action, then hint buttons for CLI setup.
 * zh-Hans pages start on Agora (China) and pass its prompt as `chinaPrompt`.
 */
export function RecipeCommandBlock({ command, prompt, chinaPrompt }: { command?: string; prompt?: string; chinaPrompt?: string }) {
  const { t, locale } = useI18n()
  const views = commandBlockViews(Boolean(command), Boolean(prompt)) as View[]
  const hints = commandBlockHints(Boolean(command), locale)
  const [view, setView] = useState<View>(views[0])
  const [region, setRegion] = useState<CliRegion>(commandBlockRegion(locale) as CliRegion)
  const cli = command ? commandBlockCli(command, region) : ""
  const activePrompt = (region === "cn" && chinaPrompt) || prompt || ""
  const content = view === "cli" ? cli : activePrompt
  const subject = viewSubject[view]
  const action = useCopyAction(content, subject, true)
  const links = promptLinks(activePrompt)
  if (!views.length) return null
  const field = (key: View) => <InputGroupTextarea readOnly spellCheck={false} rows={3} className="command-block__text" aria-label={t("{label} code", { label: t(viewLabel[key]) })} value={key === "cli" ? cli : activePrompt} />
  const group = <InputGroup className="command-block__field">
    {views.length > 1 ? views.map(key => <TabsContent key={key} value={key} tabIndex={-1} className="command-block__view">{field(key)}</TabsContent>) : field(views[0])}
    <InputGroupAddon align="block-end" className="command-block__addon">
      {view === "prompt" && <FullPrompt prompt={activePrompt} />}
      <ButtonGroup aria-label={t("Copy {subject}", { subject: t(subject) })}>
        <CopyTextButton text={content} label="Copy" subject={subject} primary compact action={action} />
        {view === "prompt" && links.length > 0 && <DropdownMenu>
          <DropdownMenuTrigger asChild><IconButton variant="primary" label={t("Open prompt in…")}><ChevronDown aria-hidden="true" /></IconButton></DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} collisionPadding={16}><DropdownMenuGroup>
            {links.map(link => {
              const Icon = linkIcon[link.id]
              return <DropdownMenuItem key={link.id} asChild>
                {link.external
                  ? <a href={link.href} target="_blank" rel="noreferrer" aria-label={t("{label} (opens in a new tab)", { label: t(link.label) })}><Icon aria-hidden="true" />{t(link.label)}</a>
                  : <a href={link.href}><Icon aria-hidden="true" />{t(link.label)}</a>}
              </DropdownMenuItem>
            })}
          </DropdownMenuGroup></DropdownMenuContent>
        </DropdownMenu>}
      </ButtonGroup>
    </InputGroupAddon>
  </InputGroup>
  return <div className="detail-command" data-view={view} data-region={region}>
    {views.length > 1
      ? <Tabs value={view} onValueChange={value => setView(value as View)} className="command-block">
        <TabsList variant="line" aria-label={t("Recipe format")}>{views.map(key => <TabsTrigger key={key} value={key}>{t(viewLabel[key])}</TabsTrigger>)}</TabsList>
        {group}
      </Tabs>
      : <div className="command-block"><span className="command-block__label">{t(viewLabel[views[0]])}</span>{group}</div>}
    {hints.length > 0 && <div className="command-block__hints">
      {hints.includes("install") && <CliInstall region={region} label={t("New to Agora CLI?")} />}
      {hints.includes("china") && <RegionSetup region={region} onRegionChange={setRegion} />}
    </div>}
  </div>
}
