import type { DefaultTheme } from 'vitepress'
import { existsSync } from 'node:fs'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import { status } from './status'

interface DemoVideo {
  mp4: string
  poster?: string
}

const publicDir = fileURLToPath(new URL('../public/', import.meta.url))

/**
 * A demo clip counts as present when its mp4 exists under public/demo/,
 * checked at build time, so dropping the files in
 * (scripts/demo-video/README.md) changes the site without a code change.
 */
function demoVideo(kind: 'editor' | 'agent'): DemoVideo | undefined {
  if (!existsSync(`${publicDir}demo/${kind}.mp4`))
    return undefined
  const poster = `${kind}-poster.jpg`
  return {
    mp4: `/demo/${kind}.mp4`,
    poster: existsSync(`${publicDir}demo/${poster}`) ? `/demo/${poster}` : undefined,
  }
}

const themeConfig: DefaultTheme.Config & { demoVideos: Record<'editor' | 'agent', DemoVideo | undefined> } = {
  search: { provider: 'local' },

  // The logo already contains the wordmark.
  logo: { light: '/logo.svg', dark: '/logo-dark.svg', alt: 'Gissen' },
  siteTitle: false,

  demoVideos: {
    editor: demoVideo('editor'),
    agent: demoVideo('agent'),
  },

  nav: [
    { text: 'Getting started', link: '/getting-started/quickstart' },
    { text: 'Guides', link: '/guides/defining-components' },
    { text: 'AI agents', link: '/agents/mcp' },
    { text: 'API', link: '/api/gissen' },
    { text: 'Examples', link: '/examples' },
    { text: 'Playground', link: '/playground' },
  ],

  sidebar: [
    {
      text: 'Getting started',
      items: [
        { text: 'Quickstart', link: '/getting-started/quickstart' },
        { text: 'Nuxt', link: '/getting-started/nuxt' },
      ],
    },
    {
      text: 'Guides',
      items: [
        { text: 'Defining components', link: '/guides/defining-components' },
        { text: 'Slots and allow lists', link: '/guides/slots' },
        { text: 'Rendering and SSR', link: '/guides/rendering' },
        { text: 'Working with page data', link: '/guides/page-data' },
        { text: 'The editor', link: '/guides/editor' },
      ],
    },
    {
      text: 'AI agents',
      items: [
        { text: 'MCP guide', link: '/agents/mcp' },
      ],
    },
    {
      text: 'API reference',
      items: [
        { text: 'gissen and gissen/render', link: '/api/gissen' },
        { text: 'gissen-mcp', link: '/api/gissen-mcp' },
      ],
    },
    {
      text: 'Try it',
      items: [
        { text: 'Playground', link: '/playground' },
        { text: 'Examples', link: '/examples' },
      ],
    },
  ],

  socialLinks: [
    { icon: 'github', link: 'https://github.com/gissen-dev/gissen' },
  ],
}

export default defineConfig({
  title: 'Gissen',
  description: `The headless visual editor for Vue. Status: ${status.label}.`,
  head: [
    ['link', { rel: 'icon', href: '/favicon.ico', sizes: '32x32' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
  ],

  // why-gissen.md is a draft to be rewritten. It is not built, so it cannot
  // ship with a release by accident. Read it locally with
  // `DOCS_DRAFTS=1 pnpm --filter gissen-docs dev`. When it is ready: delete
  // this line, add it to the sidebar and remove `search: false` from it.
  // Only the exact value 1: DOCS_DRAFTS=0 or an empty value left in a CI
  // environment must not publish the draft.
  srcExclude: process.env.DOCS_DRAFTS === '1' ? [] : ['why-gissen.md'],

  themeConfig,
})
