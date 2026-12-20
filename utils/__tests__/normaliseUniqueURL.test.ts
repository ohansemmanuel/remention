import { normaliseUniqueURL } from '../normaliseUniqueURL';

describe('normaliseUniqueURL', () => {
  test('converts to lowercase', () => {
    expect(normaliseUniqueURL('EXAMPLE.COM')).toBe('example.com');
    expect(normaliseUniqueURL('Example.Com')).toBe('example.com');
  });

  test('trims whitespace', () => {
    expect(normaliseUniqueURL('  example.com  ')).toBe('example.com');
    expect(normaliseUniqueURL('\texample.com\n')).toBe('example.com');
  });

  test('removes trailing slashes', () => {
    expect(normaliseUniqueURL('example.com/')).toBe('example.com');
    expect(normaliseUniqueURL('example.com/////')).toBe('example.com');
  });

  test('removes http/https protocol', () => {
    expect(normaliseUniqueURL('http://example.com')).toBe('example.com');
    expect(normaliseUniqueURL('https://example.com')).toBe('example.com');
  });

  test('removes www prefix', () => {
    expect(normaliseUniqueURL('www.example.com')).toBe('example.com');
  });

  test('handles complex URLs', () => {
    expect(normaliseUniqueURL('https://www.Example.COM/path/to/page/')).toBe(
      'example.com/path/to/page'
    );
    expect(normaliseUniqueURL('  HTTP://WWW.EXAMPLE.COM///')).toBe('example.com');
  });

  test('handles URLs with query parameters', () => {
    expect(normaliseUniqueURL('https://example.com/search?q=test')).toBe(
      'example.com/search?q=test'
    );
    expect(normaliseUniqueURL('example.com/path?param=value&other=123')).toBe(
      'example.com/path?param=value&other=123'
    );
  });

  test('handles empty strings and edge cases', () => {
    expect(normaliseUniqueURL('')).toBe('');
    expect(normaliseUniqueURL('  ')).toBe('');
    expect(normaliseUniqueURL('////')).toBe('');
  });

  test('preserves paths and subdomains', () => {
    expect(normaliseUniqueURL('https://sub.example.com/path')).toBe('sub.example.com/path');
    expect(normaliseUniqueURL('blog.example.com')).toBe('blog.example.com');
  });
});
