import React from 'react';
import { Button, ButtonProps } from '@mantine/core';
import { ExternalLink as ExternalLinkIcon, ArrowDown } from 'tabler-icons-react';

export const ExternalLink = ({
  href,
  children,
  download = false,
  ...rest
}: React.PropsWithChildren<{ href: string; download?: boolean } & ButtonProps>) => (
  <Button
    component="a"
    href={href}
    size="sm"
    target="_blank"
    rel="noreferrer noopener"
    variant="subtle"
    rightIcon={download ? <ArrowDown size={14} /> : <ExternalLinkIcon size="14" />}
    px={0}
    py={0}
    sx={(t) => ({
      color: t.colors[t.primaryColor][6],
      '&:hover': {
        textDecoration: 'underline',
        background: 'transparent',
      },
    })}
    download={download}
    {...rest}
  >
    {children}
  </Button>
);
