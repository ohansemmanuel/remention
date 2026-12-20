import { Position } from '@xyflow/react';
import { CSSProperties, forwardRef, ReactNode } from 'react';
import { Box, Flex, MantineColor, Text, keyframes } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { GentleFade } from '@app/ui-lib/components/GentleFade';

import { CustomHandle } from './CustomHandle';

type NodeContainerProps = {
  title: string;
  description: string;
  avatar: ReactNode;
  children: ReactNode;
  hovered: boolean;
  selected?: boolean;
  loading?: boolean;
  label?: string;
  avatarBgColor?: MantineColor;
  contentWidth?: number | string;
  minContentWidth?: number | string;
  leftHandleStyles?: CSSProperties;
  rightHandleStyles?: CSSProperties;
};

const shimmer = keyframes({
  to: { backgroundPositionX: '0%' },
});

export const NodeContainer = forwardRef<HTMLDivElement, NodeContainerProps>(
  (
    {
      title,
      label,
      avatar,
      hovered,
      loading,
      children,
      description,
      selected = false,
      leftHandleStyles,
      rightHandleStyles,
      contentWidth = 450,
      minContentWidth = null,
      avatarBgColor = 'dark',
    },
    ref
  ) => {
    return (
      <Box ref={ref} pos="relative">
        <CustomHandle
          type="target"
          parentHovered={hovered}
          position={Position.Left}
          style={{
            left: 22,
            ...leftHandleStyles,
          }}
        />

        <CustomHandle
          type="source"
          parentHovered={hovered}
          position={Position.Right}
          style={{
            right: 22,
            ...rightHandleStyles,
          }}
        />

        <GentleFade>
          {label && (
            <Text
              mb={4}
              size="sm"
              truncate
              color="dimmed"
              style={{
                cursor: 'text',
              }}
              className="nowheel nodrag"
            >
              {label.toUpperCase()}
            </Text>
          )}

          <Item
            p={1}
            maw={contentWidth}
            active={hovered || selected}
            {...(selected && {
              bg: 'dark.5',
            })}
            {...(minContentWidth && { miw: minContentWidth })}
          >
            <Item.Avatar
              size={40}
              color="dark.9"
              sx={{
                ...(hovered && {
                  backgroundColor: avatarBgColor,
                }),
              }}
            >
              {avatar}
            </Item.Avatar>
            <Item.Content>
              <Item.Title>{title}</Item.Title>
              <Item.Description>{description}</Item.Description>
            </Item.Content>
          </Item>

          <Flex
            py="xs"
            px="lg"
            mx="auto"
            sx={(t) => ({
              maxWidth: '90%',
              color: 'white',
              borderTopLeftRadius: 0,
              alignItems: 'flex-start',
              borderTopRightRadius: 0,
              borderBottomLeftRadius: t.radius.xl,
              borderBottomRightRadius: t.radius.xl,
              border: `1px solid ${t.colors.dark[7]}`,
              boxShadow: selected ? t.shadows.xl : t.shadows.lg,
              ...(loading
                ? {
                    // Adds a shimmer effect to the node via bgColor, bgPositionX and bgSize
                    background: `linear-gradient(-45deg, ${t.colors.dark[8]} 40%, ${t.colors.dark[7]} 50%, ${t.colors.dark[8]} 60%) 100% / 300%`,
                    animation: `${shimmer} 1s infinite linear`,
                  }
                : {
                    background: hovered ? t.colors.dark[9] : t.colors.dark[8],
                  }),
            })}
          >
            <Box w="100%">{children}</Box>
          </Flex>
        </GentleFade>
      </Box>
    );
  }
);
