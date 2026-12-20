import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { AutomationPreviewImageService } from '@app/domains/Automations/Automation.service/AutomationPreviewImageService';

import { automationPreviewImageJobSchema } from './types';
import { validateJobPayload } from './validateJobPayload';

/**
 * Generates or deletes an automation's preview image (optional `automationPreviewImages`
 * feature). Enqueued by `AutomationService` when an automation is created, its flow
 * changes or it is deleted.
 */
export const automationPreviewImageJob = createWorkflow(
  async (context: WorkflowContext<unknown>) => {
    const payload = await validateJobPayload(
      'automation-preview-image',
      automationPreviewImageJobSchema,
      context.requestPayload
    );

    if (!payload) {
      return;
    }

    const { action, automationId, imageKey } = payload;

    if (action === 'generate') {
      await context.run('Generate preview image', async () => {
        const result = await AutomationPreviewImageService.generate(automationId);
        return { type: result.type };
      });

      return;
    }

    if (imageKey) {
      await context.run('Delete preview image', () =>
        AutomationPreviewImageService.delete(automationId, imageKey)
      );
    }
  }
);
