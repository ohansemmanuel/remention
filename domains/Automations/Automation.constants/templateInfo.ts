import { TEMPLATE_ALIAS } from './templateAlias';

type TextContent = {
  type: 'text';
  value: string;
};

type HeaderContent = {
  type: 'header';
  value: string;
};

type ListContent = {
  type: 'list';
  items: string[];
};

type ImageContent = {
  type: 'image';
  src: string;
  alt: string;
};

export type QuickActionContent = {
  type: 'quick_actions';
  actions: {
    type: 'unlink_template';
    title: string;
    cta: string;
    description: string;
  }[];
};

export type ContentItem =
  | TextContent
  | HeaderContent
  | ListContent
  | ImageContent
  | QuickActionContent;

export type TemplateInfo = {
  title: string;
  content: ContentItem[];
  businessOnly?: boolean;
};

export type TemplateInfoMap = {
  [key: string]: TemplateInfo;
};

export const TEMPLATE_INFO: TemplateInfoMap = {
  [TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS]: {
    title: 'Reddit Karma Builder',
    businessOnly: true,
    content: [
      {
        type: 'text',
        value:
          'Automatically build Reddit karma by monitoring beginner-friendly subreddits and engaging with valuable comments.',
      },
      {
        type: 'image',
        src: '/images/automation_templates/reddit_karma_builder.png',
        alt: 'Reddit Karma Builder',
      },
      {
        type: 'header',
        value: 'Why Build Reddit Karma?',
      },
      {
        type: 'text',
        value:
          'Low Reddit karma accounts face restrictions that limit full community participation:',
      },
      {
        type: 'list',
        items: [
          'Many subreddits require minimum karma to post',
          'Low karma reduces account visibility and credibility',
          'Limited participation in discussions',
          'Manual karma building is time-consuming',
        ],
      },
      {
        type: 'header',
        value: 'How This Automation Works',
      },
      {
        type: 'text',
        value:
          'The Karma Builder automation streamlines the karma-building process through several intelligent components:',
      },
      {
        type: 'list',
        items: [
          'Finds beginner-friendly subreddits with low moderation',
          'Selects high-potential posts with few existing comments',
          'Generates valuable, contextual comments',
          'Spaces activity to appear natural',
          'Tracks karma and adjusts strategy accordingly',
        ],
      },
      {
        type: 'header',
        value: 'Ethical Guidelines',
      },
      {
        type: 'list',
        items: [
          'All generated comments must provide genuine value to discussions',
          'No spamming, harassment, or rule-breaking content',
          'Rate limiting to prevent flooding subreddits',
          "Compliance with Reddit's terms of service",
        ],
      },
      {
        type: 'header',
        value: 'Getting Started',
      },
      {
        type: 'text',
        value:
          'Connect your Reddit account and set your topic interests and tone preferences. The automation will build your karma by making strategic, valuable contributions to discussions automatically.',
      },
      {
        type: 'quick_actions',
        actions: [
          {
            type: 'unlink_template',
            title: 'Unlink template',
            cta: 'Unlink template',
            description:
              "Convert your Reddit Karma Builder into a regular automation. Your automation will keep working the same way, but it will no longer automatically stop when you reach your karma goal or complete the warmup period. You'll have full control over when it stops.",
          },
        ],
      },
    ],
  },
  [TEMPLATE_ALIAS.POST_TO_SLACK_TEMPLATE_ALIAS]: {
    title: 'Post to Slack',
    businessOnly: false,
    content: [
      {
        type: 'text',
        value:
          'This template sets up an automation to post social media mentions directly to your Slack channels, helping your team stay informed about important conversations.',
      },
      {
        type: 'image',
        src: '/images/automation_templates/post_to_slack.png',
        alt: 'Get notified on Slack',
      },
      {
        type: 'header',
        value: 'Features',
      },
      {
        type: 'list',
        items: [
          'Real-time notifications for new mentions',
          'Customizable keyword triggers',
          'Rich message formatting with source platform info',
          'Direct links to original posts',
          'Relevance rating indicators',
        ],
      },
      {
        type: 'header',
        value: 'Getting Started',
      },
      {
        type: 'text',
        value:
          'Connect your Slack workspace and select the channel where you want to receive notifications. Set up your keyword triggers to filter relevant mentions.',
      },
    ],
  },
  [TEMPLATE_ALIAS.POST_TO_DISCORD_TEMPLATE_ALIAS]: {
    title: 'Post to Discord',
    businessOnly: false,
    content: [
      {
        type: 'text',
        value:
          'This template creates an automation that sends new social media mentions to your Discord server, keeping your community updated on relevant discussions.',
      },
      {
        type: 'image',
        src: '/images/automation_templates/post_to_discord.png',
        alt: 'Get notified on Discord',
      },
      {
        type: 'header',
        value: 'Features',
      },
      {
        type: 'list',
        items: [
          'Instant Discord notifications for new mentions',
          'Keyword-based mention filtering',
          'Embedded message formatting',
          'Source platform integration',
          'Relevance scoring',
        ],
      },
      {
        type: 'header',
        value: 'Getting Started',
      },
      {
        type: 'text',
        value:
          'Connect your Discord server and choose the channel for notifications. Configure your keyword triggers to ensure you only receive relevant mentions.',
      },
    ],
  },
  [TEMPLATE_ALIAS.AUTO_KEYWORD_RESPONDER_TEMPLATE_ALIAS]: {
    title: 'Auto Keyword Responder',
    businessOnly: false,
    content: [
      {
        type: 'text',
        value:
          'Automatically respond to keyword mentions across social media platforms with contextual, natural replies that add value to conversations.',
      },
      {
        type: 'image',
        src: '/images/automation_templates/keyword_auto_responder.png',
        alt: 'Auto Keyword Responder',
      },
      {
        type: 'header',
        value: 'Why Auto-Respond to Keywords?',
      },
      {
        type: 'text',
        value:
          'Manual monitoring and responding to keyword mentions is time-consuming and often leads to missed opportunities:',
      },
      {
        type: 'list',
        items: [
          'Keywords are mentioned 24/7 across multiple platforms',
          'Manual responses lack consistency in timing and quality',
          'Missing relevant conversations hurts brand visibility',
          'Scaling personal engagement is nearly impossible',
        ],
      },
      {
        type: 'header',
        value: 'How This Automation Works',
      },
      {
        type: 'text',
        value:
          'The Auto Keyword Responder automation streamlines engagement through intelligent components:',
      },
      {
        type: 'list',
        items: [
          'Monitors specified keywords across selected platforms',
          'Filters mentions for quality and engagement opportunities',
          'Generates contextual, natural responses that add value',
          'Applies human-like formatting and style adjustments',
          'Posts replies automatically within your specified timeframe',
        ],
      },
      {
        type: 'header',
        value: 'Best Practices',
      },
      {
        type: 'list',
        items: [
          'Choose keywords relevant to your expertise or product',
          'Focus on providing genuine value, not just promotion',
          'Monitor and adjust response quality regularly',
          'Respect platform-specific community guidelines',
        ],
      },
      {
        type: 'header',
        value: 'Getting Started',
      },
      {
        type: 'text',
        value:
          'Set up your target keywords and connect your social media accounts. The automation will monitor mentions and respond naturally when relevant opportunities arise.',
      },
    ],
  },
};
