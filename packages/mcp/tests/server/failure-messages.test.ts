import type { FailureContext } from '../../src/server/failure-messages'
import { GissenValidationError, validateData } from 'gissen'
import { describe, expect, it } from 'vitest'
import {
  FieldIsNotASlotError,
  FieldTypeMismatchError,
  IndexOutOfRangeError,
  InvalidSelectValueError,
  NodeNotFoundError,
  NonFiniteNumberError,
  NumberOutOfRangeError,
  SlotRequiredError,
  TypeNotAllowedInSlotError,
  UnknownComponentTypeError,
  UnknownFieldError,
} from '../../src/document/errors'
import { DataFileError, DataParseError, DataValidationError, DataWriteError, PostMutationValidationError } from '../../src/errors'
import { formatDocumentError, formatToolFailure } from '../../src/server/failure-messages'
import { testConfig } from '../document/helpers'

// Only the branches live here: the variants a message has depending on its
// data (an empty registry, a one-sided range, a label equal to its value).
// The common wording of every tool error is pinned once, verbatim, by the
// docs catalogue (apps/docs/tests/mcp-catalogue.test.ts), which runs the
// built CLI and is what the MCP guide shows.

const mutating: FailureContext = { dataPath: '/tmp/page.json', mutating: true }
const reading: FailureContext = { dataPath: '/tmp/page.json', mutating: false }

function makeValidationError(): GissenValidationError {
  try {
    validateData(
      { version: 1, root: { props: {} }, content: [{ type: 'Hero', props: { id: 'h1', level: 99 } }] },
      testConfig,
    )
  }
  catch (error) {
    if (error instanceof GissenValidationError)
      return error
    throw error
  }
  throw new Error('expected validateData to throw')
}

describe('formatDocumentError', () => {
  it('unknown_component_type — lists the registered types', () => {
    const error = new UnknownComponentTypeError('Widget', ['Hero', 'Container', 'Freeform'])
    expect(formatDocumentError(error, reading)).toBe(
      'Unknown component type "Widget". This project registers: "Hero", "Container", "Freeform". Use one of those exactly — names are case-sensitive.',
    )
  })

  it('unknown_component_type — empty registry', () => {
    const error = new UnknownComponentTypeError('Widget', [])
    expect(formatDocumentError(error, reading)).toBe(
      'This project registers no component types, so no component can be added. Add components to your Gissen config.',
    )
  })

  it('unknown_field — no declared fields', () => {
    const error = new UnknownFieldError('hero_a1', 'Hero', 'headline', [])
    expect(formatDocumentError(error, reading)).toBe(
      'Component "hero_a1" (type "Hero") declares no fields, so no props can be set.',
    )
  })

  it('invalid_select_value — label equal to stringified value renders bare', () => {
    const error = new InvalidSelectValueError(
      'banner_b1',
      'Banner',
      'rank',
      3,
      [{ label: '1', value: 1 }, { label: '2', value: 2 }],
      [1, 2],
    )
    expect(formatDocumentError(error, reading)).toBe(
      'Invalid value 3 for select field "rank" on component "banner_b1" (type "Banner"). Allowed values: 1, 2.',
    )
  })

  it('number_out_of_range — min only', () => {
    const error = new NumberOutOfRangeError('b1', 'Box', 'size', -5, 0, undefined)
    expect(formatDocumentError(error, reading)).toBe(
      'Value -5 for number field "size" on component "b1" (type "Box") is out of range. Allowed range: 0 or greater.',
    )
  })

  it('number_out_of_range — max only', () => {
    const error = new NumberOutOfRangeError('b1', 'Box', 'size', 999, undefined, 100)
    expect(formatDocumentError(error, reading)).toBe(
      'Value 999 for number field "size" on component "b1" (type "Box") is out of range. Allowed range: 100 or less.',
    )
  })

  it('non_finite_number — NaN is named directly, not rendered as null', () => {
    const error = new NonFiniteNumberError('hero_a1', 'Hero', 'level', Number.NaN)
    expect(formatDocumentError(error, reading)).toBe(
      'Field "level" on component "hero_a1" (type "Hero") must be a finite number; received NaN. JSON has no NaN or Infinity — send a finite number.',
    )
  })

  it('non_finite_number — Infinity', () => {
    const error = new NonFiniteNumberError('hero_a1', 'Hero', 'level', Number.POSITIVE_INFINITY)
    expect(formatDocumentError(error, reading)).toBe(
      'Field "level" on component "hero_a1" (type "Hero") must be a finite number; received Infinity. JSON has no NaN or Infinity — send a finite number.',
    )
  })

  it('field_type_mismatch — number expected, string received', () => {
    const error = new FieldTypeMismatchError('hero_a1', 'Hero', 'level', 'number', 'string', '5')
    expect(formatDocumentError(error, reading)).toBe(
      'Field "level" on component "hero_a1" (type "Hero") expects a number, received a string ("5"). Values are not coerced — send the right JSON type. Send null to clear the field.',
    )
  })

  it('field_type_mismatch — boolean expected, number received', () => {
    const error = new FieldTypeMismatchError('b1', 'Banner', 'featured', 'boolean', 'number', 1)
    expect(formatDocumentError(error, reading)).toBe(
      'Field "featured" on component "b1" (type "Banner") expects a boolean (true or false), received a number (1). Values are not coerced — send the right JSON type. Send null to clear the field.',
    )
  })

  it('type_not_allowed_in_slot — slot accepts nothing', () => {
    const error = new TypeNotAllowedInSlotError('c1', 'Container', 'children', 'Hero', [])
    expect(formatDocumentError(error, reading)).toBe(
      'Component type "Hero" is not allowed in slot "children" of component "c1" (type "Container"). That slot accepts no component types.',
    )
  })

  it('field_is_not_a_slot — declared non-slot field', () => {
    const error = new FieldIsNotASlotError('h1', 'Hero', 'title', 'text', ['children'])
    expect(formatDocumentError(error, reading)).toBe(
      '"title" on component "h1" (type "Hero") is a text field, not a slot, so components cannot be placed in it. Slot fields on Hero: "children".',
    )
  })

  it('field_is_not_a_slot — undeclared field', () => {
    const error = new FieldIsNotASlotError('c1', 'Container', 'nope', 'undeclared', ['children'])
    expect(formatDocumentError(error, reading)).toBe(
      '"nope" is not a declared field on component "c1" (type "Container"). Slot fields on Container: "children".',
    )
  })

  it('slot_required — no slot fields', () => {
    const error = new SlotRequiredError('h1', 'Hero', [])
    expect(formatDocumentError(error, reading)).toBe(
      '"Hero" has no slot fields, so nothing can be placed inside "h1".',
    )
  })

  it('index_out_of_range — top level', () => {
    const error = new IndexOutOfRangeError(5, 1, null, null)
    expect(formatDocumentError(error, reading)).toBe(
      'Index 5 is out of range for the top level of the page. Valid indexes here are 0 to 1 (1 appends at the end); omit index to append.',
    )
  })
})

describe('formatToolFailure', () => {
  it('appends the mutation suffix to a DocumentError when mutating', () => {
    const message = formatToolFailure(new NodeNotFoundError('nope'), mutating)
    expect(message.endsWith(' The page was not changed.')).toBe(true)
  })

  it('omits the mutation suffix for a read_page (non-mutating) failure', () => {
    const message = formatToolFailure(new NodeNotFoundError('nope'), reading)
    expect(message.endsWith(' The page was not changed.')).toBe(false)
  })

  it('dataFileError gets the mutation suffix', () => {
    const error = new DataFileError('/tmp/page.json', new Error('ENOENT'))
    const message = formatToolFailure(error, mutating)
    expect(message).toContain('Cannot read Gissen data file')
    expect(message.endsWith(' The page was not changed.')).toBe(true)
  })

  it('dataParseError gets the mutation suffix', () => {
    const error = new DataParseError('/tmp/page.json', new Error('Unexpected token'))
    const message = formatToolFailure(error, mutating)
    expect(message).toContain('is not valid JSON')
    expect(message.endsWith(' The page was not changed.')).toBe(true)
  })

  it('dataValidationError renders one issue per line and gets the mutation suffix', () => {
    const error = new DataValidationError('/tmp/page.json', makeValidationError())
    const message = formatToolFailure(error, mutating)
    expect(message).toContain('The Gissen data file at "/tmp/page.json" does not match this project\'s config, so no operation can run:')
    expect(message).toContain('level')
    expect(message).toContain('Fix the data file, or the config it is validated against, and retry.')
    expect(message.endsWith(' The page was not changed.')).toBe(true)
  })

  it('postMutationValidationError is worded as our bug and has no generic suffix', () => {
    const error = new PostMutationValidationError('/tmp/page.json', makeValidationError())
    const message = formatToolFailure(error, mutating)
    expect(message).toContain('Internal error:')
    expect(message).toContain('nothing was written to "/tmp/page.json"')
    expect(message).toContain('please report it')
    expect(message.endsWith(' The page was not changed.')).toBe(false)
  })

  it('dataWriteError states its own durability guarantee, no generic suffix', () => {
    const error = new DataWriteError('/tmp/page.json', new Error('EACCES'))
    const message = formatToolFailure(error, mutating)
    expect(message).toContain('Could not write Gissen data file')
    expect(message).toContain('written to a temporary file and only renamed into place')
    expect(message.endsWith(' The page was not changed.')).toBe(false)
  })

  it('formats an unexpected Error', () => {
    expect(formatToolFailure(new Error('boom'), mutating)).toBe('Unexpected error: boom The page was not changed.')
  })

  it('formats a non-Error thrown value', () => {
    expect(formatToolFailure('nope', reading)).toBe('Unexpected error: nope')
  })
})
