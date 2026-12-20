import Link from 'next/link';
import { useRouter } from 'next/router';
import { ArrowBackUp } from 'tabler-icons-react';
import { ActionIcon, Box, Tooltip } from '@mantine/core';

import { getDefaultEnv } from '@app/utils/getDefaultEnv';

/**
 * Back button to navigate to the previous page.
 * Automatically includes the right environment query parameter.
 */
export const Back = ({ href }: { href: string }) => {
  const router = useRouter();
  const env = getDefaultEnv(router);

  const getBackHref = () => {
    if (href.includes('?env=')) {
      return href;
    }

    return href.includes('?') ? `${href}&env=${env}` : `${href}?env=${env}`;
  };

  return (
    <Box
      sx={{
        width: 'max-content',
      }}
    >
      <Link
        href={getBackHref()}
        passHref
        style={{
          textDecoration: 'none',
        }}
      >
        <Tooltip label="Go back" color="dark" position="bottom">
          <ActionIcon
            px="sm"
            sx={(t) => ({
              opacity: 0.7,
              background: t.colors.dark[7],
              minWidth: 'max-content',
              ':hover': {
                opacity: 1,
              },
            })}
          >
            <ArrowBackUp size="20" />
          </ActionIcon>
        </Tooltip>
      </Link>
    </Box>
  );
};
