import React from 'react';
import { Menu } from '@mantine/core';
import { useHover } from '@mantine/hooks';
import { AnimatePresence, motion } from 'framer-motion';

import { ToolConfig, TOOL_ANIMATION_CONFIG } from '@app/domains/Chat/Chat.constants/chatInputTools';

import { ChatToolPreview } from './ChatToolPreview';

type ChatToolMenuItemProps = {
  tool: ToolConfig;
  onClick: () => void;
};

export const ChatToolMenuItem = ({ tool, onClick }: ChatToolMenuItemProps) => {
  const { hovered, ref } = useHover();

  return (
    <motion.div
      {...TOOL_ANIMATION_CONFIG}
      animate={{
        ...TOOL_ANIMATION_CONFIG.animate,
        transition: {
          ...TOOL_ANIMATION_CONFIG.animate.transition,
          delay: tool.animationDelay,
        },
      }}
      exit={{
        ...TOOL_ANIMATION_CONFIG.exit,
        transition: {
          ...TOOL_ANIMATION_CONFIG.exit.transition,
          delay: tool.animationDelay,
        },
      }}
      style={{ position: 'relative' }}
      ref={ref}
    >
      <Menu.Item icon={tool.icon} onClick={onClick}>
        {tool.label}
      </Menu.Item>

      <AnimatePresence mode="wait">
        {hovered && <ChatToolPreview visual={tool.visual} description={tool.description} />}
      </AnimatePresence>
    </motion.div>
  );
};
