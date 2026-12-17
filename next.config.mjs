/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  experimental: { globalNotFound: true, viewTransition: true },
  async redirects() {
    return [
      // Retired Top 10 URLs go straight to Popular Use Cases without a second hop.
      { source: "/topics/top-10", destination: "/collections/popular-use-cases", permanent: true },
      { source: "/:locale(en|zh-Hans|zh-Hant|ja|hi|es|pt-BR)/topics/top-10", destination: "/:locale/collections/popular-use-cases", permanent: true },
      { source: "/zh-CN/topics/top-10", destination: "/zh-Hans/collections/popular-use-cases", permanent: true },
      // Topics were renamed to Collections; content still lives in content/topics/.
      { source: "/topics", destination: "/collections", permanent: true },
      // Slugs only: collection artwork is still served from public/topics/.
      { source: "/topics/:slug([a-z0-9-]+)", destination: "/collections/:slug", permanent: true },
      { source: "/:locale(en|zh-Hans|zh-Hant|ja|hi|es|pt-BR)/topics", destination: "/:locale/collections", permanent: true },
      { source: "/:locale(en|zh-Hans|zh-Hant|ja|hi|es|pt-BR)/topics/:slug", destination: "/:locale/collections/:slug", permanent: true },
      { source: "/zh-CN/topics", destination: "/zh-Hans/collections", permanent: true },
      { source: "/zh-CN/topics/:slug", destination: "/zh-Hans/collections/:slug", permanent: true },
      { source: "/zh-CN/:path*", destination: "/zh-Hans/:path*", permanent: true },
    ]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
