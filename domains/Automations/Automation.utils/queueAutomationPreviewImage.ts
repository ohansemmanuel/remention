import { enqueueJob } from '@app/utils/enqueueJob';
import { AutomationPreviewImageJobPayload } from '@app/workflows/jobs/types';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';

import { AutomationId } from '../Automation.types/AutomationId';
import { AutomationDTO } from '../Automation.types/AutomationDTO';
import { AutomationFlow } from '../Automation.types/AutomationFlow';
import { shouldRegenerateAutomationPreview } from './shouldRegenerateAutomationPreview';

/**
 * Enqueues the `automation-preview-image` job, which generates or deletes an automation's
 * preview image in the background. No-op when the optional `automationPreviewImages`
 * feature is off: automation cards then show a placeholder.
 */
const queuePreviewImageJob = async (payload: AutomationPreviewImageJobPayload) => {
  if (!isFeatureEnabled('automationPreviewImages')) {
    logFeatureDisabledOnce('automationPreviewImages');
    return;
  }

  await enqueueJob({ job: 'automation-preview-image', body: payload });
};

/**
 * For a new (or duplicated) automation
 */
export const queueAutomationPreviewImage = (automationId: AutomationId) =>
  queuePreviewImageJob({ action: 'generate', automationId });

/**
 * After an update: regenerates the preview when the flow's structure changed
 * (at most once per cooldown)
 */
export const queueAutomationPreviewImageRefresh = async (
  previous: AutomationDTO,
  nextFlow: AutomationFlow | undefined
) => {
  const lastUpdated = previous.metadata?.previewImages?.['1200x630']?.lastUpdated;

  if (
    nextFlow &&
    shouldRegenerateAutomationPreview({
      nextFlow,
      previousFlow: previous.flow,
      lastPreviewUpdate: lastUpdated?.toMillis() ?? null,
    })
  ) {
    await queuePreviewImageJob({ action: 'generate', automationId: previous.id });
  }
};

/**
 * After a delete: removes the automation's preview image from storage
 */
export const queueAutomationPreviewImageDeletion = async (deleted: AutomationDTO) => {
  const imageKey = deleted.metadata?.previewImages?.['1200x630']?.id;

  if (imageKey) {
    await queuePreviewImageJob({ action: 'delete', automationId: deleted.id, imageKey });
  }
};
