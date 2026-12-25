import type { GissenData } from 'gissen/render'
import type { Ref } from 'vue'
import { GissenValidationError, validateData } from 'gissen'
import { ref } from 'vue'
import config from '../gissen.config'
import rawPage from '../page.json'

const emptyPage: GissenData = { version: 1, root: { props: {} }, content: [] }

/**
 * Validates, but never throws: a page.json that no longer matches the config
 * (a hand edit, say) must not blank the page or crash Vite's HMR overlay. It
 * logs the problem and keeps showing `fallback`, the last valid version.
 */
function toGissenData(raw: unknown, fallback: GissenData): GissenData {
  try {
    return validateData(raw, config)
  }
  catch (error) {
    if (error instanceof GissenValidationError) {
      console.error('[mcp-agent] page.json does not match gissen.config.ts:', error.message)
      return fallback
    }
    throw error
  }
}

// gissen-mcp rewrites page.json on every successful tool call. Vite then
// re-runs this module (it accepts its own updates below) instead of reloading
// the page. Every re-run is a new instance of the module, but App.vue keeps
// the `data` it imported first, so each new instance must update that one ref
// rather than create its own. `import.meta.hot.data` survives the re-runs and
// is where the first instance leaves it.
const firstRef: Ref<GissenData> | undefined = import.meta.hot?.data.page

/** The single source the app renders from. */
export const data: Ref<GissenData> = firstRef ?? ref(toGissenData(rawPage, emptyPage))

if (firstRef)
  firstRef.value = toGissenData(rawPage, firstRef.value)

if (import.meta.hot) {
  import.meta.hot.data.page = data
  import.meta.hot.accept()
}
