import { WorkflowContext } from '@upstash/workflow';
import { getAppUrl } from '@app/constants/app';
import { assertNever } from '@app/utils/assertNever';
import { createWorkflow } from '@upstash/workflow/nextjs';
import { getInternalRequestHeaders } from '@app/utils/internalRequest';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

import { notificationPayloadSchema } from './types';

const notificationWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload data
   */
  const validatedPayload = await context.run('Validate payload data', async () => {
    console.log('Validating notification workflow payload', {
      payload: context.requestPayload,
    });

    const validationResult = notificationPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      console.error('Invalid notification workflow payload', {
        errors: validationResult.error.issues,
        data: context.requestPayload,
      });

      return {
        errors: validationResult.error.issues,
        data: context.requestPayload,
      };
    }

    const payload = validationResult.data;

    return {
      data: payload,
      errors: null,
    };
  });

  if (validatedPayload.errors) {
    console.error('Payload validation failed, cancelling workflow');
    await context.cancel();
    return;
  }

  const { platform, automationId, data } = validatedPayload.data;

  /**
   * Step 2: Send notification
   */
  await context.call('send-notification', {
    url: getNotificationEndpoint(platform),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getInternalRequestHeaders(),
    },
    body: {
      ...data,
      __triggered__from__workflow__: true,
    },
    flowControl: {
      rate: 10,
      period: '5m',
      key: `send-notification-${automationId}`,
    },
  });
};

function getNotificationEndpoint(platform: SupportedMessagingIntegrationProvider): string {
  const baseUrl = getAppUrl();

  switch (platform) {
    case 'slack':
      return `${baseUrl}/api/social/slack/post`;

    case 'discord':
      return `${baseUrl}/api/social/discord/post`;

    default:
      return assertNever(platform);
  }
}

export const notificationWorkflow = createWorkflow(notificationWorkflowHandler);
