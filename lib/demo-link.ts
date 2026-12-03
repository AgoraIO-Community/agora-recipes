export const demoLinkProps = {
  target: "_blank",
  rel: "noopener",
  referrerPolicy: "origin",
} as const

export function isRecipeDemoLink(href: string | undefined, demo: URL | undefined) {
  if (!demo || !href || !URL.canParse(href)) return false
  const link = new URL(href)
  return link.origin === demo.origin && link.pathname === demo.pathname &&
    (!demo.search || link.search === demo.search)
}
