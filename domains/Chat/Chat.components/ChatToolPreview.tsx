import React from 'react';
import { motion } from 'framer-motion';
import { Stack, Text, rem, Box, getDefaultZIndex } from '@mantine/core';

import { TOOL_PREVIEW_ANIMATION_CONFIG } from '@app/domains/Chat/Chat.constants/chatInputTools';

type ChatToolPreviewProps = {
  visual: React.ReactNode;
  description: string | React.ReactNode;
};

export const ChatToolPreview = ({ description, visual }: ChatToolPreviewProps) => {
  return (
    <motion.div
      {...TOOL_PREVIEW_ANIMATION_CONFIG}
      style={{
        top: 0,
        left: '100%',
        position: 'absolute',
        marginLeft: rem(12),
        zIndex: getDefaultZIndex('modal') + 3,
      }}
    >
      <Box
        sx={(t) => ({
          width: rem(150),
          padding: rem(4),
          borderRadius: rem(8),
          backgroundColor: t.colors.dark[8],
          border: `1px solid ${t.colors.dark[6]}`,
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
        })}
      >
        <Stack spacing={8} align="center">
          <Box
            py="sm"
            px="xs"
            sx={{
              width: '100%',
              display: 'flex',
              background: 'black',
              borderRadius: rem(8),
              position: 'relative',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {visual}
          </Box>

          <Text size="xs" align="center" sx={{ lineHeight: 1.4 }} p={2}>
            {description}
          </Text>
        </Stack>
      </Box>
    </motion.div>
  );
};
