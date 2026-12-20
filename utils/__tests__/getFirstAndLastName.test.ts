import { getFirstAndLastName } from '../getFirstAndLastName';

describe('getFirstAndLastName', () => {
  test('should return empty strings when name is empty', () => {
    expect(getFirstAndLastName('  ')).toEqual(['', '']);
    expect(getFirstAndLastName('')).toEqual(['', '']);
    expect(getFirstAndLastName(undefined)).toEqual(['', '']);
  });

  test('should return first and last name if non-string values are passed', () => {
    expect(getFirstAndLastName(null)).toEqual(['', '']);
    // @ts-expect-error
    expect(getFirstAndLastName(123)).toEqual(['', '']);
    // @ts-expect-error
    expect(getFirstAndLastName({})).toEqual(['', '']);
    // @ts-expect-error
    expect(getFirstAndLastName([])).toEqual(['', '']);
  });

  test('should handle single names graciously', () => {
    expect(getFirstAndLastName('John')).toEqual(['John', '']);
  });

  test('should return middle name as part of last name', () => {
    expect(getFirstAndLastName('James Van Dyke')).toEqual(['James', 'Van Dyke']);
  });

  test('should handle end and middle spaces appropriately', () => {
    expect(getFirstAndLastName(' James Van    Dyke ')).toEqual(['James', 'Van Dyke']);
  });
});
