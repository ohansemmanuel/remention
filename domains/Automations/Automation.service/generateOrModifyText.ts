import { generateText, stepCountIs, ToolSet, UserContent } from 'ai';

import { getModelForTier, ModelTier } from '@app/utils/ai/models';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { getWebSearchTool } from '@app/domains/Chat/Chat.tools/webSearch/tool';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { getDocumentSearchTool } from '../Automation.tools/documentSearchTool';
import { getQueryPostsMemoryTool } from '../Automation.tools/queryPostsMemoryTool';

/**
 * Maximum number of tool-calling rounds before the generation fails.
 */
const MAX_TOOL_TURNS = 5;

export type GenerateOrModifyTextTool = 'webSearch' | 'documentSearch' | 'queryPostsMemory';

type Params = {
  /**
   * Text, or text and media parts (multimodal input)
   */
  prompt: UserContent;
  system: string;
  model?: ModelTier;
  tools?: GenerateOrModifyTextTool[];
  // RAG-related parameters for documentSearch
  workspaceId?: WorkspaceId;
  selectedSourceIds?: SourceId[];
  // Memory-related parameters for queryPostsMemory
  memoryConfig?: {
    isTestRun: boolean;
    platformUserId: string;
    platform: SupportedDirectPostingSocialIntegration;
    subreddit?: string;
  };
};

const getActiveTools = ({
  tools = [],
  workspaceId,
  selectedSourceIds,
  memoryConfig,
}: Pick<Params, 'tools' | 'workspaceId' | 'selectedSourceIds' | 'memoryConfig'>) => {
  const activeTools: ToolSet = {};

  if (tools.includes('webSearch')) {
    activeTools.webSearch = getWebSearchTool({ mode: 'basic' });
  }

  if (tools.includes('documentSearch')) {
    if (!workspaceId || !selectedSourceIds || selectedSourceIds.length === 0) {
      throw new Error(
        'workspaceId and selectedSourceIds are required when using sourceSearch tool'
      );
    }

    activeTools.documentSearch = getDocumentSearchTool({ workspaceId, selectedSourceIds });
  }

  if (tools.includes('queryPostsMemory')) {
    if (!memoryConfig) {
      throw new Error('memoryConfig is required when using queryPostsMemory tool');
    }

    activeTools.queryPostsMemoryTool = getQueryPostsMemoryTool({
      platform: memoryConfig.platform,
      isTestRun: memoryConfig.isTestRun,
      subreddit: memoryConfig.subreddit,
      platformUserId: memoryConfig.platformUserId,
    });
  }

  return activeTools;
};

/**
 * Generates or modifies text for the "Generate or modify text" automation node,
 * optionally with web search, document search (RAG) and posting-memory tools.
 */
export const generateOrModifyText = async ({
  prompt,
  system,
  model = 'medium',
  ...toolParams
}: Params) => {
  const { text, steps } = await generateText({
    system,
    tools: getActiveTools(toolParams),
    model: getModelForTier(model),
    messages: [{ role: 'user', content: prompt }],
    // The tool-calling rounds plus the final answer
    stopWhen: stepCountIs(MAX_TOOL_TURNS + 1),
  });

  /**
   * Fail instead of letting the model answer without a tool's result
   * (the AI SDK passes tool errors back to the model).
   */
  const toolError = steps
    .flatMap((step) => step.content)
    .find((part) => part.type === 'tool-error');

  if (toolError?.type === 'tool-error') {
    throw new Error(`Tool ${toolError.toolName} failed: ${String(toolError.error)}`);
  }

  if (steps[steps.length - 1]?.finishReason === 'tool-calls') {
    throw new Error(`Exceeded maximum tool call iterations (${MAX_TOOL_TURNS})`);
  }

  return text;
};
