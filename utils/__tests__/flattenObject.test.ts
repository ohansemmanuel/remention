import { flattenObject } from '../flattenObject';

describe('flattenObject', () => {
  it('should flatten a simple object', () => {
    const input = { a: 1, b: 2, c: 3 };
    const expected = { a: 1, b: 2, c: 3 };
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should flatten a nested object', () => {
    const input = { a: 1, b: { c: 2, d: 3 }, e: 4 };
    const expected = { a: 1, 'b.c': 2, 'b.d': 3, e: 4 };
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should flatten a deeply nested object', () => {
    const input = { a: { b: { c: { d: 1 } } }, e: 2 };
    const expected = { 'a.b.c.d': 1, e: 2 };
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should handle arrays', () => {
    const input = { a: [1, 2, 3], b: { c: [4, 5] } };
    const expected = { a: [1, 2, 3], 'b.c': [4, 5] };
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should handle null values', () => {
    const input = { a: null, b: { c: null } };
    const expected = { a: null, 'b.c': null };
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should handle empty objects', () => {
    const input = { a: {}, b: { c: {} } };
    const expected = {};
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should handle mixed types', () => {
    const input = {
      a: 1,
      b: 'string',
      c: true,
      d: { e: 2, f: false },
      g: [1, 2, 3],
      h: { i: { j: 'nested' } },
    };
    const expected = {
      a: 1,
      b: 'string',
      c: true,
      'd.e': 2,
      'd.f': false,
      g: [1, 2, 3],
      'h.i.j': 'nested',
    };
    expect(flattenObject(input)).toEqual(expected);
  });

  it('should handle objects with prototype properties', () => {
    const proto = { protoKey: 'protoValue' };
    const input = Object.create(proto);
    input.ownKey = 'ownValue';

    const expected = { ownKey: 'ownValue' };
    expect(flattenObject(input)).toEqual(expected);
  });
});
