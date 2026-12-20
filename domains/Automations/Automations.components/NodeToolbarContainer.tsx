import { useHover } from '@mantine/hooks';
import React, { PropsWithChildren } from 'react';
import { NodeToolbar, Position } from '@xyflow/react';
import { Box, Center, Group, Transition } from '@mantine/core';

type Props = {
  show: boolean;
  selected: boolean;
  offset?: number;
  position?: Position;
  nodeId?: string | string[];
  align?: 'start' | 'center' | 'end';
};

export const NodeToolbarContainer = ({
  show,
  selected,
  children,
  nodeId,
  offset = 0,
  align = 'center',
  position = Position.Top,
}: PropsWithChildren<Props>) => {
  const { hovered, ref } = useHover();

  return (
    <NodeToolbar nodeId={nodeId} align={align} offset={offset} isVisible position={position}>
      <Center ref={ref} pb="sm" w="100%">
        <Transition
          duration={200}
          exitDuration={200}
          transition="slide-up"
          mounted={show || hovered}
        >
          {(styles) => (
            <Box
              style={{
                ...styles,
              }}
            >
              <Group
                p={2}
                spacing={4}
                sx={(theme) => ({
                  maxWidth: '100%',
                  opacity: selected ? 1 : 0.5,
                  borderRadius: theme.radius.xl,
                  backgroundColor: theme.colors.dark[8],
                  border: `1px solid ${theme.colors.dark[6]}`,
                  ':hover': {
                    opacity: 1,
                  },
                })}
              >
                {children}
              </Group>
            </Box>
          )}
        </Transition>
      </Center>
    </NodeToolbar>
  );
};
