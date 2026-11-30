"use client"

import { useI18n } from "@/components/locale-provider"
import { CodePanel } from "@/components/code-panel"
import { Button } from "@/components/ui/button"
import { Popover, PopoverBody, PopoverContent, PopoverFooter, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"

type InstallStep = { title: string; subject: string; command: string }
type InstallGuide = { title: string; steps: InstallStep[]; docsUrl?: string }

/**
 * Install and login steps per Agora control plane. Each guide lists only commands
 * published by the official Agora CLI sources (README, docs/install.md and the
 * `agora login --region` flag). A guide without a verified documentation page
 * omits the docs link.
 */
export const cliInstallGuides = {
  global: {
    title: "Install Agora CLI",
    steps: [
      { title: "macOS and Linux", subject: "Install command for macOS and Linux", command: "curl -fsSL https://dl.agora.io/cli/install.sh | sh" },
      { title: "Windows PowerShell", subject: "Install command for Windows PowerShell", command: "irm https://dl.agora.io/cli/install.ps1 | iex" },
      { title: "Log in", subject: "Login command", command: "agora login" },
    ],
    docsUrl: "https://docs.agora.io/en/introduction/agora-cli",
  },
  // Mirror-only installers skip GitHub; `--region cn` binds the CLI to the China control plane.
  cn: {
    title: "Install Agora CLI",
    steps: [
      { title: "macOS and Linux", subject: "Install command for macOS and Linux", command: "curl -fsSL https://dl.agora.io/cli/install.sh | AGORA_INSTALL_SOURCE=s3 sh" },
      { title: "Windows PowerShell", subject: "Install command for Windows PowerShell", command: "$env:AGORA_INSTALL_SOURCE = 's3'; irm https://dl.agora.io/cli/install.ps1 | iex" },
      { title: "Log in", subject: "Login command", command: "agora login --region cn" },
    ],
  },
} satisfies Record<string, InstallGuide>

export type CliRegion = keyof typeof cliInstallGuides

/** A hint button that opens the install guide for one Agora region in a wide form popover. */
export function CliInstall({ region: key = "global", label }: { region?: CliRegion; label: string }) {
  const { t } = useI18n()
  const guide: InstallGuide = cliInstallGuides[key]
  const docs = t("Agora CLI docs")
  return <Popover>
    <PopoverTrigger asChild><Button variant="hint">{label}</Button></PopoverTrigger>
    <PopoverContent align="start" collisionPadding={16} data-size="wide" data-guide={key}>
      <PopoverHeader><PopoverTitle>{t(guide.title)}</PopoverTitle></PopoverHeader>
      <PopoverBody className="cli-install__steps">
        {guide.steps.map(step => <section key={step.command} className="cli-install__step">
          <h4 className="cli-install__label">{t(step.title)}</h4>
          <CodePanel code={step.command} label={step.subject} variant="embedded" wrap />
        </section>)}
      </PopoverBody>
      {guide.docsUrl && <PopoverFooter><Button asChild variant="link" size="sm" edge wrap><a href={guide.docsUrl} target="_blank" rel="noreferrer" aria-label={t("{label} (opens in a new tab)", { label: docs })}>{docs}</a></Button></PopoverFooter>}
    </PopoverContent>
  </Popover>
}
