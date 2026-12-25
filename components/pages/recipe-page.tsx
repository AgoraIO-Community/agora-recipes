import { recipeInitCommand } from "@/lib/recipe-api"
import { pageAlternates } from "@/lib/seo"
import { metaDescription } from "@/lib/meta-description"
import { StructuredData } from "@/components/structured-data"
import { breadcrumbSchema, recipeSchema } from "@/lib/structured-data"
import { siteUrl } from "@/lib/site"
import { demoLinkProps } from "@/lib/demo-link"
import { AttributionLink } from "@/components/attribution-link"
import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/components/ui/disclosure"
import { socialMetadata } from "@/lib/social"
import { absoluteUrl } from "@/lib/site"
import { ShareActions } from "@/components/share-actions"
import DocumentUnavailable from "./document-not-found"
import { headingId } from "@/lib/headings"
import { selectDocument, documentLanguageName } from "@/lib/documents"
import { DocumentLanguageSwitcher } from "@/components/document-language-switcher"
import Link from "next/link"
import { getEntryTopics, topicNames } from "@/lib/topics"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { Github, MonitorPlay } from "lucide-react"
import { getAllEntries, getAllRecipes, getEntry, getEntryModified, getRelatedEntries, buildPrimaryPrompt } from "@/lib/recipes"
import { getRecipeSummaries } from "@/lib/showcase"
import { RecipeBackLink } from "@/components/recipe-back-link"
import { CodePanel } from "@/components/code-panel"
import { RecipeDocument } from "@/components/recipe-document"
import { Markdown } from "@/components/markdown"
import { RecipePreview } from "@/components/recipe-preview"
import { RecipeOutline } from "@/components/recipe-outline"
import { RecipeAuthor } from "@/components/recipe-author"
import { IconButton } from "@/components/ui/icon-button"
import { ButtonGroup } from "@/components/ui/button-group"
import { getT, getMessages, localizeEntry } from "@/lib/i18n"
import { locales, localePath, type Locale } from "@/lib/locales"
import { RelatedEntryLink } from "@/components/related-entry-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty"

type Params = { slug: string; locale?: Locale; documentLocale?: string }

export function generateStaticParams(): Params[] {
  return getAllEntries().map(recipe => ({ slug: recipe.slug }))
}

export function generateDocumentStaticParams() {
  return getAllRecipes().flatMap(entry => {
    const versions = Object.keys(entry.documentLanguages?.versions ?? {})
    return entry.documentLanguages ? [...new Set(["original", ...(versions.length ? locales : entry.documentLanguages.originalLanguage ? [entry.documentLanguages.originalLanguage] : []), ...versions])].map(documentLocale => ({ slug: entry.slug, documentLocale })) : []
  })
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale = "en", documentLocale } = await params
  const source = getEntry(slug)
  const t = getT(locale)
  if (!source) return { title: t("Recipe not found") }
  const recipe = localizeEntry(source, locale)
  const selected = selectDocument(source, locale, documentLocale).document
  const unavailable = Boolean(documentLocale && !selected)
  const markdownUrl = selected && selected.rawUrl !== source.recipeDocument.rawUrl ? selected.rawUrl : `/recipes/${slug}/index.md`
  const description = metaDescription(recipe.description || recipe.tagline)
  return {
    title: unavailable ? t("This guide version is unavailable") : recipe.title,
    description,
    ...(unavailable ? { robots: { index: false, follow: true } } : {}),
    alternates: pageAlternates(`/recipes/${slug}`, locale, recipe.recipeUrl && !unavailable ? markdownUrl : undefined),
    ...socialMetadata({ title: recipe.title, description, path: localePath(`/recipes/${slug}`, locale), locale, image: recipe.media?.thumbnail, type: "article" }),
  }
}

function guideSections(markdown: string) {
  const sections: { title: string; id: string }[] = []
  let fence = ""
  for (const line of markdown.split("\n")) {
    const marker = line.trimStart().match(/^(`{3,}|~{3,})/)
    if (marker) { if (!fence) fence = marker[1][0]; else if (fence === marker[1][0]) fence = ""; continue }
    if (fence) continue
    const heading = line.match(/^##\s+(.+?)\s*#*$/)
    if (!heading) continue
    const title = heading[1].replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/<[^>]+>|[*_`]/g, "").trim()
    const id = headingId(title)
    if (id && !sections.some(section => section.id === id)) sections.push({ title, id })
  }
  return sections.slice(0, 8)
}

export default async function RecipePage({ params }: { params: Promise<Params> }) {
  const { slug, locale = "en", documentLocale } = await params
  const source = getEntry(slug)
  if (!source) notFound()
  const selected = selectDocument(source, locale, documentLocale)
  if (documentLocale && !selected.document) return <DocumentUnavailable />
  const selectedDocument = selected.document ?? source.recipeDocument
  const recipe = { ...localizeEntry(source, locale), recipeDocument: selectedDocument, primaryPrompt: buildPrimaryPrompt(source, selectedDocument, slug) }
  const t = getT(locale)
  const languageName = documentLanguageName(selected.language)
  const options = [
    { key: "auto", label: "Automatic for website language" },
    { key: "original", label: `${documentLanguageName(source.documentLanguages?.originalLanguage)} · ${t("Submitted original")}` },
    ...Object.entries(source.documentLanguages?.versions ?? {}).map(([key, document]) => ({ key, label: documentLanguageName(document.language), unavailable: Boolean(document.fetchError || !document.markdown) })),
  ]
  const summary = getRecipeSummaries(locale).find(entry => entry.slug === slug)!
  const related = getRelatedEntries(slug, 3).map(entry => localizeEntry(entry, locale))
  const sections = guideSections(recipe.recipeDocument.markdown)
  const command = recipeInitCommand(source)

  const path = localePath(`/recipes/${slug}`, locale)
  const modified = getEntryModified(source)
  return <article className="recipe-detail">
    <StructuredData value={recipeSchema(siteUrl.href, path, recipe, modified, selected.language)} />
    <StructuredData value={breadcrumbSchema(siteUrl.href, [{ name: t("Recipes"), path: localePath("/", locale) }, { name: t("All projects and recipes"), path: localePath("/recipes", locale) }, { name: recipe.title, path }])} />
    <header className="detail-hero">
      <div className="shell">
        <RecipeBackLink topics={topicNames(locale)} />
        <div className={summary.showcase ? "detail-overview detail-overview--media" : "detail-overview"}>
          <div className="detail-overview__content">
            <h1 className="hero-title">{recipe.title}</h1>
            <p className="detail-description">{recipe.tagline}</p>
            <p className="detail-summary">{recipe.description}</p>
            <div className="detail-meta detail-meta--recipe"><span>{recipe.platforms.join(" / ")}</span>{recipe.difficulty && <span>{t(recipe.difficulty)}</span>}<RecipeAuthor name={recipe.author} /><time dateTime={modified}>{t("Updated")} {new Date(modified.length === 10 ? `${modified}T00:00:00Z` : modified).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" })}</time></div>
            <div className="detail-actions detail-actions--recipe">
              {command && <CodePanel code={command} label="Agora CLI" variant="inline" />}
              <ButtonGroup className="recipe-material-actions" aria-label={t("Available materials")}>
                {recipe.demoUrl && <IconButton asChild variant="outline" label={t("Try demo (opens in a new tab)")}><AttributionLink href={recipe.demoUrl} data-material="demo" {...demoLinkProps}><MonitorPlay aria-hidden="true" /></AttributionLink></IconButton>}
                {recipe.mainRepoUrl && <IconButton asChild variant="outline" label={t("Source on GitHub (opens in a new tab)")}><a href={recipe.mainRepoUrl} data-material="source" target="_blank" rel="noreferrer"><Github aria-hidden="true" /></a></IconButton>}
              </ButtonGroup>
              <ShareActions url={absoluteUrl(localePath(`/recipes/${slug}`, locale))} title={recipe.title} />
            </div>
          </div>
          <RecipePreview recipe={summary} />
        </div>
      </div>
    </header>
    <div className="shell detail-layout">
      <div className="detail-main">{recipe.recipeUrl ? <>
        <section id="recipe-markdown-heading" aria-labelledby="recipe-guide-heading" className="recipe-guide">
          <h2 id="recipe-guide-heading" className="sr-only">{t("Implementation guide")}</h2>
          {sections.length > 0 && <Disclosure className="mobile-guide-outline"><DisclosureTrigger>{t("In this guide")}</DisclosureTrigger><DisclosureContent asChild><nav aria-label={t("Guide contents on mobile")}>{sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}</nav></DisclosureContent></Disclosure>}
          {(!selected.language || selected.language !== locale) && <p className="recipe-source-note" data-guide-language={selected.language ?? "und"}>{t("Document language: {language}", { language: t(languageName) })}{selected.language && !selected.manual ? ` · ${t("The requested language is unavailable; showing the available author version.")}` : ""}</p>}
          <RecipeDocument markdown={recipe.recipeDocument.markdown} rawUrl={recipe.recipeDocument.rawUrl}
            languageControl={options.length > 2 ? <DocumentLanguageSwitcher key="document-language" slug={slug} selected={selected.manual ? selected.key : "auto"} label={t(languageName)}
              description={`${t("Document language: {language}", { language: t(languageName) })}${!selected.manual && selected.language && selected.language !== locale ? ` · ${t("The requested language is unavailable; showing the available author version.")}` : ""}`} options={options} /> : undefined}>

            {recipe.recipeDocument.markdown ? <div lang={selected.language ?? "und"}><Markdown demoUrl={recipe.demoUrl} messages={getMessages(locale)} source={recipe.recipeDocument.markdown} sourceUrl={recipe.recipeDocument.viewUrl} headingOffset={1} /></div> : <Empty><EmptyHeader><EmptyTitle>{t("The guide couldn’t be loaded")}</EmptyTitle></EmptyHeader><EmptyContent><Button asChild variant="link"><a href={selectedDocument.viewUrl || recipe.recipeUrl} target="_blank" rel="noreferrer">{t("Open source guide")}</a></Button></EmptyContent></Empty>}
          </RecipeDocument>
        </section>
      </> : <section className="recipe-about"><h2>{t("About this project")}</h2><p>{recipe.description}</p></section>}</div>
      <aside className="detail-rail" aria-label={t("Recipe information")}>
        {sections.length > 0 && <RecipeOutline sections={sections} />}
        <Disclosure className="recipe-metadata"><DisclosureTrigger>{t("Use cases & capabilities")}</DisclosureTrigger><DisclosureContent className="recipe-metadata__tags">{[...new Set([...recipe.useCases, ...recipe.capabilities])].map(value => <Badge key={value} variant="outline">{t(value)}</Badge>)}</DisclosureContent></Disclosure>
        {getEntryTopics(slug).length > 0 && <section className="related-recipes"><h2>{t("In these Topics")}</h2>{getEntryTopics(slug).map(topic => <Link key={topic.slug} href={localePath(`/topics/${topic.slug}`, locale)}>{t(topic.title)}</Link>)}</section>}
        {related.length > 0 && <section className="related-recipes"><h2>{t("Related projects and recipes")}</h2>{related.map(entry => <RelatedEntryLink key={entry.slug} slug={entry.slug} title={entry.title} />)}</section>}
      </aside>
    </div>
  </article>
}
