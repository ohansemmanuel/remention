import {
  rem,
  Menu,
  Group,
  Portal,
  Overlay,
  ActionIcon,
  useMantineTheme,
  getDefaultZIndex,
} from '@mantine/core';
import React, { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { IconPlus } from '@tabler/icons-react';

import { ChatTool, CHAT_TOOLS_CONFIG } from '@app/domains/Chat/Chat.constants/chatInputTools';

import { ChatSelectedTool } from './ChatSelectedTool';
import { ChatToolMenuItem } from './ChatToolMenuItem';

type Props = {
  selectedTools: ChatTool[];
  toggleTool: (tool: ChatTool) => void;
};

export const ChatInputTools = ({ selectedTools, toggleTool }: Props) => {
  const theme = useMantineTheme();
  const [menuOpened, setMenuOpened] = useState(false);

  return (
    <Group spacing={2} noWrap>
      {menuOpened && (
        <Portal>
          <Overlay
            fixed
            blur={3}
            opacity={0.5}
            zIndex={getDefaultZIndex('modal') + 1}
            gradient="linear-gradient(135deg, rgba(0, 0, 0, 0.2) 0%, rgba(0, 0, 0, 0.8) 100%)"
          />
        </Portal>
      )}

      <Menu
        withinPortal
        opened={menuOpened}
        onChange={setMenuOpened}
        transitionProps={{ duration: 500, transition: 'fade' }}
        styles={(t) => ({
          itemLabel: {
            fontSize: '1rem',
            fontWeight: 500,
          },
          dropdown: {
            border: 'none',
            background: 'transparent',
            zIndex: getDefaultZIndex('modal') + 2,
          },
          item: {
            marginBottom: rem(15),
            ':hover': {
              backgroundColor: t.colors.dark[8],
            },
          },
        })}
      >
        <Menu.Target>
          <ActionIcon>
            <IconPlus size={16} stroke={3} color={theme.colors.gray[6]} />
          </ActionIcon>
        </Menu.Target>

        <Menu.Dropdown>
          <AnimatePresence mode="wait">
            {menuOpened && (
              <>
                {CHAT_TOOLS_CONFIG.map((tool) => (
                  <ChatToolMenuItem tool={tool} key={tool.id} onClick={() => toggleTool(tool.id)} />
                ))}
              </>
            )}
          </AnimatePresence>
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
};
