import { TEMPLATE_ALIAS } from './templateAlias';

export const TEMPLATES = [
  {
    title: 'Post to Slack',
    businessOnly: false,
    outerBackgroundColor: '#3D1841',
    description: 'Get Slack notifications for new mentions',
    templateAlias: TEMPLATE_ALIAS.POST_TO_SLACK_TEMPLATE_ALIAS,
    imageUrl: '/images/automation_templates/post_to_slack.png',
  },
  {
    businessOnly: false,
    title: 'Post to Discord',
    outerBackgroundColor: '#4F60B6',
    description: 'Get Discord notifications for new mentions',
    templateAlias: TEMPLATE_ALIAS.POST_TO_DISCORD_TEMPLATE_ALIAS,
    imageUrl: '/images/automation_templates/post_to_discord.png',
  },
  {
    businessOnly: true,
    title: 'Reddit Karma Builder',
    outerBackgroundColor: '#844242',
    imageUrl: '/images/automation_templates/reddit_karma_builder.png',
    templateAlias: TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS,
    description: 'Automatically build karma for your Reddit account',
  },
  {
    businessOnly: false,
    title: 'Auto Keyword Responder',
    outerBackgroundColor: '#3054BC',
    imageUrl: '/images/automation_templates/keyword_auto_responder.png',
    templateAlias: TEMPLATE_ALIAS.AUTO_KEYWORD_RESPONDER_TEMPLATE_ALIAS,
    description: 'Automatically reply to keyword mentions with natural responses',
  },
];
