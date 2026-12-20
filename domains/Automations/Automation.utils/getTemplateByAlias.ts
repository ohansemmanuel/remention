import { Node, Edge } from '@xyflow/react';

import { TEMPLATE_ALIAS } from '../Automation.constants/templateAlias';

import { getRedditKarmaBuilderTemplate } from './templates/getRedditKarmaBuilderTemplate';
import { getPostToSlackTemplate } from './templates/getPostToSlackTemplate';
import { getPostToDiscordTemplate } from './templates/getPostToDiscordTemplate';
import { getAutoKeywordResponderTemplate } from './templates/getAutoKeywordResponderTemplate';

type TemplateFlow = {
  nodes: Node[];
  edges: Edge[];
};

type TemplateMap = {
  [key: string]: () => TemplateFlow;
};

/**
 * Maps template aliases to their respective template generator functions
 */
const templateMap: TemplateMap = {
  [TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS]: getRedditKarmaBuilderTemplate,
  [TEMPLATE_ALIAS.POST_TO_SLACK_TEMPLATE_ALIAS]: getPostToSlackTemplate,
  [TEMPLATE_ALIAS.POST_TO_DISCORD_TEMPLATE_ALIAS]: getPostToDiscordTemplate,
  [TEMPLATE_ALIAS.AUTO_KEYWORD_RESPONDER_TEMPLATE_ALIAS]: getAutoKeywordResponderTemplate,
};

/**
 * Gets template nodes and edges by template alias
 * @param alias - The template alias
 * @returns Template flow with nodes and edges or empty arrays if template not found
 */
export const getTemplateByAlias = (alias: string | null): TemplateFlow => {
  if (!alias || !templateMap[alias]) {
    return { nodes: [], edges: [] };
  }

  return templateMap[alias]();
};
