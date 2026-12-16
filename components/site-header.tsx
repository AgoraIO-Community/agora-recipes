"use client"

import { useI18n } from "@/components/locale-provider"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X } from "lucide-react"
import { RecipesBrand } from "@/components/recipes-brand"
import { Button, ButtonArrow } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { LanguageSwitcher } from "@/components/language-switcher"
import { localePath } from "@/lib/locales"
import { contributionPath } from "@/lib/contributions"
import { useCatalogSearch } from "@/hooks/use-catalog-location"

const repositoryUrl = "https://github.com/AgoraIO-Community/agora-recipes"
const signupUrl = "https://sso2.agora.io/en/signup"
const links = [["Docs", "https://docs.agora.io/en"], ["GitHub", repositoryUrl], ["Discord", "https://discord.gg/rX3f5pqZ3s"]] as const

export function SiteHeader({ topics }: { topics: Record<string, string> }) {
  const { t, locale } = useI18n()
  const pathname = usePathname()
  const contributeUrl = contributionPath(pathname, useCatalogSearch(), locale, topics)
  const sectionPath = localePath(pathname, "en")
  const inRecipes = sectionPath === "/" || sectionPath.startsWith("/recipes/")
  const onContribute = sectionPath === "/contribute"
  const [scrolled, setScrolled] = useState(false)
  const [menu, setMenu] = useState({ pathname, open: false })
  const open = menu.pathname === pathname && menu.open
  const setOpen = (next: boolean) => setMenu({ pathname, open: next })

  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 8)
    scroll()
    window.addEventListener("scroll", scroll, { passive: true })
    return () => window.removeEventListener("scroll", scroll)
  }, [pathname])

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)")
    const close = () => {
      if (desktop.matches) setMenu({ pathname, open: false })
    }
    desktop.addEventListener("change", close)
    return () => desktop.removeEventListener("change", close)
  }, [pathname])

  return (
    <header className="site-header" data-scrolled={scrolled || open} data-detail={localePath(pathname, "en").startsWith("/recipes/")}>
      <div className="site-header__content shell">
        <Link href={localePath("/", locale)} className="site-brand" aria-label={t("Agora Recipes home")}>
          <RecipesBrand />
        </Link>

        <nav className="desktop-nav" aria-label={t("Main navigation")}>
          <Button asChild variant={inRecipes ? "secondary" : "ghost"}>
            <Link href={`${localePath("/", locale)}#recipes`} aria-current={inRecipes ? sectionPath === "/" ? "page" : "location" : undefined}>{t("Recipes")}</Link>
          </Button>
          <Button asChild variant={pathname.includes("/collections") ? "secondary" : "ghost"}><Link href={localePath("/collections", locale)} aria-current={pathname.includes("/collections") ? "page" : undefined}>{t("Collections")}</Link></Button>
          {links.map(([label, href]) => (
            <Button asChild variant="ghost" key={label}>
              <a href={href} target="_blank" rel="noreferrer" aria-label={t("{label} (opens in a new tab)", { label: t(label) })}>
                {t(label)}
              </a>
            </Button>
          ))}
        </nav>

        <div className="header-search-slot" aria-hidden="true" />

        <div className="header-actions">
          <Button asChild variant={onContribute ? "secondary" : "ghost"} className="header-contribute">
            <Link href={contributeUrl} aria-label={t("Contribute")} aria-current={onContribute ? "page" : undefined}>{t("Contribute")}</Link>
          </Button>
          <Button asChild className="header-cta">
            <a href={signupUrl} target="_blank" rel="noreferrer" aria-label={t("{label} (opens in a new tab)", { label: t("Get started") })}>{t("Get started")}<ButtonArrow direction="outbound" /></a>
          </Button>
          <div className="header-language"><LanguageSwitcher /></div>

          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" type="button" className="menu-toggle" aria-label={t(open ? "Close navigation" : "Open navigation")}>
                <span className="menu-toggle__icons" data-open={open}>
                  <Menu aria-hidden="true" /><X aria-hidden="true" />
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" sideOffset={16} collisionPadding={16} className="site-navigation-panel" aria-label={t("Site navigation")}>
              <nav className="mobile-navigation" aria-label={t("Mobile navigation")}>
                <Button asChild size="menu" variant={inRecipes ? "secondary" : "ghost"}>
                  <Link href={`${localePath("/", locale)}#recipes`} aria-current={inRecipes ? sectionPath === "/" ? "page" : "location" : undefined} onClick={() => setOpen(false)}>{t("Recipes")}</Link>
                </Button>
                <Button asChild size="menu" variant={pathname.includes("/collections") ? "secondary" : "ghost"}><Link href={localePath("/collections", locale)} onClick={() => setOpen(false)}>{t("Collections")}</Link></Button>
                {links.map(([label, href]) => (
                  <Button asChild size="menu" variant="ghost" key={label}>
                    <a href={href} target="_blank" rel="noreferrer" aria-label={t("{label} (opens in a new tab)", { label: t(label) })} onClick={() => setOpen(false)}>
                      {t(label)}
                    </a>
                  </Button>
                ))}

                <div className="mobile-navigation__actions">
                  <Button asChild size="menu" variant={onContribute ? "secondary" : "ghost"}>
                    <a aria-current={onContribute ? "page" : undefined} href={contributeUrl} aria-label={t("Contribute")} onClick={() => setOpen(false)}>{t("Contribute")}</a>
                  </Button>
                  <Button asChild size="menu" className="mobile-navigation__signup">
                    <a href={signupUrl} target="_blank" rel="noreferrer" aria-label={t("{label} (opens in a new tab)", { label: t("Get started") })} onClick={() => setOpen(false)}>{t("Get started")}<ButtonArrow direction="outbound" /></a>
                  </Button>
                </div>
              </nav>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </header>
  )
}
