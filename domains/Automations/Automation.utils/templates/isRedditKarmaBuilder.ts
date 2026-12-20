import {
  GuardrailNode,
  PostReplyNode,
  AutomationCanvasNode,
  SubredditTriggerNode,
  GenerateOrModifyTextNode,
} from '../../Automation.types/AutomationCanvasNode';
import { Automation } from '../../Automation.types/Automation';
import { KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS } from '../../Automation.constants/karmaBuilderNodeLabels';

export const isRedditKarmaBuilderTriggerNode = (
  node: AutomationCanvasNode
): node is SubredditTriggerNode => {
  return (
    node.type === 'trigger' &&
    node.data.variant === 'new_subreddit_post' &&
    node.data.label === KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.trigger
  );
};

export const isRedditKarmaBuilderModeratorNode = (
  node: AutomationCanvasNode
): node is GuardrailNode => {
  return (
    node.type === 'action' &&
    node.data.variant === 'guardrail' &&
    node.data.label === KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.moderator
  );
};

export const isRedditKarmaBuilderCommenterNode = (
  node: AutomationCanvasNode
): node is GenerateOrModifyTextNode => {
  return (
    node.type === 'action' &&
    node.data.variant === 'generate_or_modify_text' &&
    node.data.label === KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.commenter
  );
};

export const isRedditKarmaBuilderPosterNode = (
  node: AutomationCanvasNode
): node is PostReplyNode => {
  return (
    node.type === 'action' &&
    node.data.variant === 'post_reply' &&
    node.data.label === KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.poster
  );
};

/**
 * Checks an automation and ascertains it is
 * a reddit karma builder template.
 * This is better than checking the template alias because the template alias
 * can be unlinked by the user.
 */
export const isRedditKarmaBuilder = (automation: Automation) => {
  const nodes = automation.flow.nodes;

  const hasTrigger = nodes.some(isRedditKarmaBuilderTriggerNode);

  const hasModerator = nodes.some(isRedditKarmaBuilderModeratorNode);

  const hasCommenter = nodes.some(isRedditKarmaBuilderCommenterNode);

  const hasPoster = nodes.some(isRedditKarmaBuilderPosterNode);

  return hasTrigger && hasModerator && hasCommenter && hasPoster;
};
