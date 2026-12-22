import { Alert, Code } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';

type Props = {
  keywords: Keyword[] | undefined;
};

/**
 * Shown while the AI provider rejects the API key: mentions are found but can't be
 * rated, so none are saved. The workflow sets `aiProviderErrorStatus` on the keyword
 */
export const AiProviderErrorAlert = ({ keywords }: Props) => {
  const statusCode = keywords?.find(
    (keyword) => keyword.aiProviderErrorStatus
  )?.aiProviderErrorStatus;

  if (!statusCode) {
    return null;
  }

  return (
    <Alert
      color="red"
      title="Mentions can't be rated right now"
      icon={<IconAlertTriangle size={20} />}
    >
      The AI provider rejected the API key ({statusCode}), so new mentions aren&apos;t saved.
      Whoever runs this instance should check <Code>GEMINI_API_KEY</Code>. Rating resumes on the
      next scheduled fetch once the key works.
    </Alert>
  );
};
