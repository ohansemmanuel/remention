import { AutomationCanvasNode, PostReplyNode } from '../Automation.types/AutomationCanvasNode';

export const getPostReplyNode = (nodes: AutomationCanvasNode[]): PostReplyNode | undefined => {
  const postReplyNode = nodes.find(
    (node) => node.type === 'action' && node.data.variant === 'post_reply'
  );

  if (!postReplyNode) {
    return undefined;
  }

  return postReplyNode as PostReplyNode;
};

export const getAllPostReplyNodes = (nodes: AutomationCanvasNode[]): PostReplyNode[] => {
  return nodes.filter((node) => node.type === 'action' && node.data.variant === 'post_reply') as
    | PostReplyNode[];
};
