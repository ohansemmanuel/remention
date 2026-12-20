import { sanitizePostHtml } from '../sanitizePostHtml';

describe('sanitizePostHtml', () => {
  it('keeps basic formatting', () => {
    expect(sanitizePostHtml('<p>Hello <strong>world</strong><br><em>!</em></p>')).toBe(
      '<p>Hello <strong>world</strong><br><em>!</em></p>'
    );
  });

  it('removes scripts, event handlers and styles', () => {
    const result = sanitizePostHtml(
      '<img src=x onerror="alert(1)"><script>alert(2)</script><p style="color:red" onclick="x()">hi</p><iframe src="https://evil.test"></iframe>'
    );

    expect(result).toBe('<p>hi</p>');
  });

  it('keeps https links and forces safe link attributes', () => {
    const result = sanitizePostHtml('<a href="https://example.com/a" target="_self">link</a>');

    expect(result).toContain('href="https://example.com/a"');
    expect(result).toContain('target="_blank"');
    expect(result).toContain('rel="noopener noreferrer nofollow"');
    expect(result).not.toContain('_self');
  });

  it.each([
    // eslint-disable-next-line no-script-url
    'javascript:alert(1)',
    // eslint-disable-next-line no-script-url
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://example.com',
    '/relative/path',
  ])('drops non-https href %s', (href) => {
    const result = sanitizePostHtml(`<a href="${href}">link</a>`);

    expect(result).not.toContain('href=');
    expect(result).toContain('>link</a>');
  });

  describe('with the post URL', () => {
    const postUrl = 'https://www.reddit.com/r/startups/comments/abc/title/';

    it.each([
      ['/r/startups', 'https://www.reddit.com/r/startups'],
      ['/u/someone', 'https://www.reddit.com/u/someone'],
      ['wiki/index', 'https://www.reddit.com/wiki/index'],
    ])('makes relative link %s absolute', (href, expected) => {
      expect(sanitizePostHtml(`<a href="${href}">link</a>`, { postUrl })).toContain(
        `href="${expected}"`
      );
    });

    it('keeps absolute https links unchanged', () => {
      expect(sanitizePostHtml('<a href="https://example.com/a">link</a>', { postUrl })).toContain(
        'href="https://example.com/a"'
      );
    });

    it.each([
      // eslint-disable-next-line no-script-url
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://example.com',
    ])('still drops %s', (href) => {
      expect(sanitizePostHtml(`<a href="${href}">link</a>`, { postUrl })).not.toContain('href=');
    });

    it('drops relative links when the post URL is not https', () => {
      const result = sanitizePostHtml('<a href="/r/startups">link</a>', {
        postUrl: 'http://www.reddit.com/r/startups/comments/abc/',
      });

      expect(result).not.toContain('href=');
    });

    it('does not carry the post URL over to the next call', () => {
      sanitizePostHtml('<a href="/r/a">link</a>', { postUrl });

      expect(sanitizePostHtml('<a href="/r/a">link</a>')).not.toContain('href=');
    });
  });
});
