import { useHover } from '@mantine/hooks';
import {
  rem,
  Box,
  Text,
  Stack,
  Group,
  Switch,
  Tooltip,
  Checkbox,
  BoxProps,
  ThemeIcon,
  Skeleton,
  TextProps,
  ThemeIconProps,
  useMantineTheme,
} from '@mantine/core';
import { MotionProps } from 'framer-motion';
import { ChevronUpRight } from 'tabler-icons-react';
import { assertNever } from '@app/utils/assertNever';
import React, { PropsWithChildren, useContext } from 'react';

import { MotionBox } from './MotionBox';
import { MotionUnstyledButton } from './MotionUnstyledButton';

type Props = PropsWithChildren<
  BoxProps &
    MotionProps &
    Partial<{
      transparent: boolean;
    }> &
    (
      | {
          variant?: 'default';
          actionLabel?: string;
          actionLabelColor?: string;
          actionLabelColorUnit?: number;
          active?: boolean;
          onClick?: () => any;
          noChevron?: boolean;
        }
      | {
          variant: 'checkbox';
          checked: boolean;
          active?: boolean;
          onClick: (props: any) => any;
        }
      | {
          variant: 'switch';
          checked: boolean;
          active?: boolean;
          onClick: (props: any) => any;
        }
    )
>;

const ItemContext = React.createContext<Props>({});

export const Item = (props: Props) => {
  const theme = useMantineTheme();
  const { hovered, ref } = useHover();

  const getOuterContainerBgColor = () => {
    if (props.transparent) {
      return 'transparent';
    }

    return theme.colors.dark[7];
  };

  const getInnerContainerBgColor = () => {
    if (props.transparent) {
      return hovered || props.active ? theme.colors.dark[8] : 'transparent';
    }

    return hovered || props.active ? theme.colors.dark[9] : theme.colors.dark[8];
  };

  const BaseItem = (
    <MotionBox
      ref={ref}
      p={rem(2)}
      my={rem(2)}
      {...props}
      sx={(t) => ({
        borderRadius: t.radius.xl,
        backgroundColor: getOuterContainerBgColor(),
      })}
    >
      <Box
        p={rem(12)}
        sx={(t) => ({
          borderRadius: t.radius.xl,
          backgroundColor: getInnerContainerBgColor(),
        })}
        display="flex"
      >
        <ItemContext.Provider value={props}>{props.children}</ItemContext.Provider>
      </Box>
    </MotionBox>
  );

  switch (props.variant) {
    case undefined:
    case 'default':
      return props.onClick ? (
        <MotionUnstyledButton
          whileTap={{
            scale: 0.98,
          }}
          w="100%"
        >
          {BaseItem}
        </MotionUnstyledButton>
      ) : (
        BaseItem
      );

    case 'checkbox':
    case 'switch':
      return (
        <MotionUnstyledButton
          whileTap={{
            scale: 0.98,
          }}
          w="100%"
        >
          {BaseItem}
        </MotionUnstyledButton>
      );

    default:
      return assertNever(props);
  }
};

const Side = ({ children, ...restProps }: { children: React.ReactNode } & BoxProps) => (
  <Stack spacing={rem(1)} align="end" {...restProps}>
    {children}
  </Stack>
);

const Value = ({
  children,
  truncate,
  variant = 'primary',
  ...restProps
}: PropsWithChildren<{ variant?: 'secondary' | 'primary'; truncate?: boolean } & TextProps>) => {
  const content = (
    <Text
      size="sm"
      truncate={truncate}
      color={variant === 'secondary' ? 'dimmed' : undefined}
      sx={{
        textAlign: 'right',
      }}
      {...restProps}
    >
      {children}
    </Text>
  );

  if (truncate) {
    return (
      <Box maw={200}>
        <Tooltip label={children} multiline withinPortal color="dark">
          {content}
        </Tooltip>
      </Box>
    );
  }

  return content;
};

const Content = ({ children }: { children: React.ReactNode }) => {
  const globalProps = useContext(ItemContext);

  switch (globalProps.variant) {
    case undefined:
    case 'default':
      return (
        <Stack
          spacing={rem(1)}
          sx={{
            // seems to occasionally have specificity issues on load. Hence !important
            flex: '1 1 0 !important',
          }}
        >
          {globalProps.onClick ? (
            <Group>
              <Box
                sx={{
                  // seems to occasionally have specificity issues on load. Hence !important
                  flex: '1 1 0 !important',
                }}
              >
                {children}
              </Box>

              <Group spacing="xs">
                {globalProps.actionLabel && (
                  <Text
                    size="sm"
                    sx={(t) => ({
                      fontWeight: 500,
                      color:
                        t.colors[globalProps.actionLabelColor || 'pink'][
                          globalProps.actionLabelColorUnit || 6
                        ],
                    })}
                  >
                    {globalProps.actionLabel}
                  </Text>
                )}

                {!globalProps.noChevron && (
                  <ChevronUpRight
                    size={26}
                    color="grey"
                    style={{
                      transform: 'rotate(45deg)',
                    }}
                  />
                )}
              </Group>
            </Group>
          ) : (
            children
          )}
        </Stack>
      );

    case 'checkbox':
      return (
        <Stack
          spacing={rem(1)}
          sx={{
            flex: '1 1 0',
          }}
        >
          <Group>
            <Box
              sx={{
                flex: '1 1 0',
              }}
            >
              {children}
            </Box>

            <Group spacing="xs">
              <Checkbox checked={globalProps.checked} onChange={(e) => globalProps.onClick(e)} />
            </Group>
          </Group>
        </Stack>
      );

    case 'switch':
      return (
        <Stack
          spacing={rem(1)}
          sx={{
            flex: '1 1 0',
          }}
        >
          <Group>
            <Box
              sx={{
                flex: '1 1 0',
              }}
            >
              {children}
            </Box>

            <Group spacing="xs">
              <Switch checked={globalProps.checked} onChange={(e) => globalProps.onClick(e)} />
            </Group>
          </Group>
        </Stack>
      );

    default:
      return assertNever(globalProps);
  }
};

const Title = ({
  truncate,
  children,
  truncateSize = 200,
  ...restProps
}: PropsWithChildren<{ truncate?: boolean; truncateSize?: number } & TextProps>) =>
  truncate ? (
    <Box maw={truncateSize || 200}>
      <Text size="md" fw={500} truncate {...restProps}>
        {children}
      </Text>
    </Box>
  ) : (
    <Text size="md" fw={500} {...restProps}>
      {children}
    </Text>
  );

const Description = ({
  truncate,
  children,
  ...restProps
}: PropsWithChildren<{ truncate?: boolean } & TextProps>) => {
  if (!children) return null;

  return (
    <Text size="sm" color="dimmed" {...(truncate ? { lineClamp: 3 } : {})} {...restProps}>
      {children}
    </Text>
  );
};

const Avatar = ({ children, ...restProps }: PropsWithChildren<ThemeIconProps>) => {
  const t = useMantineTheme();

  return (
    <Box
      mr={7}
      mt={rem(4)}
      sx={{
        alignSelf: 'flex-start',
      }}
    >
      <ThemeIcon size="xl" color={t.colors.dark[6]} radius="50%" {...restProps}>
        {children}
      </ThemeIcon>
    </Box>
  );
};

const Loading = () => (
  <Item>
    <Item.Avatar>
      <Skeleton height={40} circle />
    </Item.Avatar>
    <Item.Content>
      <Item.Title mt={rem(4)}>
        <Skeleton height={14} width="60%" />
      </Item.Title>
      <Item.Description>
        <Skeleton height={14} mt={6} width="80%" />
      </Item.Description>
    </Item.Content>
    <Item.Side>
      <Item.Value>
        <Skeleton height={16} width={60} />
      </Item.Value>
    </Item.Side>
  </Item>
);

Item.Side = Side;
Item.Title = Title;
Item.Value = Value;
Item.Avatar = Avatar;
Item.Content = Content;
Item.Loading = Loading;
Item.Description = Description;
