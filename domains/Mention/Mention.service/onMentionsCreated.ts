import { Logger } from 'tslog';
import { group, parallel } from 'radash';
import { Client } from '@upstash/workflow';

import { getAppUrl } from '@app/constants/app';
import { assertNever } from '@app/utils/assertNever';
import { AxiomClient, AXIOM_MENTIONS_DATASET_NAME } from '@app/utils/axiom';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { NotificationSettingsService } from '@app/domains/Notification/Notification.service/NotificationSettingsService';
import { AutomationTriggerMappingService } from '@app/domains/Automations/Automation.service/AutomationTriggerMappingService';

import { EnrichedMentionDTO } from '../Mention.types/Mention';
import { isRelevanceMatch } from '../Mention.utils/isRelevanceMatch';
import { normalizeMentionMediaForWorkflow } from '../Mention.utils/normalizeMentionMediaForWorkflow';

const log = new Logger({ name: 'on-mentions-created' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

/**
 * A mention as just saved to Firestore, with its document ID
 */
export type CreatedMention = {
  id: string;
  mention: EnrichedMentionDTO;
};

/**
 * The mention payload automation workflows expect (`keywordMentionTriggerSchema`)
 */
const toAutomationTriggerBody = ({ mention }: CreatedMention) => ({
  ...mention,
  media: normalizeMentionMediaForWorkflow('media' in mention ? mention.media : undefined),
  // some posts do not have text, so we use the title - to not fail workflow validation
  text: mention.text || mention.title,
  ttl: mention.ttl.toMillis(),
  createdAt: mention.createdAt.toMillis(),
  updatedAt: mention.updatedAt.toMillis(),
});

/**
 * Whether a LIVE automation's keyword trigger accepts a mention (relevance and platform filters)
 */
const doesAutomationAcceptMention = (automation: Automation, mention: EnrichedMentionDTO) => {
  const triggerNodes = automation.flow.nodes.filter((node) => node.type === 'trigger');

  if (automation.status !== 'LIVE' || triggerNodes.length !== 1) {
    return false;
  }

  const [triggerNode] = triggerNodes;

  if (triggerNode.type !== 'trigger' || triggerNode.data.variant !== 'keyword_mentions') {
    return true;
  }

  const { relevance, activePlatforms } = triggerNode.data;

  if (relevance && !isRelevanceMatch(mention.relevance.rating, relevance)) {
    return false;
  }

  if (
    activePlatforms &&
    activePlatforms.length > 0 &&
    !activePlatforms.some((platform) => platform === mention.platform)
  ) {
    return false;
  }

  return true;
};

const getMappedAutomations = async (mention: EnrichedMentionDTO) => {
  const mappings = await AutomationTriggerMappingService.getMappingsByTriggerId(
    mention.keywordId,
    mention.projectId
  );

  const results = await parallel(3, mappings ?? [], (mapping) =>
    AutomationService.getAutomationById(mapping.automationId)
  );

  return results.flatMap((result) => {
    switch (result.type) {
      case 'success':
        return [result.data];

      case 'automation_not_found':
        log.warn('Mapped automation not found', { keywordId: mention.keywordId });
        return [];

      default:
        return assertNever(result);
    }
  });
};

/**
 * Starts every LIVE automation whose keyword trigger matches the mentions
 */
const triggerMentionAutomations = async (keywordMentions: CreatedMention[]) => {
  const automations = await getMappedAutomations(keywordMentions[0].mention);

  const runs = keywordMentions.flatMap((createdMention) =>
    automations
      .filter((automation) => doesAutomationAcceptMention(automation, createdMention.mention))
      .map((automation) => ({ automation, createdMention }))
  );

  if (runs.length === 0) {
    return;
  }

  if (process.env.NODE_ENV !== 'production') {
    log.info('Not triggering automations outside production', { runs: runs.length });
    return;
  }

  await parallel(3, runs, ({ automation, createdMention }) =>
    upstashWorkflowClient.trigger({
      url: `${getAppUrl()}/api/automations/${automation.id}/workflow`,
      body: toAutomationTriggerBody(createdMention),
      retries: 3,
    })
  );

  log.info('Triggered automations for new mentions', {
    runs: runs.length,
    keywordId: keywordMentions[0].mention.keywordId,
  });
};

/**
 * Sends Slack / Discord notifications configured for the mentions' keyword and relevance
 */
const triggerMentionNotifications = async (keywordMentions: CreatedMention[]) => {
  const { projectId, keywordId } = keywordMentions[0].mention;

  const settings = await NotificationSettingsService.getByProjectIdAndKeywordId(
    projectId,
    keywordId
  );

  const notifications = keywordMentions.flatMap(({ mention }) =>
    settings
      .filter((setting) => isRelevanceMatch(mention.relevance.rating, setting.relevance))
      .map((setting) => ({ setting, mention }))
  );

  await parallel(3, notifications, ({ setting, mention }) =>
    upstashWorkflowClient.trigger({
      url: `${getAppUrl()}/api/app-workflows/send-notification`,
      body: {
        platform: setting.platform,
        automationId: `settings-notification-${setting.id}`,
        data: {
          projectId,
          title: mention.title,
          postUrl: mention.url,
          author: mention.author,
          keyword: mention.keyword,
          sourcePlatform: mention.platform,
          workspaceId: mention.workspaceId,
          rating: mention.relevance.rating,
          platformUserId: setting.platformUserId,
          message: mention.text || mention.title,
          timestamp: mention.timestamp ?? undefined,
        },
      },
      retries: 3,
    })
  );
};

/**
 * Logs `mention.enriched` events (optional `eventAnalytics` feature)
 */
const trackMentionsEnriched = (createdMentions: CreatedMention[]) =>
  AxiomClient.ingestBatch(
    createdMentions.map(({ id, mention }) => ({
      mention_id: id,
      keyword: mention.keyword,
      platform: mention.platform,
      event_type: 'mention.enriched',
      keyword_id: mention.keywordId,
      project_id: mention.projectId,
      workspace_id: mention.workspaceId,
      rating: mention.relevance.rating,
      timestamp: new Date().toISOString(),
    })),
    AXIOM_MENTIONS_DATASET_NAME
  );

const runSafely = async (name: string, effect: () => Promise<void>) => {
  try {
    await effect();
  } catch (error) {
    log.error(`Failed to ${name} for new mentions`, { error });
  }
};

/**
 * Side effects of saving new mentions: event analytics, automation runs and notifications.
 * Called by `MentionService.batchCreateMentions` after the write succeeds.
 * Never throws, so a failure here never makes the caller save the mentions again.
 */
export const onMentionsCreated = async (createdMentions: CreatedMention[]) => {
  if (createdMentions.length === 0) {
    return;
  }

  const mentionsByKeyword = Object.values(
    group(createdMentions, ({ mention }) => `${mention.projectId}:${mention.keywordId}`)
  );

  await Promise.all([
    runSafely('track events', () => trackMentionsEnriched(createdMentions)),
    ...mentionsByKeyword.map(async (keywordMentions) => {
      if (!keywordMentions || keywordMentions.length === 0) {
        return;
      }

      await Promise.all([
        runSafely('trigger automations', () => triggerMentionAutomations(keywordMentions)),
        runSafely('trigger notifications', () => triggerMentionNotifications(keywordMentions)),
      ]);
    }),
  ]);
};
