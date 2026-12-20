import { Alert, Text } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';

import { APP_NAME } from '@app/constants/app';

/**
 * Shown on legal pages so self-hosted operators remember to adapt the template texts.
 */
export const LegalTemplateNotice = () => (
  <Alert
    color="yellow"
    variant="outline"
    title="Template notice"
    icon={<IconInfoCircle size={18} />}
  >
    <Text size="sm">
      This page is a template shipped with the open-source {APP_NAME} codebase. The operator of this
      instance is responsible for reviewing and replacing it with terms that apply to their own
      service, organisation and jurisdiction.
    </Text>
  </Alert>
);
