export const demoLinkProps = {
  target: "_blank",
  rel: "noopener",
  referrerPolicy: "origin",
} as const

export function isRecipeDemoLink(href: string | undefined, demo: URL | undefined) {
  if (!demo || !href || !URL.canParse(href)) return false
  return new URL(href).href === demo.href
}
