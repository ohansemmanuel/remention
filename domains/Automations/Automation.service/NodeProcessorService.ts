import dedent from 'dedent';
import { Logger } from 'tslog';
import retry from 'async-retry';
import { parallel } from 'radash';
import { ImagePart, TextPart } from 'ai';
import { Client } from '@upstash/workflow';

import { redis } from '@app/utils/redis';
import { getAppUrl } from '@app/constants/app';
import { redisKeys } from '@app/constants/redisKeys';
import { assertNever } from '@app/utils/assertNever';
import { isFeatureEnabled } from '@app/utils/features';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { isProductionDeployment } from '@app/utils/isProductionDeployment';

import { getAiMaxMediaItems } from '@app/utils/aiRequestLimits';
import { parseSafeUrl, safeRequest, UnsafeUrlError } from '@app/utils/safeFetch';
import { generateWebhookHeaders } from '@app/utils/webhookSignature';
import { getInternalRequestHeaders } from '@app/utils/internalRequest';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { MAX_DAILY_AUTOMATION_POST_LIMIT } from '@app/constants/limits';
import { CustomToneService } from '@app/domains/CustomTone/CustomTone.service';
import { isTonePreset } from '@app/domains/CustomTone/CustomTone.utils/isTonePreset';
import { BlueskyService } from '@app/domains/Social/Social.service/Bluesky';
import { HumaniserService } from '@app/domains/Humaniser/Humaniser.service';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { getToneInstructions } from '@app/domains/Reply/Reply.utils/getToneInstructions';
import { SendNotificationWorkflowPayload } from '@app/workflows/notificationWorkflow/types';
import { isCustomToneId } from '@app/domains/CustomTone/CustomTone.utils/isCustomToneId';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { EnrichedMention, MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { getCustomToneInstructions } from '@app/domains/Reply/Reply.utils/getCustomToneInstructions';
import { AutomationDailyPostLimitService } from '@app/domains/Social/Social.service/AutomationDailyPostLimitService';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import {
  TriggerNode,
  WebhookNode,
  GuardrailNode,
  HumaniserNode,
  PostReplyNode,
  AutomationCanvasNode,
  GenerateOrModifyTextNode,
  GetNotifiedNode,
  isStandardSubredditTriggerNode,
  isAdvancedSubredditTriggerNode,
} from '../Automation.types/AutomationCanvasNode';
import { MemoryService } from './MemoryService';
import { evaluateGuardrail } from './evaluateGuardrail';
import { generateOrModifyText } from './generateOrModifyText';
import {
  TriggerNodeOutput,
  WebhookNodeOutput,
  GuardrailNodeOutput,
  ProcessedNodeOutputs,
  HumaniserNodeOutput,
  GetNotifiedNodeOutput,
} from '../Automation.types/ProcessedNodeOutputs';
import { RedditService } from '../../Social/Social.service/Reddit';
import { KeywordMentionTriggerData } from '../Automation.types/Workflow';

type EnricherResult = {
  updatedInput: ProcessedNodeOutputs;
  additionalContext?: string;
};

type GlobalActionRunData = {
  projectId: string;
  workspaceId: string;
  automationId: string;
  triggerData: KeywordMentionTriggerData;

  testRun?: boolean;
  isRedditKarmaBuilderWorkflow?: boolean;
};

type Enricher = (input: ProcessedNodeOutputs) => Promise<EnricherResult>;

const log = new Logger({ name: 'NodeProcessorService' });

const API_ENDPOINT = getAppUrl();

const REDDIT_QUOTE_FORMATTING_PERCENTAGE = 35;

const blueskyService = new BlueskyService();

export class NodeProcessorService {
  redditService = new RedditService();

  /**
   * Registry of available enrichers
   */
  private enrichers: Record<string, Enricher> = {
    redditEnricher: (input: ProcessedNodeOutputs) => this.redditEnricher(input),
  };

  /**
   * Enriches input with Reddit post data and subreddit rules
   */
  private async redditEnricher(input: ProcessedNodeOutputs): Promise<EnricherResult> {
    log.info('Reddit enricher input type:', input.type);

    switch (input.type) {
      case 'trigger': {
        // Needs the app's Reddit API keys (optional `redditApi` feature)
        if (
          input.output.platform === 'reddit' &&
          input.output.url &&
          isFeatureEnabled('redditApi')
        ) {
          try {
            // Fetch post data
            const post = await this.redditService.getPost(input.output.url);

            // Fetch subreddit rules
            const rules = await this.redditService.getSubredditRules(post.subreddit);

            // Create additional context with subreddit rules
            const subredditRulesContext = `\n\n<subreddit_rules subreddit="r/${
              post.subreddit
            }">\n${rules.rules
              .map((rule) => `- <rule name="${rule.name}">${rule.description}</rule>`)
              .join('\n')}\n</subreddit_rules>`;

            log.info('Reddit enricher processing URL:', input.output.url);

            // Return both enriched input and additional context
            return {
              updatedInput: {
                ...input,
                output: {
                  ...input.output,
                  text: post.text,
                  title: post.title,
                  author: post.author,
                  media: post.media || null,
                },
              },
              additionalContext: subredditRulesContext,
            };
          } catch (err) {
            log.error('Reddit enricher error:', err);
            // If Reddit fetch fails, return original input
            return { updatedInput: input };
          }
        }

        return { updatedInput: input };
      }

      case 'guardrail': {
        if (input.output === null) {
          return { updatedInput: input };
        }

        let additionalContext = '';

        const enrichedNestedOutputs = await parallel(3, input.output, async (nestedOutput) => {
          const result = await this.redditEnricher(nestedOutput);
          if (result.additionalContext) {
            additionalContext += result.additionalContext;
          }

          return result.updatedInput;
        });

        return {
          updatedInput: {
            ...input,
            output: enrichedNestedOutputs,
          },
          additionalContext,
        };
      }

      case 'humaniser':
      case 'webhook':
      case 'post_reply':
      case 'get_notified':
      case 'generate_or_modify_text':
        return { updatedInput: input };

      default:
        return assertNever(input);
    }
  }

  private redditQuoteFormatting = dedent`
    <reddit_quote_formatting_instructions>
    Reddit has a quote feature. You must use it properly. Format your response as follows:

    1. Quote the exact text you're responding to using ">" at the start of the line
    2. Add an empty line after the quote
    3. Write your response

    Example format:
    > This is the text I'm quoting from the original post

    This is my response to that quoted text.

    For multiple quotes:
    > First quoted text

    Response to first quote.

    > Second quoted text  

    Response to second quote.

    CRITICAL: Each quoted line (starting with >) must be followed by an empty line before your response continues.
    </reddit_quote_formatting_instructions>
  `;

  /**
   * Ensures proper Reddit quote formatting by post-processing the generated text
   */
  private ensureProperRedditQuoteFormatting(text: string): string {
    const lines = text.split('\n');
    const processedLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const currentLine = lines[i];
      const nextLine = lines[i + 1];

      processedLines.push(currentLine);

      // If current line is a quote (starts with >) and next line exists and is not empty and doesn't start with >
      if (
        currentLine.trim().startsWith('>') &&
        nextLine !== undefined &&
        nextLine.trim() !== '' &&
        !nextLine.trim().startsWith('>')
      ) {
        // Add an empty line after the quote
        processedLines.push('');
      }
    }

    return processedLines.join('\n');
  }

  private static redditRules = dedent`
    - When subreddit rules are provided, treat them as mandatory requirements
    - Prioritize compliance with subreddit rules over other considerations

    <example>Following Subreddit Rules
    If a subreddit rule states "No promotional content or links to products":            
    Original Prompt: "Create a helpful reply that mentions our product at https://www.example.com which solves this problem"
    Incorrect response: "You might find our solution at https://www.example.com helpful for solving this issue!"
    Correct response: "You might find our software Example.com helpful for solving this issue"

    <note>Note how the correct response completely removes the direct URL to the product to comply with the subreddit rules.</note>
    </example>
  `;

  private getSampleRedditTriggerResult(subreddit: string) {
    return {
      type: 'trigger',
      output: {
        platform: 'reddit',
        author: 'TestRedditUser',
        url: `https://www.reddit.com/r/${subreddit}/comments/error`,
        title: "I don't have to work for a living, what should I do with my life?",
        text: "So, I inherited three years ago and I've been lost ever since. I've been lost pretty much all my life.\n\nI spend my days sleeping, going out to eat and traveling as much as I can. I'm not married, no children, no debt, no house (I rent) I'm in a relationship and it's pretty serious, I have a BA and an MFA in Theater and have no desire to continue acting.\n\nI do love analysing and discussing theater. I've made a few YouTube videos related to theater and I really love that. I'd love to make more. I'd also love to talk about my mental health struggles and my political opinions. Maybe that's what I should do. Make YouTube videos.\n\nAny other thoughts for what I should do with my life?",
      },
    } as const;
  }

  /**
   * Applies enrichers to the input
   */
  private async applyEnrichers(
    inputs: ProcessedNodeOutputs[],
    enricherNames: string[] = ['redditEnricher']
  ): Promise<{
    enrichedInputs: ProcessedNodeOutputs[];
    additionalContext: string;
  }> {
    log.info('Starting enrichment process with enrichers:', enricherNames);

    // Get specified enrichers or use defaults
    const selectedEnrichers = enricherNames
      .filter((name) => {
        const enricherExists = !!this.enrichers[name];
        if (!enricherExists) {
          log.warn(`Enricher "${name}" not found in registry`);
        }
        return enricherExists;
      })
      .map((name) => this.enrichers[name]);

    log.info(`Found ${selectedEnrichers.length} valid enrichers`);

    if (selectedEnrichers.length === 0) {
      log.warn('No valid enrichers found. Returning original inputs.');
      return { enrichedInputs: inputs, additionalContext: '' };
    }

    let additionalContext = '';

    // Process each input through all enrichers
    const enrichedInputs = await parallel<ProcessedNodeOutputs, ProcessedNodeOutputs>(
      3,
      inputs,
      async (input: ProcessedNodeOutputs) => {
        let currentInput = input;
        log.info(`Processing input of type: ${input.type}`);

        // Apply each enricher in sequence
        for (const enricher of selectedEnrichers) {
          log.info('Applying enricher...');
          const result = await enricher(currentInput);
          currentInput = result.updatedInput;

          if (result.additionalContext) {
            log.info('Adding additional context from enricher');
            additionalContext += result.additionalContext;
          }
        }
        return currentInput;
      }
    );

    log.info('Enrichment complete. Output count:', enrichedInputs.length);
    log.info('Additional context length:', additionalContext.length);

    return { enrichedInputs, additionalContext };
  }

  public async processTrigger(
    node: AutomationCanvasNode,
    inputs: Extract<ProcessedNodeOutputs, { type: 'trigger' }>
  ) {
    /**
     * This is (for now) a single trigger for keyword mentions
     * There's no need to fetch the mention server side, as it'll
     * be fired based on a background process when a keyword is added.
     *
     * Simply return whatever input's passed in
     */
    return inputs;
  }

  /**
   * Processes a trigger node specifically for a test run.
   * Fetches a sample mention based on the node's configuration.
   */
  public async testRunTrigger(node: TriggerNode, projectId: ProjectId): Promise<TriggerNodeOutput> {
    switch (node.data.variant) {
      case 'keyword_mentions':
        return this.processTestRunKeywordMentions(node, projectId);

      case 'new_subreddit_post':
        return this.processTestRunNewSubredditPost(node);

      default:
        return assertNever(node.data);
    }
  }

  public async processAction(
    node: AutomationCanvasNode,
    inputs: ProcessedNodeOutputs[],
    data: GlobalActionRunData
  ) {
    switch (node.data.variant) {
      case 'new_subreddit_post':
      case 'keyword_mentions': {
        /**
         * Simply return what's passed in
         * i.e., the trigger node's output
         */
        return inputs[0];
      }

      case 'generate_or_modify_text':
        return this.processGenerateOrModifyText(node as GenerateOrModifyTextNode, inputs, data);

      case 'guardrail':
        return this.processGuardrail(node as GuardrailNode, inputs);

      case 'post_reply':
        return this.processPostReply(node as PostReplyNode, inputs, data);

      case 'humaniser':
        return this.processHumaniser(node as HumaniserNode, inputs, data);

      case 'get_notified':
        return this.processGetNotified(node as GetNotifiedNode, inputs, data);

      case 'webhook':
        return this.processWebhook(node as WebhookNode, inputs, data);

      default:
        return assertNever(node.data);
    }
  }

  private async getToneInstructions(selectedTone: string) {
    if (isTonePreset(selectedTone)) {
      return getToneInstructions(selectedTone);
    }

    if (isCustomToneId(selectedTone)) {
      const customTone = await CustomToneService.getCustomToneById(selectedTone);
      return getCustomToneInstructions(customTone);
    }

    return getToneInstructions('neutral');
  }

  private async getContextFromPreviousNodes(inputs: ProcessedNodeOutputs[]) {
    const previousOutputs = inputs.map((input) => {
      switch (input.type) {
        case 'trigger':
          return { type: 'Keyword Mention Data', content: input.output };

        case 'guardrail':
        case 'humaniser':
        case 'generate_or_modify_text':
          return { type: 'Previous Workflow Text', content: input.output };

        case 'post_reply':
          return { type: 'Post Reply', content: input.output };

        case 'get_notified':
          return { type: 'Get Notified', content: input.output };

        case 'webhook':
          return { type: 'Webhook Sent Data', content: input.output };

        default:
          return assertNever(input);
      }
    });

    const contextFromPreviousNodes =
      previousOutputs.length > 0
        ? `<previous_workflow_context>

           ${previousOutputs
             .map(
               (out) =>
                 `<${out.type.toLowerCase().replace(/\s+/g, '_')}>\n${
                   typeof out.content === 'object'
                     ? JSON.stringify(out.content, null, 2)
                     : out.content
                 }\n</${out.type.toLowerCase().replace(/\s+/g, '_')}>`
             )
             .join('\n\n')}
           </previous_workflow_context>`
        : '';

    return contextFromPreviousNodes;
  }

  private checkForRedditInput(inputs: ProcessedNodeOutputs[]): boolean {
    for (const input of inputs) {
      switch (input.type) {
        case 'trigger':
          if (input.output.platform === 'reddit') {
            return true;
          }
          break;

        case 'guardrail':
          if (input.output !== null && this.checkForRedditInput(input.output)) {
            return true;
          }
          break;

        case 'generate_or_modify_text':
        case 'humaniser':
        case 'post_reply':
        case 'get_notified':
        case 'webhook':
          break;

        default:
          return assertNever(input);
      }
    }

    return false;
  }

  private getRandomPercentage() {
    return Math.floor(Math.random() * 100);
  }

  private async getSystemAndUserMessages(
    node: GenerateOrModifyTextNode,
    inputs: ProcessedNodeOutputs[],
    randomPercentage?: number
  ) {
    const {
      prompt,
      memory,
      systemPrompt,
      selectedTone,
      selectedSourceIds,
      webSearchEnabled = false,
    } = node.data;

    const { enrichedInputs, additionalContext } = await this.applyEnrichers(inputs);

    const hasRedditInput = this.checkForRedditInput(enrichedInputs);

    const contextFromPreviousNodes = await this.getContextFromPreviousNodes(enrichedInputs);
    const toneInstructions = await this.getToneInstructions(selectedTone);

    /**
     * About 35% of the time, we'll add the reddit quote formatting to the user prompt
     * (we have post-processing to ensure correct formatting when it's applied)
     */
    const finalRandomPercentage = randomPercentage ?? this.getRandomPercentage();

    const documentSearchEnabled = selectedSourceIds && selectedSourceIds.length > 0;

    const memoryToolEnabled = !!memory;

    const hasTools = webSearchEnabled || documentSearchEnabled || memoryToolEnabled;

    return {
      enrichedInputs,
      systemMessage: {
        role: 'system' as const,
        content: dedent` 
         ${
           hasTools
             ? `<tool_use>
                You MUST use all the tools available to you to generate a more informed response.
             </tool_use>`
             : ''
         }
             
            ${systemPrompt}

            <tone_instructions>
            ${toneInstructions}
            </tone_instructions>
            
            <workflow_context>
            You are part of an automated workflow system.
            
            Generate or modify text based on:
            - The user's prompt
            - Previous workflow context (if any)

            ${webSearchEnabled ? '- Information gathered from web search' : ''}

            ${documentSearchEnabled ? '- Information from selected documents' : ''}

            ${
              memoryToolEnabled
                ? "- When relevant, information from the user's posting history"
                : ''
            }
            </workflow_context>


            ${
              hasRedditInput
                ? `
            <reddit_platform_rules>
            ${NodeProcessorService.redditRules}
            </reddit_platform_rules>\n
            `
                : ''
            }

            <important>
            Your response should contain ONLY the generated or modified text. No commentary, no introduction, no reasoning, no explanation.
            </important>
          `,
      },

      userMessage: {
        role: 'user' as const,
        content: dedent`
            ${contextFromPreviousNodes}
            ${additionalContext}
            
            <prompt>
            ${prompt}
            </prompt>

            ${
              webSearchEnabled
                ? `<tool_use>
                Before generating your response, use the web search tool to find relevant information from the web.
                </tool_use>
                `
                : ''
            }

            ${
              documentSearchEnabled
                ? `<tool_use>
                Use the document search tool to find relevant information in my documents.
                </tool_use>
                `
                : ''
            }

            ${
              memoryToolEnabled
                ? `<tool_use>
                Where relevant, use the memory tool to find relevant information in my posting history.
                </tool_use>
                `
                : ''
            }
            ${
              finalRandomPercentage < REDDIT_QUOTE_FORMATTING_PERCENTAGE && hasRedditInput
                ? this.redditQuoteFormatting
                : ''
            }
          `,
      },
    };
  }

  private async processTestRunKeywordMentions(
    node: TriggerNode,
    projectId: ProjectId
  ): Promise<TriggerNodeOutput> {
    if (node.data.variant !== 'keyword_mentions') {
      throw new Error(
        `Expected keyword_mentions trigger node for test run, got ${node.data.variant}`
      );
    }

    const { keyword: keywordId, activePlatforms, relevance } = node.data;

    if (!keywordId) {
      throw new Error('Keyword ID is missing in trigger node data for test run.');
    }

    if (!activePlatforms || activePlatforms.length === 0) {
      throw new Error('No active platforms specified in trigger node data for test run.');
    }

    // For simplicity in test run, we'll use the first active platform.
    const platform = activePlatforms[0] as MentionPlatform; // TODO: type this properly in AutomationCanvasNode

    // Normalize relevance to array for backwards compatibility
    const ratingsArray = Array.isArray(relevance) ? relevance : [relevance];

    const mentionsResult = await MentionService.getMentions({
      projectId,
      platform,
      limit: 10,
      relevance: 'latest',
      ratings: ratingsArray,
      keywordIds: [keywordId],
    });

    let sampleMention: EnrichedMention | null = null;

    switch (mentionsResult.type) {
      case 'success': {
        const keywordMentions = Object.values(mentionsResult.data);

        if (keywordMentions && keywordMentions.length > 0) {
          /**
           * Select a random mention from the keyword mentions
           * This is to ensure that the test run is representative
           * of the keyword mentions
           */
          const randomIndex = Math.floor(Math.random() * Math.min(10, keywordMentions.length));
          sampleMention = keywordMentions[randomIndex];
        }
        break;
      }

      case 'no_active_keywords':
      case 'no_keywords':
        break;

      case 'error': {
        throw new Error(`Failed to fetch mentions for test run: ${mentionsResult.error}`);
      }

      default: {
        return assertNever(mentionsResult);
      }
    }

    if (!sampleMention) {
      log.warn(
        `No mentions found for keyword ${keywordId} on platform ${platform}. Test run might not be representative.`
      );

      return {
        type: 'trigger',
        output: {
          platform,
          rating: 'high',
          timestamp: Date.now(),
          keyword: 'Test Keyword',
          author: 'Test System',
          url: `https://example.com/dummy/${platform}/${keywordId}`,
          title: `Dummy Mention for ${keywordId}`,
          text: `This is a dummy mention for keyword ${keywordId} on ${platform} as no real mention was found.`,
        },
      };
    }

    const triggerOutputData = {
      id: sampleMention.id,
      projectId,
      url: sampleMention.url,
      text: sampleMention.text,
      title: sampleMention.title,
      author: sampleMention.author,
      keyword: sampleMention.keyword,
      platform: sampleMention.platform,
      isRead: sampleMention.isRead ?? false,
      timestamp: sampleMention.timestamp ?? Date.now(),
      rating: sampleMention.relevance.rating,
    };

    return {
      type: 'trigger',
      output: triggerOutputData,
    };
  }

  private async processTestRunNewSubredditPost(node: TriggerNode): Promise<TriggerNodeOutput> {
    if (node.data.variant !== 'new_subreddit_post') {
      throw new Error(
        `Expected new_subreddit_post trigger node for test run, got ${node.data.variant}`
      );
    }

    let subreddit: string;

    if (isStandardSubredditTriggerNode(node)) {
      subreddit = node.data.subreddit;

      if (!subreddit) {
        throw new Error('Subreddit is missing in standard trigger node data for test run.');
      }
    } else if (isAdvancedSubredditTriggerNode(node)) {
      const ratios = node.data.subredditRatios;

      if (!ratios || ratios.length === 0) {
        throw new Error('Subreddit ratios are missing in advanced trigger node data for test run.');
      }

      const randomIndex = Math.floor(Math.random() * ratios.length);

      subreddit = ratios[randomIndex].name;
    } else {
      throw new Error('Invalid subreddit trigger node configuration.');
    }

    const { testUrl } = node.data;

    if (testUrl) {
      log.info(`Using custom test URL for test run: ${testUrl}`);

      try {
        const post = await this.redditService.getPost(testUrl);

        return {
          type: 'trigger',
          output: {
            platform: 'reddit',
            url: post.url,
            title: post.title,
            text: post.text,
            author: post.author,
          },
        };
      } catch (error) {
        log.error(`Error fetching custom Reddit post for test run: ${error}`);
        // Fall back to random post if custom URL fails
      }
    }

    log.info(`Fetching latest posts from subreddit ${subreddit} for test run`);

    try {
      const posts = await this.redditService.getLatestSubredditPosts(subreddit, 10);

      if (!posts || posts.length === 0) {
        log.warn(`No posts found for subreddit r/${subreddit}. Using dummy data for test run.`);

        return this.getSampleRedditTriggerResult(subreddit);
      }

      /**
       * Select a random post from the list of posts
       * This is to ensure that the test run is representative
       * of the posts in the subreddit
       */
      const randomIndex = Math.floor(Math.random() * posts.length);
      const post = posts[randomIndex];

      return {
        type: 'trigger',
        output: {
          platform: 'reddit',
          url: post.url,
          title: post.title,
          text: post.text,
          author: post.author,
        },
      };
    } catch (error) {
      log.error(`Error fetching subreddit posts for test run: ${error}`);

      return this.getSampleRedditTriggerResult(subreddit);
    }
  }

  private async processGenerateOrModifyText(
    node: GenerateOrModifyTextNode,
    inputs: ProcessedNodeOutputs[],
    data: GlobalActionRunData
  ): Promise<Extract<ProcessedNodeOutputs, { type: 'generate_or_modify_text' }>> {
    /**
     * If the node has per-subreddit prompts configured, attempt to pick the
     * context based on the current trigger URL subreddit
     */
    let workingNode = node;

    if (node.data.subredditContexts && data.triggerData?.url) {
      const subredditFromUrl = this.extractSubredditFromUrl(data.triggerData.url);

      if (subredditFromUrl) {
        const key = subredditFromUrl.toLowerCase();
        const subConfig = node.data.subredditContexts[key];

        if (subConfig) {
          // Construct a shallow copy of node with overridden prompt fields
          workingNode = {
            ...node,
            data: {
              ...node.data,
              prompt: subConfig.prompt,
              systemPrompt: subConfig.systemPrompt,
            },
          } as GenerateOrModifyTextNode;
        }
      }
    }

    const randomPercentage = this.getRandomPercentage();

    const { systemMessage, userMessage, enrichedInputs } = await this.getSystemAndUserMessages(
      workingNode,
      inputs,
      randomPercentage
    );

    const { webSearchEnabled = false, selectedSourceIds, memory } = workingNode.data;

    const documentSearchEnabled = selectedSourceIds && selectedSourceIds.length > 0;

    const memoryToolEnabled = !!memory;

    const tools = [
      ...(webSearchEnabled ? (['webSearch'] as const) : []),
      ...(documentSearchEnabled ? (['documentSearch'] as const) : []),
      ...(memoryToolEnabled ? (['queryPostsMemory'] as const) : []),
    ];

    /**
     * Extract subreddit from trigger data for memory tool
     */
    let subreddit: string | undefined;

    if (memoryToolEnabled) {
      if (data.triggerData.platform === 'reddit' && data.triggerData.url) {
        subreddit = this.extractSubredditFromUrl(data.triggerData.url);
      }
    }

    log.debug('Memory tool enabled', {
      memoryToolEnabled,
      memory,
      subreddit,
      prompt: userMessage.content,
      system: systemMessage.content,
    });

    const media = this.limitMedia(this.extractMediaFromInputs(enrichedInputs));

    log.debug('Multimodal input', {
      mediaCount: media.length,
      mediaTypes: media.map((m) => m.type),
    });

    const result = await generateOrModifyText({
      prompt:
        media.length > 0
          ? this.formatMultimodalPrompt(userMessage.content, media)
          : userMessage.content,
      system: systemMessage.content,
      model: workingNode.data.model ?? 'medium',
      tools,
      ...(documentSearchEnabled
        ? {
            workspaceId: data.workspaceId as WorkspaceId,
            selectedSourceIds,
          }
        : {}),
      ...(memoryToolEnabled
        ? {
            memoryConfig: {
              subreddit,
              platform: memory.platform,
              isTestRun: data.testRun || false,
              platformUserId: memory.connectedAccountId,
            },
          }
        : {}),
    });

    const hasRedditInput = this.checkForRedditInput(inputs);

    const processedResult =
      randomPercentage < REDDIT_QUOTE_FORMATTING_PERCENTAGE && hasRedditInput
        ? this.ensureProperRedditQuoteFormatting(result)
        : result;

    return {
      type: 'generate_or_modify_text',
      output: processedResult,
    };
  }

  private async processGuardrail(
    node: GuardrailNode,
    inputs: ProcessedNodeOutputs[]
  ): Promise<GuardrailNodeOutput> {
    const { prompt, customSystemPrompt } = node.data;

    const contextFromPreviousNodes = await this.getContextFromPreviousNodes(inputs);

    const result = await evaluateGuardrail({
      contextFromPreviousNodes,
      userPrompt: prompt,
      customSystemPrompt,
    });

    if (result.result === 'no') {
      return {
        type: 'guardrail',
        output: null,
        reason: result.reason,
      };
    }

    return {
      type: 'guardrail',
      output: inputs,
      reason: result.reason,
    };
  }

  private async processPostReply(
    node: PostReplyNode,
    inputs: ProcessedNodeOutputs[],
    data: GlobalActionRunData
  ): Promise<Extract<ProcessedNodeOutputs, { type: 'post_reply' }>> {
    const contentToPost = this.getTextFromInputs(inputs);

    if (!contentToPost) {
      throw new Error('No content found to post');
    }

    /**
     * Prevent posting to platforms that are not compatible with the mention trigger platform
     */
    const mentionTriggerPlatform = data.triggerData.platform;

    if (node.data.platform !== mentionTriggerPlatform) {
      console.log('Skipping post reply: platform does not match trigger platform', {
        mentionTriggerPlatform,
        nodePlatform: node.data.platform,
      });

      return {
        type: 'post_reply',
        output: contentToPost,
      };
    }

    /**
     * Manual output Guardrails
     */

    /**
     * Occasionally the LLM outputs the tool call query code instead of the actual output.
     * This is a guardrail to prevent this from happening.
     */
    if (contentToPost.includes('default_api.') || contentToPost.includes('query=')) {
      console.error('Manual output Guardrail triggered', { contentToPost });

      return {
        type: 'post_reply',
        output: 'Manual output Guardrail triggered',
      };
    }

    /**
     * Empty replyWindow fallback for backwards compatibility
     */
    const {
      platform,
      replyWindow = 30,
      connectedAccountId,
      dailyPostLimit = MAX_DAILY_AUTOMATION_POST_LIMIT,
    } = node.data;

    if (!connectedAccountId || !platform) {
      throw new Error('Missing connected account or platform');
    }

    /**
     * AUTOMATION DAILY POST LIMIT CHECK (HIGHEST PRIORITY)
     * This check takes precedence over warmup limits and any other limits
     */
    if (dailyPostLimit && dailyPostLimit > 0) {
      const dailyLimitResult =
        await AutomationDailyPostLimitService.consumeAutomationDailyPostLimit({
          platform,
          dailyLimit: dailyPostLimit,
          automationId: data.automationId,
          isTestRun: data.testRun || false,
          platformUserId: connectedAccountId,
        });

      if (!dailyLimitResult.allowed) {
        log.info('Automation daily post limit reached, skipping post', {
          platform,
          connectedAccountId,
          dailyLimit: dailyPostLimit,
          automationId: data.automationId,
          postsToday: dailyLimitResult.postsToday,
        });

        return {
          type: 'post_reply',
          output: contentToPost,
        };
      }

      log.info('Daily post limit check passed');
    }

    let memoryResult;

    if (node.data.memoryEnabled) {
      const sharedMemoryParams = {
        reply: contentToPost,
        url: data.triggerData.url,
        title: data.triggerData.title,
        author: data.triggerData.author,
        isTestRun: data.testRun || false,
        platformUserId: connectedAccountId,
        retentionDays: node.data.memoryRetentionDays || 7,
      };

      switch (platform) {
        case 'reddit': {
          const subreddit = this.extractSubredditFromUrl(data.triggerData.url);

          if (!subreddit) {
            throw new Error('Subreddit not found in URL');
          }

          const result = await MemoryService.savePost({
            subreddit,
            platform: 'reddit',
            ...sharedMemoryParams,
          });

          memoryResult = {
            subreddit,
            platform: 'reddit',
            message: result.message,
            isPromotional: result.isPromotional,
            retentionDays: node.data.memoryRetentionDays || 7,
          };
          break;
        }

        case 'x': {
          const result = await MemoryService.savePost({
            platform: 'x',
            ...sharedMemoryParams,
          });

          memoryResult = {
            platform: 'x',
            message: result.message,
            isPromotional: result.isPromotional,
            retentionDays: node.data.memoryRetentionDays || 7,
          };
          break;
        }

        case 'bsky': {
          const result = await MemoryService.savePost({
            platform: 'bsky',
            ...sharedMemoryParams,
          });

          memoryResult = {
            platform: 'bsky',
            message: result.message,
            isPromotional: result.isPromotional,
            retentionDays: node.data.memoryRetentionDays || 7,
          };
          break;
        }

        default: {
          return assertNever(platform);
        }
      }
    }

    if (data.testRun || !isProductionDeployment()) {
      console.log('Skipping post reply: not in production');

      return {
        type: 'post_reply',
        output: contentToPost,
      };
    }

    if (replyWindow > 0) {
      const replyKey = redisKeys.social.replyWindow(
        platform,
        connectedAccountId,
        data.triggerData.url
      );

      const alreadyReplied = await redis.get<string>(replyKey);

      if (alreadyReplied) {
        return { type: 'post_reply', output: contentToPost };
      }
    }

    const postToSocialPlatform = async (): Promise<{ success: boolean; message: string }> => {
      switch (platform) {
        case 'reddit': {
          const warmupResult = await WarmupScheduleService.consumeWarmupSchedule(
            platform,
            connectedAccountId,
            data.isRedditKarmaBuilderWorkflow ? 'reddit_karma_builder' : 'default'
          );

          switch (warmupResult.status) {
            case 'within_limits': {
              const response = await fetch(`${API_ENDPOINT}/api/social/reddit/post`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...getInternalRequestHeaders(),
                },
                body: JSON.stringify({
                  content: contentToPost,
                  projectId: data.projectId,
                  workspaceId: data.workspaceId,
                  replyToUrl: data.triggerData.url,
                  platformUserId: connectedAccountId,
                  scheduleTime: warmupResult.nextPostTime,
                  __triggered__from__workflow__: true,
                }),
              });

              if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(
                  `Reddit posting failed: ${response.statusText} ${JSON.stringify(errorData)}`
                );
              }

              return {
                success: true,
                message: `Successfully posted to Reddit: ${contentToPost.substring(0, 30)}${
                  contentToPost.length > 30 ? '...' : ''
                }`,
              };
            }

            case 'exceeded_limits': {
              return {
                success: false,
                message: 'Failed: Exceeded warmup schedule limit',
              };
            }

            default: {
              return assertNever(warmupResult);
            }
          }
        }

        case 'x': {
          log.info(`Queueing X post for ${connectedAccountId}`);

          const response = await fetch(`${API_ENDPOINT}/api/social/x/post`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...getInternalRequestHeaders(),
            },
            body: JSON.stringify({
              content: contentToPost,
              projectId: data.projectId,
              workspaceId: data.workspaceId,
              replyToUrl: data.triggerData.url,
              platformUserId: connectedAccountId,
              __triggered__from__workflow__: true,
              testRun: data.testRun || false,
            }),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(
              `X posting failed: ${response.statusText} ${JSON.stringify(errorData)}`
            );
          }

          return {
            success: true,
            message: `Successfully queued post to X: ${contentToPost.substring(0, 30)}${
              contentToPost.length > 30 ? '...' : ''
            }`,
          };
        }

        case 'bsky': {
          const postResult = await blueskyService.queueReply({
            content: contentToPost,
            platformUserId: connectedAccountId,
            replyToPostUri: data.triggerData.url,
            projectId: data.projectId as ProjectId,
            workspaceId: data.workspaceId as WorkspaceId,
            scheduleTime: undefined, // Let the service handle timing
          });

          switch (postResult.type) {
            case 'success': {
              return {
                success: true,
                message: `Successfully queued post to Bluesky: ${contentToPost.substring(0, 30)}${
                  contentToPost.length > 30 ? '...' : ''
                }`,
              };
            }

            case 'error': {
              throw new Error(`Bluesky posting failed: ${postResult.error}`);
            }

            default: {
              return assertNever(postResult);
            }
          }
        }

        default: {
          return assertNever(platform);
        }
      }
    };

    await postToSocialPlatform();

    if (replyWindow > 0) {
      const expireSeconds = replyWindow * 24 * 60 * 60 - 120; // -120s to account for time to post (other async operations) + buffer for actual key eviction;
      const replyKey = redisKeys.social.replyWindow(
        platform,
        connectedAccountId,
        data.triggerData.url
      );

      await redis.set(replyKey, '1', { ex: expireSeconds });
    }

    return {
      memoryResult,
      type: 'post_reply',
      output: contentToPost,
    };
  }

  private getTextFromInputs(inputs: ProcessedNodeOutputs[]): string {
    return inputs
      .map((input) => {
        switch (input.type) {
          case 'trigger':
            return input.output.text;

          case 'generate_or_modify_text':
            return input.output;

          case 'post_reply':
            return input.output;

          case 'humaniser':
            return input.output;

          case 'guardrail':
            return input.output ? this.getTextFromInputs(input.output) : '';

          case 'get_notified':
            return input.output;

          case 'webhook':
            return JSON.stringify(input.output, null, 2);

          default:
            return assertNever(input);
        }
      })
      .join('\n');
  }

  private async processHumaniser(
    node: HumaniserNode,
    inputs: ProcessedNodeOutputs[],
    data: GlobalActionRunData
  ): Promise<HumaniserNodeOutput> {
    const text = this.getTextFromInputs(inputs);
    const mode = node.data.mode || 'automatic'; // Backwards compatibility

    /**
     * Automatic mode needs the optional AI humaniser. Without it, fall back
     * to manual humanising with its default options.
     */
    const effectiveMode = mode === 'automatic' && !isFeatureEnabled('humaniser') ? 'manual' : mode;

    try {
      if (effectiveMode === 'manual') {
        const manualOptions = node.data.manualOptions || {
          removeEmojis: true,
          removeNeedlessPunctuation: true,
          lowercaseAbbreviations: true,
        };

        const options: (
          | 'removeEmojis'
          | 'lowercaseAbbreviations'
          | 'removeNeedlessPunctuation'
          | 'applyRephrasing'
        )[] = ['applyRephrasing']; // by default, apply rephrasing

        if (manualOptions.removeEmojis) {
          options.push('removeEmojis');
        }

        if (manualOptions.lowercaseAbbreviations) {
          options.push('lowercaseAbbreviations');
        }

        if (manualOptions.removeNeedlessPunctuation) {
          options.push('removeNeedlessPunctuation');
        }

        const humanisedText = HumaniserService.manualHumanisation(text, options);

        return {
          type: 'humaniser',
          output: humanisedText,
        };
      }

      const result = await HumaniserService.humanizeContent({
        text,
        projectId: data.projectId as ProjectId,
        workspaceId: data.workspaceId as WorkspaceId,
      });

      return {
        type: 'humaniser',
        output: result.humanisedText,
      };
    } catch (error) {
      log.error('Error humanising content', { error });

      return {
        type: 'humaniser',
        output: text,
      };
    }
  }

  private async processGetNotified(
    node: GetNotifiedNode,
    inputs: ProcessedNodeOutputs[],
    data: GlobalActionRunData
  ): Promise<GetNotifiedNodeOutput> {
    const { platform, connectedAccountId } = node.data;

    if (!platform || !connectedAccountId) {
      throw new Error('Missing platform or connected account');
    }

    const content = this.getTextFromInputs(inputs);

    const triggerOutput = data.triggerData;

    await this.sendNotification(data.automationId, platform, {
      message: content,
      projectId: data.projectId,
      title: triggerOutput.title,
      rating: triggerOutput.rating,
      author: triggerOutput.author,
      postUrl: data.triggerData.url,
      workspaceId: data.workspaceId,
      keyword: triggerOutput.keyword,
      platformUserId: connectedAccountId,
      sourcePlatform: triggerOutput.platform,
      timestamp: triggerOutput.timestamp ?? undefined,
    });

    return {
      type: 'get_notified',
      output: content,
    };
  }

  private async processWebhook(
    node: WebhookNode,
    inputs: ProcessedNodeOutputs[],
    data: GlobalActionRunData
  ): Promise<WebhookNodeOutput> {
    const { url, signingSecret } = node.data;

    if (!url) {
      throw new Error('Missing webhook URL');
    }

    const webhookPayload: WebhookNodeOutput['output'] = {
      data: inputs,
      meta: {
        webhookNodeId: node.id,
        projectId: data.projectId,
        workspaceId: data.workspaceId,
        triggerData: data.triggerData,
        automationId: data.automationId,
        timestamp: Math.floor(Date.now() / 1000),
      },
    };

    try {
      // Generate signature for the webhook
      const payloadString = JSON.stringify(webhookPayload);

      let headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Only add signature headers if signing secret is provided
      if (signingSecret) {
        const signatureHeaders = generateWebhookHeaders(payloadString, signingSecret);

        headers = { ...headers, ...signatureHeaders };
      }

      log.info('Sending webhook', {
        url,
        payloadSize: payloadString.length,
        automationId: data.automationId,
        nodeId: node.id,
        hasSigning: !!signingSecret,
      });

      // Send the webhook POST request with retry. safeRequest blocks private/internal
      // destinations (redirect targets included, up to 3 redirects) and never reads
      // the response body.
      const response = await retry(
        async (bail) => {
          try {
            const result = await safeRequest(url, {
              headers,
              method: 'POST',
              body: payloadString,
              timeoutMs: 30000, // 30 second timeout
            });

            // For 5xx errors, allow retry. 4xx (client errors) are not retried.
            if (result.status >= 500) {
              throw new Error(`Server error ${result.status}`);
            }

            return result;
          } catch (error) {
            // Blocked URLs are not retried
            if (error instanceof UnsafeUrlError) {
              bail(error);
              return { ok: false, status: 0 };
            }

            throw error;
          }
        },
        {
          retries: 3,
          factor: 2,
          minTimeout: 1000,
          maxTimeout: 5000,
          randomize: true,
        }
      );

      const statusCode = response.status;
      const success = response.ok;

      let message = `Webhook sent to ${url}`;

      if (!success) {
        message = `Webhook failed with status ${statusCode}`;

        log.error('Webhook failed', {
          url,
          statusCode,
          automationId: data.automationId,
          nodeId: node.id,
        });
      } else {
        log.info('Webhook sent successfully', {
          url,
          statusCode,
          automationId: data.automationId,
          nodeId: node.id,
        });
      }

      return {
        type: 'webhook',
        output: {
          data: webhookPayload.data,
          meta: {
            ...webhookPayload.meta,
            webhookResponse: {
              success,
              statusCode,
              message,
            },
          },
        },
      };
    } catch (error) {
      log.error('Webhook processing failed', {
        url,
        error: error instanceof Error ? error.message : 'Unknown error',
        automationId: data.automationId,
        nodeId: node.id,
      });

      return {
        type: 'webhook',
        output: {
          data: webhookPayload.data,
          meta: {
            ...webhookPayload.meta,
            webhookResponse: {
              success: false,
              statusCode: 0,
              message: `Webhook failed: ${
                error instanceof Error ? error.message : 'Unknown error'
              }`,
            },
          },
        },
      };
    }
  }

  private async sendNotification(
    automationId: string,
    platform: SupportedMessagingIntegrationProvider,
    data: SendNotificationWorkflowPayload['data']
  ): Promise<{ success: boolean; message: string }> {
    if (!isProductionDeployment()) {
      console.log(`Skipping ${platform} notification: not in production`);
      return {
        success: true,
        message: `Test notification to ${platform}: ${data.message.substring(0, 30)}...`,
      };
    }

    try {
      const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

      const baseUrl = getAppUrl();

      const workflowUrl = `${baseUrl}/api/app-workflows/send-notification`;

      const payload: SendNotificationWorkflowPayload = {
        data,
        platform,
        automationId,
      };

      const { workflowRunId } = await upstashWorkflowClient.trigger({
        url: workflowUrl,
        body: payload,
        retries: 3,
      });

      return {
        success: true,
        message: `Successfully queued notification to ${platform} (workflow: ${workflowRunId}): ${data.message.substring(
          0,
          30
        )}...`,
      };
    } catch (error) {
      log.error('Failed to queue notification workflow', { error, platform, automationId });

      throw error;
    }
  }

  private extractSubredditFromUrl(url: string): string | undefined {
    // Extract subreddit from Reddit URL like https://www.reddit.com/r/subreddit/...
    const match = url.match(/\/r\/([^\/]+)/);
    return match ? match[1] : undefined;
  }

  /**
   * Extract media from processed node outputs for multimodal AI input
   */
  private extractMediaFromInputs(inputs: ProcessedNodeOutputs[]): {
    type: 'image' | 'video';
    url: string;
  }[] {
    const allMedia = [];

    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];

      switch (input.type) {
        case 'trigger': {
          if (input.output.media) {
            const validMedia = input.output.media.filter(
              (item): item is { type: 'image' | 'video'; url: string } =>
                item &&
                typeof item.url === 'string' &&
                typeof item.type === 'string' &&
                ['image', 'video'].includes(item.type)
            );

            allMedia.push(...validMedia);
          }
        }

        case 'guardrail': {
          // fallback keyword mention
          if (input.output && 'platform' in input.output) {
            break;
          }

          // nullable
          if (!input.output) {
            break;
          }

          // nested inputs
          const media = this.extractMediaFromInputs(input.output);
          allMedia.push(...media);

          break;
        }

        case 'generate_or_modify_text': {
          // text only
          if (typeof input.output === 'string') {
            break;
          }

          // nested inputs
          const media = this.extractMediaFromInputs(input.output);
          allMedia.push(...media);

          break;
        }

        case 'webhook':
        case 'post_reply':
        case 'humaniser':
        case 'get_notified': {
          break;
        }

        default: {
          return assertNever(input);
        }
      }
    }

    return allMedia;
  }

  /**
   * Media URLs the AI SDK will download: http(s) only (no private IP literals),
   * capped at AI_MAX_MEDIA_ITEMS when set. Test runs send their inputs from the
   * browser, so this also guards what a test run can make the server fetch.
   */
  private limitMedia(media: { type: 'image' | 'video'; url: string }[]) {
    const fetchable = media.filter((item) => {
      try {
        parseSafeUrl(item.url);
        return true;
      } catch {
        return false;
      }
    });

    const maxItems = getAiMaxMediaItems();

    return maxItems === undefined ? fetchable : fetchable.slice(0, maxItems);
  }

  /**
   * Format prompt for multimodal input when media is present
   */
  private formatMultimodalPrompt(
    textPrompt: string,
    media: {
      type: 'image' | 'video';
      url: string;
    }[]
  ): (ImagePart | TextPart)[] {
    const promptParts: (ImagePart | TextPart)[] = [];

    /**
     * Add media parts first. Image parts also carry videos: the AI SDK downloads
     * the URL and takes the media type from the image's bytes or, failing that,
     * from the response's content type (e.g. video/mp4).
     */
    for (let i = 0; i < media.length; i++) {
      promptParts.push({ type: 'image', image: media[i].url });
    }

    // Add text prompt last
    promptParts.push({ type: 'text', text: textPrompt });

    return promptParts;
  }
}
