import { assertNever } from '@app/utils/assertNever';
import { Box, Flex, Tooltip } from '@mantine/core';
import { AnimatePresence, motion } from 'framer-motion';
import { IconStar, IconTrendingDown } from '@tabler/icons-react';

export const MentionBadgeRating = ({
  rating,
  active = true,
}: {
  rating: 'high' | 'medium' | 'low';
  active?: boolean;
}) => {
  const containerVariants = {
    active: {
      transition: {
        delayChildren: 0.02,
        staggerChildren: 0.08,
      },
    },
    inactive: {},
  };

  const childVariants = {
    active: {
      scale: [1, 1.15, 1],
      y: [0, -2, 0],
      transition: {
        duration: 0.45,
        times: [0, 0.6, 1],
        ease: 'easeOut',
      },
    },
    inactive: {
      scale: 1,
      y: 0,
      transition: {
        duration: 0.2,
        ease: 'easeIn',
      },
    },
  };

  const fillVariants = {
    active: {
      opacity: 1,
      scale: [0.85, 1.15, 1],
      y: [1, -2, 0],
      transition: {
        duration: 0.4,
        times: [0, 0.6, 1],
        ease: 'easeOut',
      },
    },
    inactive: {
      opacity: 0,
      scale: 0.75,
      y: 2,
      transition: {
        duration: 0.25,
        ease: 'easeIn',
      },
    },
    exit: {
      opacity: [1, 0.6, 0],
      scale: [1, 0.9, 0.75],
      y: [0, 1, 2],
      transition: {
        duration: 0.35,
        times: [0, 0.5, 1],
        ease: 'easeIn',
      },
    },
  };

  const outlineVariants = {
    active: {
      opacity: 0,
      transition: { duration: 0.15, ease: 'easeOut' },
    },
    inactive: {
      opacity: 1,
      transition: { duration: 0.15, ease: 'easeIn' },
    },
    exit: {
      opacity: 0,
      transition: { duration: 0.15, ease: 'easeIn' },
    },
  };

  const Star = ({ size }: { size: number }) => (
    <Box h={size} w={size} pos="relative">
      <AnimatePresence initial={false} mode="wait">
        {active ? (
          <motion.span
            key="filled"
            animate="active"
            exit="exit"
            initial="inactive"
            style={{
              alignItems: 'center',
              display: 'inline-flex',
              inset: 0,
              justifyContent: 'center',
              position: 'absolute',
            }}
            variants={fillVariants}
          >
            <IconStar size={size} stroke="none" fill="currentColor" />
          </motion.span>
        ) : (
          <motion.span
            key="outline"
            animate="inactive"
            exit="exit"
            initial="active"
            style={{
              alignItems: 'center',
              display: 'inline-flex',
              inset: 0,
              justifyContent: 'center',
              position: 'absolute',
            }}
            variants={outlineVariants}
          >
            <IconStar opacity={0.5} size={size} fill="none" />
          </motion.span>
        )}
      </AnimatePresence>
    </Box>
  );

  switch (rating) {
    case 'high':
      return (
        <Tooltip color="dark.7" label="High relevance">
          <motion.div
            animate={active ? 'active' : 'inactive'}
            initial="inactive"
            style={{ display: 'flex' }}
            variants={containerVariants}
          >
            <Flex align="center" justify="center">
              <motion.div variants={childVariants}>
                <Star size={12} />
              </motion.div>
              <motion.div variants={childVariants}>
                <Star size={13} />
              </motion.div>
              <motion.div variants={childVariants}>
                <Star size={14} />
              </motion.div>
            </Flex>
          </motion.div>
        </Tooltip>
      );

    case 'medium':
      return (
        <Tooltip color="dark.7" label="Medium relevance">
          <motion.div
            animate={active ? 'active' : 'inactive'}
            initial="inactive"
            variants={containerVariants}
          >
            <motion.div variants={childVariants}>
              <Star size={14} />
            </motion.div>
          </motion.div>
        </Tooltip>
      );

    case 'low':
      return (
        <Tooltip color="dark.7" label="Low relevance">
          <IconTrendingDown size={14} opacity={active ? 1 : 0.5} />
        </Tooltip>
      );

    default:
      return assertNever(rating);
  }
};
