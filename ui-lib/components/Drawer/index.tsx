import { Flex } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconX, IconArrowBack } from '@tabler/icons-react';
import { ActionIcon, DrawerProps, Drawer as MantineDrawer, Stack, Tooltip } from '@mantine/core';

type DrawerComponentProps = DrawerProps & {
  nested?: boolean;
  onCloseAll?: () => void;
};

export const Drawer = ({
  children,
  nested = false,
  onCloseAll,
  ...props
}: DrawerComponentProps) => {
  const largeScreen = useMediaQuery('(min-width: 100em)');

  return (
    <MantineDrawer
      title=""
      position="right"
      styles={(t) => ({
        header: {
          padding: t.spacing.md,
          background: t.colors.dark[8],
        },
        title: {
          fontWeight: 700,
          lineHeight: 1.5,
          color: t.colors.gray[2],
          fontSize: t.fontSizes.lg,
        },
        close: {
          width: '27px',
          height: '27px',
          '& > svg': {
            width: '27px !important',
            height: '27px !important',
            color: t.colors.pink[6],
          },
          '&:hover': {
            '& > svg': {
              color: t.colors.pink[4],
            },
          },
        },
        inner: {
          padding: `8px 8px 8px 0`,
        },
        content: {
          borderRadius: '20px !important',
          background: t.colors.dark[8],
        },
        body: {
          height: 'calc(100% - 70px)', // substract header height
        },
      })}
      transitionProps={{
        duration: 300,
        timingFunction: 'ease-in-out',
        transition: 'pop-bottom-left',
      }}
      {...(nested && {
        overlayProps: { opacity: 0 }, // There's already an overlay when the drawer is nested
        withCloseButton: false,
      })}
      size={largeScreen ? 'lg' : 'md'}
      {...props}
    >
      {!nested ? (
        children
      ) : (
        <Stack spacing="xs">
          <Flex gap="xs" align="center">
            <Tooltip label="Go back" color="dark.7" position="right" withArrow>
              <ActionIcon onClick={props.onClose} color="pink">
                <IconArrowBack size={20} />
              </ActionIcon>
            </Tooltip>
            {onCloseAll && (
              <Tooltip label="Close all" color="dark.7" position="right" withArrow>
                <ActionIcon onClick={onCloseAll} color="pink" ml="auto">
                  <IconX size={20} />
                </ActionIcon>
              </Tooltip>
            )}
          </Flex>
          {children}
        </Stack>
      )}
    </MantineDrawer>
  );
};
