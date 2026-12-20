import {
  Modal,
  Box,
  Text,
  rem,
  Group,
  Tooltip,
  BoxProps,
  TextProps,
  MantineNumberSize,
} from '@mantine/core';
import { titleCase } from 'title-case';
import React, { PropsWithChildren } from 'react';
import { IconArrowBack } from '@tabler/icons-react';
import { ModalRootProps } from '@mantine/core/lib/Modal/ModalRoot/ModalRoot';

type Props = {
  children?: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  fullScreen?: boolean;
  bg?: string;
  size?: MantineNumberSize;
};

export const Popup = ({
  bg,
  isOpen,
  onClose,
  children,
  size = 'md',
  fullScreen = false,
  ...restProps
}: Props & Omit<ModalRootProps, 'opened'>) => (
  <Modal.Root
    centered
    size={size}
    radius="lg"
    shadow="xl"
    opened={isOpen}
    onClose={onClose}
    fullScreen={fullScreen}
    {...restProps}
  >
    <Modal.Overlay opacity={0.8} blur={2} />
    <Modal.Content
      pos="relative"
      sx={(t) => ({
        background: bg ?? t.colors.dark[8],
      })}
    >
      <Box
        {...(!fullScreen && {
          px: 'lg',
        })}
      >
        {children}
      </Box>
    </Modal.Content>
  </Modal.Root>
);

const Header = ({
  children,
  onBack,
  withoutFormatting = false,
  ...restProps
}: {
  children: string;
  onBack?: () => void;
  withoutFormatting?: boolean;
} & TextProps) => (
  <Modal.Header
    pb="xs"
    sx={{
      paddingLeft: 0,
      background: 'transparent',
    }}
  >
    <Group spacing="sm" align="center" sx={{ flex: 1 }}>
      {onBack && (
        <Tooltip label="Go back" position="right" color="dark">
          <Modal.CloseButton onClick={onBack} color="gray" size="md" sx={{ marginRight: 'auto' }}>
            <IconArrowBack size={20} />
          </Modal.CloseButton>
        </Tooltip>
      )}

      <Modal.Title sx={{ flex: 1 }}>
        {restProps.truncate ? (
          <Box maw={300}>
            <Tooltip label={children} multiline withinPortal color="dark" position="bottom">
              <Text size={rem(22)} weight={500} color="white" truncate {...restProps}>
                {withoutFormatting ? children : titleCase(children)}
              </Text>
            </Tooltip>
          </Box>
        ) : (
          <Text size={rem(22)} weight={500} color="white" {...restProps}>
            {withoutFormatting ? children : titleCase(children)}
          </Text>
        )}
      </Modal.Title>

      <Modal.CloseButton
        size="md"
        sx={{
          opacity: 0.5,
          ':hover': {
            opacity: 1,
          },
        }}
      />
    </Group>
  </Modal.Header>
);

const Description = ({ children, ...restProps }: { children: React.ReactNode } & TextProps) => (
  <Text size="sm" color="dimmed" {...restProps}>
    {children}
  </Text>
);

const Body = ({ children, ...restProps }: PropsWithChildren<BoxProps>) => (
  <Box pt="xs" pb="xl" {...restProps}>
    {children}
  </Box>
);

Popup.Header = Header;
Popup.Body = Body;
Popup.Description = Description;
Popup.CloseButton = Modal.CloseButton;
