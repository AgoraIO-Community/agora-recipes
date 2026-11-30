// Prompt deep links for local coding tools. Each format comes from its vendor's own documentation:
// Cursor: https://cursor.com/docs/reference/deeplinks (whole URL at most 10,000 characters)
// VS Code: https://code.visualstudio.com/docs/configure/command-line ("Opening VS Code with URLs"; no documented limit)
// Zed: https://github.com/zed-industries/zed/releases/tag/v0.223.3 (no documented limit)
// Claude Code: https://code.claude.com/docs/en/deep-links (`q` at most 5,000 characters)
// Codex: https://learn.chatgpt.com/docs/reference/commands (no documented limit)
// Each link only pre-fills the prompt; the developer reviews and sends it. A link that would
// exceed its target's documented limit is omitted; prompts are never truncated.
// IDEs come first, then terminal agents.

const targets = [
  { id: "cursor", label: "Open in Cursor", external: true, build: text => `https://cursor.com/link/prompt?text=${encodeURIComponent(text)}`, fits: (text, url) => url.length <= 10000 },
  { id: "vscode", label: "Open in VS Code", external: false, build: text => `vscode://agents/new?prompt=${encodeURIComponent(text)}`, fits: () => true },
  { id: "zed", label: "Open in Zed", external: false, build: text => `zed://agent?prompt=${encodeURIComponent(text)}`, fits: () => true },
  // The documented limit does not say whether it counts encoded text; apply it to the encoded value to stay within either reading.
  { id: "claude-code", label: "Open in Claude Code", external: false, build: text => `claude-cli://open?q=${encodeURIComponent(text)}`, fits: text => encodeURIComponent(text).length <= 5000 },
  { id: "codex", label: "Open in Codex", external: false, build: text => `codex://new?prompt=${encodeURIComponent(text)}`, fits: () => true },
]

/**
 * @param {string} prompt
 * @returns {{ id: string, label: string, href: string, external: boolean }[]}
 */
export function promptLinks(prompt) {
  if (!prompt) return []
  return targets.flatMap(target => {
    const href = target.build(prompt)
    return target.fits(prompt, href) ? [{ id: target.id, label: target.label, href, external: target.external }] : []
  })
}
