# Nuxt

<GissenStatus />

Gissen works in a Nuxt 4 app without a module. You import the components yourself. The code on this page comes from an example app that is built and type-checked in CI.

Nuxt 4 itself needs Node 22.22.3 or newer, or Node 24.15 or newer.

## Install

```sh
npm install gissen
```

## Config

Write `gissen.config.ts` the same way as in any Vue app, with your components from `components/`.

<<< @/snippets/getting-started/nuxt/gissen.config.ts [gissen.config.ts]

This is all you need for the editor and for server-rendered pages. The example app splits its config in two, because one of its server routes validates a write. See [Validating on the server](#validating-on-the-server).

## Load the editor styles

Import `gissen/style.css` once, in `app.vue`.

<<< @/../../examples/nuxt-ssr/app.vue [app.vue]

## An editor page

<<< @/../../examples/nuxt-ssr/pages/index.vue [pages/index.vue]

Pass `deep: true` to `useFetch`. In Nuxt 4 it returns a shallow ref by default, and the editor needs a deeply reactive document. With a shallow one, the panel shows your edits and the canvas does not.

`GissenEditor` renders on the server too, so you do not need `<ClientOnly>`. Wrapping it in `<ClientOnly>` is fine if you want editing to stay in the browser.

## A server-rendered page

<<< @/../../examples/nuxt-ssr/pages/render.vue [pages/render.vue]

- `GissenRender` is imported from `gissen/render`, so the page does not pull in the editor.
- The page runs on the server. The HTML it sends already contains your components, and the client hydrates it without mismatches.
- It fetches the same saved page the editor writes, so an edit shows up here on the next load.

## Storage

A server route reads and writes the saved page. This one keeps it in memory (resets on every restart); point `nitro.storage` at a real driver for anything that needs to survive one.

<<< @/../../examples/nuxt-ssr/server/api/page.get.ts [server/api/page.get.ts]

In a real app, put authentication in front of the write route: anyone who can reach it can overwrite the page.

### Validating on the server

You only need this section if a server route calls `validateData`.

A Nitro server route cannot import `gissen.config.ts`. Nitro bundles `server/` through its own Rollup pipeline, which has no Vue plugin, so every `.vue` import in that graph fails to build. Pages are not affected: Nuxt builds them with Vite, which has one.

The example works around this. It keeps `fields`, `defaultProps` and slot `allow` lists in `schema.ts`, with no `.vue` imports. Its default export is the same config with a no-op `render`, for server code only.

<<< @/../../examples/nuxt-ssr/schema.ts [schema.ts]

`gissen.config.ts` attaches the real components to that schema.

<<< @/../../examples/nuxt-ssr/gissen.config.ts [gissen.config.ts]

The write route validates against `schema.ts` before it touches storage, so a malformed document never reaches it.

<<< @/../../examples/nuxt-ssr/server/api/page.put.ts [server/api/page.put.ts]

This is a workaround for a gap in the config format, which puts field schema and render components in one object. It is not a pattern to copy into apps that do not need it.

## Check it

In the example app, build and start the server, save a page with a Hero, then fetch the server-rendered page:

```sh
npm run build
node .output/server/index.mjs &
until curl -s localhost:3000 >/dev/null; do sleep 0.2; done
curl -s -w '\n' -X PUT localhost:3000/api/page -H 'content-type: application/json' -d '{"version":1,"root":{"props":{}},"content":[{"type":"Hero","props":{"id":"hero-1","title":"Saved from curl"}}]}'
curl -s localhost:3000/render | grep -o '<h1[^>]*>Saved from curl</h1>'
kill %1
```

The last `curl` prints the Hero's heading: the HTML the server sent already contains the page you saved.

## Notes

- Pages that import `GissenEditor` need the editor stylesheet, so keep the import in `app.vue`.
- Gissen does not store pages. This example's `server/api/page.*` is one way to do it; a database, a file, or a third-party API work the same way.
