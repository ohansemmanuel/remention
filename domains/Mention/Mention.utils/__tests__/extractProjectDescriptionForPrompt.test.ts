import { extractProjectDescriptionForPrompt } from '../extractProjectDescriptionForPrompt';

describe('extractProjectDescriptionForPrompt', () => {
  describe('null and empty cases', () => {
    it('should return empty string when description is null', () => {
      expect(extractProjectDescriptionForPrompt(null)).toBe('');
    });

    it('should return empty string when description is empty string', () => {
      expect(extractProjectDescriptionForPrompt('')).toBe('');
    });

    it('should return empty string when description is only whitespace', () => {
      expect(extractProjectDescriptionForPrompt('   \n  \n  ')).toBe('');
    });
  });

  describe('first paragraph >= 300 characters', () => {
    it('should return first paragraph when it is exactly 300 characters', () => {
      const firstParagraph = 'a'.repeat(300);
      const secondParagraph = 'This is the second paragraph';
      const description = `${firstParagraph}\n\n${secondParagraph}`;

      expect(extractProjectDescriptionForPrompt(description)).toBe(firstParagraph);
    });

    it('should return first paragraph when it is longer than 300 characters', () => {
      const firstParagraph = 'a'.repeat(500);
      const secondParagraph = 'This is the second paragraph';
      const description = `${firstParagraph}\n\n${secondParagraph}`;

      expect(extractProjectDescriptionForPrompt(description)).toBe(firstParagraph);
    });

    it('should trim whitespace from first paragraph', () => {
      const firstParagraph = '  ' + 'a'.repeat(300) + '  ';
      const secondParagraph = 'This is the second paragraph';
      const description = `${firstParagraph}\n\n${secondParagraph}`;

      expect(extractProjectDescriptionForPrompt(description)).toBe('a'.repeat(300));
    });

    it('should return first paragraph when it is between 300-500 characters', () => {
      const firstParagraph = 'a'.repeat(450);
      const secondParagraph = 'Second paragraph here';
      const description = `${firstParagraph}\n\n${secondParagraph}`;

      // Should return all 450 characters since first paragraph is between 300-500
      expect(extractProjectDescriptionForPrompt(description)).toBe(firstParagraph);
      expect(extractProjectDescriptionForPrompt(description).length).toBe(450);
    });

    it('should cap first paragraph at 500 characters when it exceeds 500', () => {
      const firstParagraph = 'a'.repeat(800);
      const secondParagraph = 'Second paragraph here';
      const description = `${firstParagraph}\n\n${secondParagraph}`;

      // Should truncate to 500 + "..."
      expect(extractProjectDescriptionForPrompt(description)).toBe('a'.repeat(500) + '...');
      expect(extractProjectDescriptionForPrompt(description).length).toBe(503);
    });

    it('should handle very long single paragraph (no newlines preserved)', () => {
      // Simulates case where description was saved to DB without preserving newlines
      const veryLongSingleParagraph = 'a'.repeat(2000);

      // Should truncate to 500 + "..."
      const result = extractProjectDescriptionForPrompt(veryLongSingleParagraph);
      expect(result).toBe('a'.repeat(500) + '...');
      expect(result.length).toBe(503);
    });
  });

  describe('first paragraph < 300 characters', () => {
    it('should return full description when total length is less than 300', () => {
      const description = 'Short description with only 50 chars in total.';

      expect(extractProjectDescriptionForPrompt(description)).toBe(description);
    });

    it('should return first 300 characters with ellipsis when total is longer', () => {
      const firstParagraph = 'Short first paragraph';
      const secondParagraph = 'a'.repeat(400);
      const description = `${firstParagraph}\n\n${secondParagraph}`;
      const expected = description.substring(0, 300) + '...';

      expect(extractProjectDescriptionForPrompt(description)).toBe(expected);
    });

    it('should return first 300 characters plus ellipsis when first paragraph is short but total is long', () => {
      const firstParagraph = 'a'.repeat(50);
      const rest = 'b'.repeat(400);
      const description = `${firstParagraph}\n\n${rest}`;
      const result = extractProjectDescriptionForPrompt(description);

      expect(result).toBe(description.substring(0, 300) + '...');
      expect(result.length).toBe(303); // 300 + '...'
    });
  });

  describe('edge cases with paragraphs', () => {
    it('should handle description with single newline (not double)', () => {
      const description = 'First line\nSecond line\nThird line';

      // Should treat as single paragraph since no \n\n
      expect(extractProjectDescriptionForPrompt(description)).toBe(description);
    });

    it('should handle description with multiple double newlines', () => {
      const firstParagraph = 'a'.repeat(100);
      const secondParagraph = 'b'.repeat(100);
      const thirdParagraph = 'c'.repeat(100);
      const description = `${firstParagraph}\n\n${secondParagraph}\n\n${thirdParagraph}`;

      // First paragraph is < 300, so take first 300 chars with ellipsis
      expect(extractProjectDescriptionForPrompt(description)).toBe(
        description.substring(0, 300) + '...'
      );
    });

    it('should handle description that is exactly 300 characters with no paragraphs', () => {
      const description = 'a'.repeat(300);

      expect(extractProjectDescriptionForPrompt(description)).toBe(description);
    });
  });

  describe('real-world scenarios', () => {
    it('should handle typical short project description', () => {
      const description = 'A task management app that helps teams collaborate efficiently.';

      expect(extractProjectDescriptionForPrompt(description)).toBe(description);
    });

    it('should handle long first paragraph between 300-500 chars', () => {
      const description =
        'Our platform revolutionizes the way teams collaborate by providing an intuitive interface ' +
        'that combines task management, real-time communication, and project analytics in one place. ' +
        'With advanced AI-powered insights, teams can identify bottlenecks, optimize workflows, and ' +
        'deliver projects faster than ever before. We support integration with over 100 popular tools.\n\n' +
        'Second paragraph with more details.';

      const firstParagraph = description.split('\n\n')[0];
      expect(extractProjectDescriptionForPrompt(description)).toBe(firstParagraph);
    });

    it('should handle short first paragraph with long second paragraph', () => {
      const description =
        'A modern SaaS platform.\n\n' +
        'We provide comprehensive solutions for enterprise teams including advanced analytics, ' +
        'real-time collaboration tools, automated workflows, integration with popular services, ' +
        'customizable dashboards, role-based access control, audit logs, and enterprise-grade ' +
        'security features that ensure your data is always protected and compliant with regulations.';

      const result = extractProjectDescriptionForPrompt(description);
      expect(result).toBe(description.substring(0, 300) + '...');
      expect(result.length).toBe(303);
    });

    it('should handle very long description without newlines (DB saved without line breaks)', () => {
      // Real-world case from user: entire description saved as one long string
      const description =
        'Remention is an AI-powered social monitoring platform designed to help businesses, particularly founders and marketers, identify and engage in relevant online conversations to acquire new customers. It leverages AI agents that operate 24/7 to search billions of online discussions, pinpointing opportunities for brand engagement and potential conversions that might otherwise be missed.The platform\'s core service revolves around finding tailored opportunities for businesses without requiring manual effort. Users input their business information, which Remention\'s AI uses to understand the brand and its objectives. It then searches conversations across multiple social media channels to identify relevant discussions.Remention facilitates engagement by generating replies tailored to each conversation, incorporating the brand\'s voice and key product mentions. These AI-crafted replies are designed to be reviewed and approved by the user, ensuring a human-in-the-loop approach that maintains brand control. Users can set the tone and style of responses, regenerate replies as needed, and provide custom instructions to refine the AI\'s output.The platform provides advanced AI capabilities, including sentiment analysis to focus on specific types of mentions and automated ratings to prioritize the most relevant conversations. Its search engine supports natural language queries, enabling users to find customers using intuitive language. Remention tracks conversations across various channels, including X, Reddit, Facebook, LinkedIn, Bluesky, and Threads. Custom channels can be added upon request.Remention operates on a subscription-based model with tiered pricing. The "Starter" plan, priced at $49 per month, includes one project, five keywords per project, unlimited mentions, one team member, and 250 smart searches. The "Pro" plan, at $99 per month, offers three projects, ten keywords per project, unlimited mentions, three team members, and 500 smart searches. The "Max" plan, priced at $299 per month, includes six projects, twenty keywords per project, unlimited mentions, ten team members, and 1000 smart searches. All plans include workspace analytics and 24/7 support, with discounts available for annual billing.Remention differentiates itself by offering a comprehensive platform that combines AI-driven monitoring with human oversight, ensuring that brand interactions are both relevant and authentic. It emphasizes saving time and resources by automating the process of finding and engaging with potential customers, enabling users to focus on other critical tasks.The platform aims to provide users with the tools they need to amplify their product\'s visibility, generate leads, and foster meaningful connections with their target audience. By offering 24/7 lead generation, Remention ensures that businesses can continuously identify and capitalize on opportunities to expand their reach and influence.The company\'s goal is to help businesses join and contribute to the online conversation, driving increased exposure and customer acquisition through targeted and authentic engagement.';

      const result = extractProjectDescriptionForPrompt(description);

      // Should be truncated to 500 chars + "..."
      expect(result).toBe(description.substring(0, 500) + '...');
      expect(result.length).toBe(503);

      // Verify it contains meaningful content from the start
      expect(result).toContain('Remention is an AI-powered social monitoring platform');
    });
  });
});
