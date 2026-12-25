import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { codeBlocks, docsRoot, listPages } from './helpers/markdown'

/** Languages a page may write by hand. Everything else must be imported from a real file. */
const handWrittenLanguages = new Set(['sh', 'bash', 'json', 'jsonc'])

const pages = listPages()

describe('docs pages', () => {
  it('finds pages to check', () => {
    expect(pages.length).toBeGreaterThan(5)
  })

  describe.each(pages.map(page => [path.relative(docsRoot, page), page]))('%s', (_name, page) => {
    const source = readFileSync(page, 'utf8')

    it('has no hand-written code blocks outside shell commands and JSON', async () => {
      const blocks = await codeBlocks(page, source)
      const offenders = blocks
        .filter(block => !block.src && !handWrittenLanguages.has(block.language))
        .map(block => `line ${block.line}: code block with language "${block.language || '(none)'}"`)
      expect(offenders.join('\n'), 'Import code with <<< @/snippets/... instead of typing it in the page.').toBe('')
    })

    it('imports only snippets that exist', async () => {
      const blocks = await codeBlocks(page, source)
      const problems: string[] = []
      const importLines = new Set(blocks.filter(block => block.src).map(block => block.line))
      source.split('\n').forEach((line, index) => {
        if (line.trimStart().startsWith('<<<') && !importLines.has(index + 1))
          problems.push(`line ${index + 1}: VitePress does not read "${line.trim()}" as a snippet import`)
      })
      for (const block of blocks) {
        if (!block.src)
          continue
        const [file, region] = block.src
        const shown = path.relative(docsRoot, file)
        if (!existsSync(file))
          problems.push(`line ${block.line}: ${shown} does not exist`)
        else if (region && !new RegExp(`#region\\s+${region}\\b`).test(readFileSync(file, 'utf8')))
          problems.push(`line ${block.line}: ${shown} has no region "${region}"`)
      }
      expect(problems.join('\n'), 'Broken snippet imports').toBe('')
    })
  })
})
