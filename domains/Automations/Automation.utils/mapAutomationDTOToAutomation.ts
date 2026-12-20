import { Automation } from '../Automation.types/Automation';
import { AutomationDTO } from '../Automation.types/AutomationDTO';

export const mapAutomationDTOToAutomation = (dto: AutomationDTO): Automation => {
  return {
    ...dto,
    createdAt: dto.createdAt.toMillis(),
    updatedAt: dto.updatedAt.toMillis(),
    metadata: dto.metadata
      ? {
          ...dto.metadata,
          previewImages: dto.metadata.previewImages
            ? {
                '1200x630': {
                  ...dto.metadata.previewImages['1200x630'],
                  lastUpdated:
                    dto.metadata.previewImages['1200x630'].lastUpdated?.toMillis() ?? null,
                },
              }
            : null,
        }
      : null,
  };
};
