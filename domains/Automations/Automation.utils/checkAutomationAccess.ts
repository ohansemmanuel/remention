import { UserId } from '@app/domains/User/User.types/UserId';
import { checkResourceAccess } from '@app/utils/checkResourceAccess';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

type CheckAutomationAccessParams = {
  userId: UserId;
  /** The automation ID from the route (`req.query.id`) */
  automationId: string | string[] | undefined;
  projectId?: string;
  workspaceId?: string;
};

type CheckAutomationAccessResult =
  | { type: 'success'; automation: Automation }
  | { type: 'not_found' }
  | { type: 'forbidden' };

/**
 * Loads the automation and checks the signed-in user can access its project.
 * A missing or malformed ID counts as not found.
 */
export const checkAutomationAccess = async ({
  userId,
  automationId,
  projectId,
  workspaceId,
}: CheckAutomationAccessParams): Promise<CheckAutomationAccessResult> => {
  if (!automationId || typeof automationId !== 'string') {
    return { type: 'not_found' };
  }

  const result = await AutomationService.getAutomationById(automationId as AutomationId);

  if (result.type === 'automation_not_found') {
    return { type: 'not_found' };
  }

  const access = await checkResourceAccess({
    userId,
    projectId,
    workspaceId,
    resource: result.data,
  });

  if (access.type !== 'success') {
    return access;
  }

  return { type: 'success', automation: result.data };
};
