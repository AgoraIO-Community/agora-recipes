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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { commandBlockCli, commandBlockHints, commandBlockRegion, commandBlockRegions, commandBlockViews } from "@/lib/command-block.mjs"
import { promptLinks } from "@/lib/prompt-links.mjs"

type View = "cli" | "prompt"
const viewLabel: Record<View, string> = { cli: "CLI", prompt: "Prompt" }
const viewSubject: Record<View, string> = { cli: "Agora CLI", prompt: "Recipe prompt" }

// Product glyphs where a redistributable one exists; neutral icons otherwise.
const linkIcon: Record<string, LucideIcon | typeof CursorGlyph> = { cursor: CursorGlyph, vscode: Code, zed: ZedGlyph, "claude-code": ClaudeGlyph, codex: SquareTerminal }

const regionLabel: Record<CliRegion, string> = { cn: "Agora (China)", global: "Agora (Global)" }

/** zh-Hans only: the region picker at the start of the field's action row, visible on both tabs. */
function RegionPicker({ region, onRegionChange, regions }: { region: CliRegion; onRegionChange: (region: CliRegion) => void; regions: CliRegion[] }) {
  const { t } = useI18n()
  return <Select value={region} onValueChange={value => onRegionChange(value as CliRegion)}>
    <SelectTrigger variant="ghost" aria-label={t("Agora region")}><SelectValue /></SelectTrigger>
    <SelectContent><SelectGroup>{regions.map(key => <SelectItem key={key} value={key}>{t(regionLabel[key])}</SelectItem>)}</SelectGroup></SelectContent>
  </Select>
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
 * zh-Hans pages start on Agora (China), show the region picker at the start of the action row,
 * and pass the China prompt as `chinaPrompt`.
 */
export function RecipeCommandBlock({ command, prompt, chinaPrompt }: { command?: string; prompt?: string; chinaPrompt?: string }) {
  const { t, locale } = useI18n()
  const views = commandBlockViews(Boolean(command), Boolean(prompt)) as View[]
  const hints = commandBlockHints(Boolean(command))
  const regions = commandBlockRegions(locale) as CliRegion[]
  const [view, setView] = useState<View>(views[0])
  const [region, setRegion] = useState<CliRegion>(commandBlockRegion(locale) as CliRegion)
  const cli = command ? commandBlockCli(command, region) : ""
  // The China note reads as a shell comment above the commands but is not copied:
  // zsh runs a pasted `#` line as a command unless interactive_comments is on.
  const cliText = region === "cn" && cli ? `${t("# Agora (China) needs your own model API keys")}\n${cli}` : cli
  const activePrompt = (region === "cn" && chinaPrompt) || prompt || ""
  const content = view === "cli" ? cli : activePrompt
  const subject = viewSubject[view]
  const action = useCopyAction(content, subject, true)
  const links = promptLinks(activePrompt)
  if (!views.length) return null
  const field = (key: View) => <InputGroupTextarea readOnly spellCheck={false} rows={3} className="command-block__text" aria-label={t("{label} code", { label: t(viewLabel[key]) })} value={key === "cli" ? cliText : activePrompt} />
  // zh-Hans: the region applies to both tabs, so its picker starts the action row on both and never changes the field.
  const picker = regions.length > 1 && <RegionPicker region={region} onRegionChange={setRegion} regions={regions} />
  const group = <InputGroup className="command-block__field">
    {views.length > 1 ? views.map(key => <TabsContent key={key} value={key} tabIndex={-1} className="command-block__view">{field(key)}</TabsContent>) : field(views[0])}
    <InputGroupAddon align="block-end" className="command-block__addon">
      {(picker || view === "prompt") && <span className="command-block__start">
        {picker}
        {view === "prompt" && <FullPrompt prompt={activePrompt} />}
      </span>}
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
    </div>}
  </div>
}
