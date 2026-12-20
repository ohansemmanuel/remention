import { AutomationDTO, AutomationTemplate } from './AutomationDTO';

export type Automation = Omit<AutomationDTO, 'createdAt' | 'updatedAt' | 'metadata'> & {
  createdAt: number;
  updatedAt: number;
  metadata: null | {
    previewImages?: {
      '1200x630': {
        id: string;
        url: string;
        lastUpdated?: number | null;
      };
    } | null;
    template?: AutomationTemplate | null;
  };
};
