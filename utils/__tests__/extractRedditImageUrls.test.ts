import { extractRedditImageUrls } from '../extractRedditImageUrls';

describe('extractRedditImageUrls', () => {
  it('should extract image URLs from embeddedLinks and remove them from content', () => {
    const content = `wanted some feedback. What do you think of the hero section, the text and the general style?

https://preview.redd.it/f0blkhvd0ndf1.jpg?width=3840&format=pjpg&auto=webp&s=ba3fcaee76e791b4fb01c4ff668d4d8f2457cff1`;

    const embeddedLinks = [
      'https://preview.redd.it/f0blkhvd0ndf1.jpg?width=3840&format=pjpg&auto=webp&s=ba3fcaee76e791b4fb01c4ff668d4d8f2457cff1',
    ];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.cleanedContent).toBe(
      'wanted some feedback. What do you think of the hero section, the text and the general style?'
    );
    expect(result.extractedImages).toEqual([
      'https://preview.redd.it/f0blkhvd0ndf1.jpg?width=3840&format=pjpg&auto=webp&s=ba3fcaee76e791b4fb01c4ff668d4d8f2457cff1',
    ]);
  });

  it('should extract specific URLs from embeddedLinks', () => {
    const content = 'Check this out! https://i.redd.it/abc123.png Some more text here.';
    const embeddedLinks = ['https://i.redd.it/abc123.png'];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.cleanedContent).toBe('Check this out! Some more text here.');
    expect(result.extractedImages).toEqual(['https://i.redd.it/abc123.png']);
  });

  it('should extract multiple image URLs from embeddedLinks', () => {
    const content =
      'First image: https://preview.redd.it/image1.jpg Second image: https://i.redd.it/image2.png Some text in between. Third image: https://i.imgur.com/image3.gif';

    const embeddedLinks = [
      'https://preview.redd.it/image1.jpg',
      'https://i.redd.it/image2.png',
      'https://i.imgur.com/image3.gif',
    ];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.cleanedContent).toBe(
      'First image: Second image: Some text in between. Third image:'
    );
    expect(result.extractedImages).toHaveLength(3);
    expect(result.extractedImages).toContain('https://preview.redd.it/image1.jpg');
    expect(result.extractedImages).toContain('https://i.redd.it/image2.png');
    expect(result.extractedImages).toContain('https://i.imgur.com/image3.gif');
  });

  it('should handle content with no embeddedLinks', () => {
    const content = 'This is just plain text with no images at all.';

    const result = extractRedditImageUrls(content, []);

    expect(result.cleanedContent).toBe(content);
    expect(result.extractedImages).toEqual([]);
  });

  it('should remove duplicate URLs from embeddedLinks', () => {
    const content = `Same image twice: https://i.redd.it/test.jpg
    
    And again: https://i.redd.it/test.jpg`;

    const embeddedLinks = ['https://i.redd.it/test.jpg', 'https://i.redd.it/test.jpg'];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.extractedImages).toEqual(['https://i.redd.it/test.jpg']);
  });

  it('should not extract non-Reddit image URLs from embeddedLinks', () => {
    const content = 'Random image: https://example.com/image.jpg Should not be extracted.';
    const embeddedLinks = ['https://example.com/image.jpg'];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.cleanedContent).toBe(
      'Random image: https://example.com/image.jpg Should not be extracted.'
    );
    expect(result.extractedImages).toEqual([]);
  });

  it('should handle URLs with complex query parameters from embeddedLinks', () => {
    const content =
      'Image: https://preview.redd.it/test.webp?width=1920&format=pjpg&auto=webp&s=hash123';

    const embeddedLinks = [
      'https://preview.redd.it/test.webp?width=1920&format=pjpg&auto=webp&s=hash123',
    ];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.cleanedContent).toBe('Image:');
    expect(result.extractedImages).toEqual([
      'https://preview.redd.it/test.webp?width=1920&format=pjpg&auto=webp&s=hash123',
    ]);
  });

  it('should filter mixed links and only extract image URLs', () => {
    const content =
      'Check out this post: https://reddit.com/r/test/post and this image: https://i.redd.it/test.jpg';
    const embeddedLinks = ['https://reddit.com/r/test/post', 'https://i.redd.it/test.jpg'];

    const result = extractRedditImageUrls(content, embeddedLinks);

    expect(result.cleanedContent).toBe(
      'Check out this post: https://reddit.com/r/test/post and this image:'
    );
    expect(result.extractedImages).toEqual(['https://i.redd.it/test.jpg']);
  });

  it('should preserve whitespace structure when removing image URLs', () => {
    const content = `Here is some text.

This is a new paragraph with an image: https://i.redd.it/test.jpg

And here is another paragraph after the image.`;

    const embeddedLinks = ['https://i.redd.it/test.jpg'];

    const result = extractRedditImageUrls(content, embeddedLinks);

    // Should preserve the paragraph structure and newlines
    expect(result.cleanedContent).toBe(`Here is some text.

This is a new paragraph with an image: 

And here is another paragraph after the image.`);
    expect(result.extractedImages).toEqual(['https://i.redd.it/test.jpg']);
  });

  it('should handle the original example with proper whitespace preservation', () => {
    const content = `wanted some feedback. What do you think of the hero section, the text and the general style?

https://preview.redd.it/f0blkhvd0ndf1.jpg?width=3840&format=pjpg&auto=webp&s=ba3fcaee76e791b4fb01c4ff668d4d8f2457cff1`;

    const embeddedLinks = [
      'https://preview.redd.it/f0blkhvd0ndf1.jpg?width=3840&format=pjpg&auto=webp&s=ba3fcaee76e791b4fb01c4ff668d4d8f2457cff1',
    ];

    const result = extractRedditImageUrls(content, embeddedLinks);

    // Should preserve the text and remove the image URL cleanly
    expect(result.cleanedContent).toBe(
      `wanted some feedback. What do you think of the hero section, the text and the general style?`
    );
    expect(result.extractedImages).toEqual([
      'https://preview.redd.it/f0blkhvd0ndf1.jpg?width=3840&format=pjpg&auto=webp&s=ba3fcaee76e791b4fb01c4ff668d4d8f2457cff1',
    ]);
  });

  it('should demonstrate real whitespace preservation with line breaks', () => {
    const content = `This is the first line.
This is the second line with image https://i.redd.it/example.jpg here.
This is the third line.`;

    const embeddedLinks = ['https://i.redd.it/example.jpg'];

    const result = extractRedditImageUrls(content, embeddedLinks);

    // Should preserve line structure
    expect(result.cleanedContent).toBe(`This is the first line.
This is the second line with image here.
This is the third line.`);
    expect(result.extractedImages).toEqual(['https://i.redd.it/example.jpg']);
  });
});
