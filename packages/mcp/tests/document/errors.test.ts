import { describe, expect, it } from 'vitest'
import * as errors from '../../src/document/errors'
import { describeValue, DocumentError, isDocumentError } from '../../src/document/errors'

/**
 * One instance of every concrete `DocumentError` subclass. Listed by hand,
 * because each needs constructor arguments; the first test below checks the
 * list against the module's exports, so a new class cannot be left out.
 */
const instances: DocumentError[] = [
  new errors.UnknownComponentTypeError('Foo', ['Hero', 'Text']),
  new errors.UnknownFieldError('id1', 'Hero', 'nope', ['title']),
  new errors.ReservedFieldError('id1'),
  new errors.InvalidSelectValueError('id1', 'Hero', 'tone', 'x', [{ label: 'A', value: 'a' }], ['a']),
  new errors.NumberOutOfRangeError('id1', 'Hero', 'level', 99, 1, 6),
  new errors.NonFiniteNumberError('id1', 'Hero', 'level', Number.NaN),
  new errors.FieldTypeMismatchError('id1', 'Hero', 'title', 'text', 'number', 42),
  new errors.SlotFieldNotEditableError('id1', 'Hero', 'children', ['children']),
  new errors.TypeNotAllowedInSlotError('p1', 'Container', 'children', 'Hero', ['Text']),
  new errors.NodeNotFoundError('id1'),
  new errors.ParentNotFoundError('p1'),
  new errors.FieldIsNotASlotError('p1', 'Container', 'title', 'text', ['children']),
  new errors.SlotRequiredError('p1', 'Container', ['children']),
  new errors.RootSlotNotApplicableError('children'),
  new errors.MoveIntoSelfError('id1'),
  new errors.MoveIntoDescendantError('id1', 'p1', 'content[0].props.children[0]'),
  new errors.IndexOutOfRangeError(5, 3, null, null),
  new errors.DuplicateComponentIdsError([{ id: 'dup', paths: ['content[0]', 'content[1]'] }]),
]

describe('document errors', () => {
  it('lists an instance of every exported DocumentError subclass', () => {
    const exported = Object.values(errors)
      .filter((value): value is typeof DocumentError => typeof value === 'function' && value.prototype instanceof DocumentError)
      .map(value => value.name)
      .sort()
    expect(instances.map(instance => instance.constructor.name).sort()).toEqual(exported)
  })

  it('every subclass extends DocumentError and satisfies isDocumentError', () => {
    for (const instance of instances) {
      expect(instance).toBeInstanceOf(DocumentError)
      expect(isDocumentError(instance)).toBe(true)
    }
  })

  it('every subclass sets name to its own class name', () => {
    for (const instance of instances)
      expect(instance.name).toBe(instance.constructor.name)
  })

  it('every subclass has a unique code', () => {
    const codes = new Set(instances.map(i => i.code))
    expect(codes.size).toBe(instances.length)
  })

  it('isDocumentError rejects a plain Error', () => {
    expect(isDocumentError(new Error('nope'))).toBe(false)
  })
})

describe('describeValue', () => {
  it('describes each JS value kind', () => {
    expect(describeValue('x')).toBe('string')
    expect(describeValue(1)).toBe('number')
    expect(describeValue(true)).toBe('boolean')
    expect(describeValue(null)).toBe('null')
    expect(describeValue(undefined)).toBe('undefined')
    expect(describeValue([1, 2])).toBe('array')
    expect(describeValue({})).toBe('object')
  })
})
