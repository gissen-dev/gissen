import { describe, expect, it } from 'vitest'
import { GissenValidationError, validateConfig } from '../../src'

function mockRender() {}

/**
 * Asserts that `validateConfig` rejects `config` with a GissenValidationError
 * whose message matches `reason`, so a test cannot pass because some other
 * rule happened to fire first.
 */
function expectRejected(config: unknown, reason: RegExp): GissenValidationError {
  let error: unknown
  try {
    validateConfig(config)
  }
  catch (caught) {
    error = caught
  }
  expect(error).toBeInstanceOf(GissenValidationError)
  const validationError = error as GissenValidationError
  expect(validationError.message).toMatch(reason)
  return validationError
}

describe('validateConfig', () => {
  it('accepts a minimal config and returns it typed', () => {
    const result = validateConfig({
      components: { Hero: { fields: { title: { type: 'text' } }, render: mockRender } },
    })
    expect(result.components.Hero.fields.title.type).toBe('text')
  })

  it('accepts all six field types with a valid default for every scalar one', () => {
    const config = {
      components: {
        Full: {
          fields: {
            title: { type: 'text' },
            bio: { type: 'textarea', rows: 4 },
            count: { type: 'number', min: 0, max: 100 },
            active: { type: 'boolean' },
            size: { type: 'select', options: [{ label: 'S', value: 'small' }, { label: 'L', value: 'large' }] },
            items: { type: 'slot' },
          },
          defaultProps: { title: 'Hello', bio: 'A short bio', count: 42, active: true, size: 'small' },
          render: mockRender,
        },
      },
    }
    expect(() => validateConfig(config)).not.toThrow()
  })

  it('accepts an optional root config', () => {
    const config = {
      components: {},
      root: { fields: { background: { type: 'text' } }, defaultProps: { background: '#fff' }, render: mockRender },
    }
    expect(() => validateConfig(config)).not.toThrow()
  })

  it('rejects a config that is not an object, or has no components', () => {
    expectRejected(null, /Expected object, received null/)
    expectRejected('string', /Expected object/)
    expectRejected({}, /\[components\] Required/)
  })

  it('rejects a component without fields or without render', () => {
    expectRejected({ components: { Bad: { render: mockRender } } }, /\[components\.Bad\.fields\] Required/)
    expectRejected({ components: { Bad: { fields: { title: { type: 'text' } } } } }, /\[components\.Bad\.render\]/)
  })

  it('rejects an unknown field type', () => {
    expectRejected(
      { components: { Bad: { fields: { title: { type: 'richtext' } }, render: mockRender } } },
      /\[components\.Bad\.fields\.title\.type\] Invalid discriminator value/,
    )
  })

  it('rejects a field named "id", which is reserved', () => {
    expectRejected(
      { components: { Bad: { fields: { id: { type: 'text' } }, render: mockRender } } },
      /reserved/,
    )
  })

  it('rejects a defaultProps key with no matching field, with the path on the issue', () => {
    const error = expectRejected(
      {
        components: {
          Bad: { fields: { title: { type: 'text' } }, defaultProps: { title: 'Hello', ghost: 'value' }, render: mockRender },
        },
      },
      /"ghost" does not correspond to a declared field/,
    )
    expect(error.issues[0].path).toEqual(['components', 'Bad', 'defaultProps', 'ghost'])
  })

  it('rejects defaultProps setting the reserved "id" key', () => {
    expectRejected(
      {
        components: {
          Bad: { fields: { title: { type: 'text' } }, defaultProps: { title: 'Hello', id: 'hardcoded-id' }, render: mockRender },
        },
      },
      /defaultProps.*reserved|reserved.*defaultProps/,
    )
  })

  it('rejects a default of the wrong type, or a literal null', () => {
    const withDefault = (value: unknown) => ({
      components: { Bad: { fields: { title: { type: 'text' } }, defaultProps: { title: value }, render: mockRender } },
    })
    expectRejected(withDefault(42), /title.*must be a string/)
    expectRejected(withDefault(null), /title.*cannot be null/)
  })

  it('rejects a select default that is not among the options', () => {
    expectRejected(
      {
        components: {
          Bad: {
            fields: { size: { type: 'select', options: [{ label: 'Small', value: 'small' }, { label: 'Large', value: 'large' }] } },
            defaultProps: { size: 'medium' },
            render: mockRender,
          },
        },
      },
      /size.*not among select options/,
    )
  })

  it('rejects a number default outside its own range, naming component, field and bound', () => {
    expectRejected(
      {
        components: {
          Hero: { fields: { level: { type: 'number', min: 1, max: 6 } }, defaultProps: { level: 99 }, render: mockRender },
        },
      },
      /\[components\.Hero\.defaultProps\.level\].*must be <= 6 \(got 99\)/,
    )
  })

  // `NaN < min` and `NaN > max` are both false, so the range check alone
  // would accept a non-finite default, which then turns into `null` in JSON
  // and fails validateData downstream with a confusing error.
  it('rejects a non-finite number default', () => {
    const withDefault = (rating: number) => ({
      components: {
        Hero: { fields: { rating: { type: 'number', min: 0, max: 5 } }, defaultProps: { rating }, render: mockRender },
      },
    })
    expectRejected(withDefault(Number.NaN), /rating.*finite/)
    expectRejected(withDefault(Number.POSITIVE_INFINITY), /rating.*finite/)
  })
})
