import type { GissenConfig } from '../../src'
import { describe, expect, it } from 'vitest'
import { GissenValidationError, validateData } from '../../src'

function mockRender() {}

const config: GissenConfig = {
  components: {
    Hero: {
      fields: {
        title: { type: 'text' },
        count: { type: 'number' },
        active: { type: 'boolean' },
        size: {
          type: 'select',
          options: [
            { label: 'Small', value: 'small' },
            { label: 'Large', value: 'large' },
          ],
        },
        items: { type: 'slot' },
      },
      render: mockRender,
    },
    Card: {
      fields: {
        label: { type: 'text' },
      },
      render: mockRender,
    },
    Container: {
      fields: {
        children: { type: 'slot', allow: ['Card'] },
      },
      render: mockRender,
    },
  },
}

const emptyData = { root: { props: {} }, content: [] }

/** A document holding one node, for checks that only care about that node. */
function withNode(node: unknown) {
  return { root: { props: {} }, content: [node] }
}

/** A Container holding the given slot children. */
function containerWith(children: unknown[]) {
  return withNode({ type: 'Container', props: { id: 'c1', children } })
}

/**
 * Asserts that `validateData` rejects `data` with a GissenValidationError
 * whose message matches `reason`, so a test cannot pass because some other
 * rule happened to fire first.
 */
function expectRejected(data: unknown, reason: RegExp, cfg: GissenConfig = config): void {
  let error: unknown
  try {
    validateData(data, cfg)
  }
  catch (caught) {
    error = caught
  }
  expect(error).toBeInstanceOf(GissenValidationError)
  expect((error as GissenValidationError).message).toMatch(reason)
}

describe('validateData', () => {
  it('accepts a valid document, and empty documents with any config', () => {
    const valid = withNode({
      type: 'Hero',
      props: { id: 'abc1234567', title: 'Hello', count: 42, active: true, size: 'small', items: [] },
    })
    expect(validateData(valid, config).content).toHaveLength(1)
    expect(() => validateData(emptyData, config)).not.toThrow()
    expect(() => validateData(emptyData, { components: {} })).not.toThrow()
  })

  it('keeps a numeric version, accepts an absent one, rejects any other type', () => {
    expect(validateData({ ...emptyData, version: 1 }, config).version).toBe(1)
    expect(validateData(emptyData, config).version).toBeUndefined()
    expectRejected({ ...emptyData, version: 'v1' }, /\[version\] Expected number/)
  })

  it('rejects data that is not an object', () => {
    expectRejected(null, /Expected object, received null/)
    expectRejected('string', /Expected object/)
  })

  it('rejects an unknown component type', () => {
    expectRejected(withNode({ type: 'Unknown', props: { id: 'x' } }), /"Unknown" is not registered in config/)
  })

  it('rejects a prop that is not declared in fields', () => {
    expectRejected(
      withNode({ type: 'Card', props: { id: 'x', label: 'Hi', unknownProp: true } }),
      /"unknownProp" is not defined in fields for component "Card"/,
    )
  })

  // Value-level tolerance: a cleared field round-trips through JSON as a
  // missing key, and in memory as `undefined`. Both must validate, or the
  // editor's own output would be rejected on the next load.
  it('accepts a prop that is absent or undefined', () => {
    expect(() => validateData(withNode({ type: 'Hero', props: { id: 'x' } }), config)).not.toThrow()
    expect(() => validateData(withNode({ type: 'Hero', props: { id: 'x', title: undefined } }), config)).not.toThrow()
  })

  it.each([
    ['text', { title: 99 }, /\[content\[0\]\.props\.title\] Prop "title" must be a string/],
    ['number', { count: 'not-a-number' }, /\[content\[0\]\.props\.count\] Prop "count" must be a number/],
    ['boolean', { active: 'yes' }, /\[content\[0\]\.props\.active\] Prop "active" must be a boolean/],
    ['select', { size: 'medium' }, /\[content\[0\]\.props\.size\] Prop "size" value "medium" is not among select options/],
  ])('rejects a %s prop with a value of the wrong kind', (_kind, props, reason) => {
    expectRejected(withNode({ type: 'Hero', props: { id: 'x', ...props } }), reason)
  })

  it('accepts slot children within the allow list, rejects one outside it', () => {
    expect(() => validateData(containerWith([{ type: 'Card', props: { id: 'y', label: 'Hello' } }]), config)).not.toThrow()
    expectRejected(
      containerWith([{ type: 'Hero', props: { id: 'y' } }]),
      /\[content\[0\]\.props\.children\[0\]\.type\] Component type "Hero" is not allowed in slot "children"/,
    )
  })

  it('reports a deeply nested invalid value at its full path', () => {
    expectRejected(
      withNode({ type: 'Hero', props: { id: 'x', items: [{ type: 'Card', props: { id: 'y', label: 42 } }] } }),
      /\[content\[0\]\.props\.items\[0\]\.props\.label\]/,
    )
  })

  it('requires a non-empty string id on every node, at any depth', () => {
    expectRejected(withNode({ type: 'Hero', props: { title: 'Hi' } }), /\[content\[0\]\.props\.id\]/)
    expectRejected(containerWith([{ type: 'Card', props: { label: 'Hello' } }]), /children\[0\]\.props\.id/)
    expectRejected(containerWith([{ type: 'Card', props: { id: '', label: 'Hello' } }]), /children\[0\]\.props\.id.*non-empty string/)
  })

  // Slot children are not covered by the top-level zod schema, so a malformed
  // child must still become a GissenValidationError, not a TypeError thrown
  // from reading `.type` or `.props` on it.
  it('reports a malformed slot child as a validation error, not a crash', () => {
    expectRejected(containerWith([null]), /\[content\[0\]\.props\.children\[0\]\] Component must be an object/)
    expectRejected(containerWith([42]), /\[content\[0\]\.props\.children\[0\]\] Component must be an object/)
    expectRejected(containerWith([{ type: 'Card' }]), /children\[0\]\.props.*"props" object/)
  })

  describe('number range checks (H-2)', () => {
    const rangeConfig: GissenConfig = {
      components: {
        Box: {
          fields: { size: { type: 'number', min: 0, max: 100 } },
          render: mockRender,
        },
      },
    }

    function boxData(size: number) {
      return withNode({ type: 'Box', props: { id: 'b1', size } })
    }

    it('accepts the exact min and max bounds', () => {
      expect(() => validateData(boxData(0), rangeConfig)).not.toThrow()
      expect(() => validateData(boxData(100), rangeConfig)).not.toThrow()
    })

    it('rejects a value below min or above max, naming the bound', () => {
      expectRejected(boxData(-1), /"size" must be >= 0 \(got -1\)/, rangeConfig)
      expectRejected(boxData(101), /"size" must be <= 100 \(got 101\)/, rangeConfig)
    })
  })

  describe('root props validation (M-4)', () => {
    const rootConfig: GissenConfig = {
      components: {},
      root: {
        fields: {
          background: { type: 'text' },
          columns: { type: 'number', min: 1, max: 12 },
        },
      },
    }

    function rootData(props: Record<string, unknown>) {
      return { root: { props }, content: [] }
    }

    it('accepts root props matching the root fields, including a missing one', () => {
      expect(() => validateData(rootData({ background: '#fff', columns: 3 }), rootConfig)).not.toThrow()
      expect(() => validateData(rootData({ background: '#fff' }), rootConfig)).not.toThrow()
    })

    it('rejects a wrong type, an out-of-range number and an undeclared key, at root.props', () => {
      expectRejected(rootData({ background: 123 }), /\[root\.props\.background\] Prop "background" must be a string/, rootConfig)
      expectRejected(rootData({ columns: 99 }), /\[root\.props\.columns\] Prop "columns" must be <= 12/, rootConfig)
      expectRejected(rootData({ extra: true }), /\[root\.props\.extra\] Prop "extra" is not defined in root fields/, rootConfig)
    })

    it('ignores root props when the config declares no root fields', () => {
      expect(() => validateData(rootData({ anything: 'goes', n: 999 }), config)).not.toThrow()
    })
  })
})
