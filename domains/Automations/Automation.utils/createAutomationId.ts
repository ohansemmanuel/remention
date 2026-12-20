import { getCustomNanoId } from '@app/utils/getCustomNanoId';
import { AutomationId } from '../Automation.types/AutomationId';

export const createAutomationId = (): AutomationId => {
  return `auto_${getCustomNanoId(22)}` as AutomationId;
};
