import { useMemo, useState, useEffect, useRef } from 'react';
import { useQuery } from 'react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Box,
  Text,
  Stack,
  Button,
  Anchor,
  HoverCard,
  RingProgress,
  useMantineTheme,
  rem,
} from '@mantine/core';
import { IconCoins, IconSparkles, IconTrendingUp, IconAlertTriangle } from '@tabler/icons-react';

import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import {
  getCreditBalance,
  getCreditBalanceQueryKey,
  CreditBalanceData,
} from '@app/domains/Credits/Credits.api/getCreditBalance';

import { MotionBox } from '../MotionBox';

type CreditHealth = 'healthy' | 'warning' | 'critical' | 'exhausted';

type Props = {
  workspace: Workspace;
  onPurchaseClick?: () => void;
  onViewDetailsClick?: () => void;
  onSaveTipsClick?: () => void;
};

type MantineTheme = ReturnType<typeof useMantineTheme>;

const MotionRingProgress = motion(RingProgress);

const getHealthColor = (health: CreditHealth, theme: MantineTheme): string => {
  switch (health) {
    case 'healthy':
      return theme.colors.teal[5];
    case 'warning':
      return theme.colors.yellow[5];
    case 'critical':
      return theme.colors.orange[5];
    case 'exhausted':
      return theme.colors.red[5];
    default:
      return theme.colors.teal[5];
  }
};

const getStatusConfig = (health: CreditHealth, theme: MantineTheme) => {
  switch (health) {
    case 'healthy':
      return {
        icon: IconTrendingUp,
        message: 'Looking good',
        color: theme.colors.teal[5],
        bgColor: theme.fn.rgba(theme.colors.teal[5], 0.08),
      };
    case 'warning':
      return {
        icon: IconCoins,
        message: 'Running low',
        color: theme.colors.yellow[5],
        bgColor: theme.fn.rgba(theme.colors.yellow[5], 0.08),
      };
    case 'critical':
      return {
        icon: IconAlertTriangle,
        message: 'Almost out',
        color: theme.colors.orange[5],
        bgColor: theme.fn.rgba(theme.colors.orange[5], 0.08),
      };
    case 'exhausted':
    default:
      return {
        icon: IconAlertTriangle,
        message: 'No credits left',
        color: theme.colors.red[5],
        bgColor: theme.fn.rgba(theme.colors.red[5], 0.1),
      };
  }
};

/**
 * Determine credit health based on TOTAL remaining credits, not just monthly usage.
 */
const getHealthFromBalance = (balanceData: CreditBalanceData): CreditHealth => {
  const { total, included } = balanceData;

  // Handle zero, undefined, null, or negative values
  if (!total || total <= 0) return 'exhausted';

  const criticalThreshold = Math.max(included.limit * 0.05, 25);
  const warningThreshold = Math.max(included.limit * 0.15, 75);

  if (total <= criticalThreshold) return 'critical';
  if (total <= warningThreshold) return 'warning';
  return 'healthy';
};

// Smooth number animation
const AnimatedNumber = ({ value }: { value: number }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const previousValue = useRef(value);

  useEffect(() => {
    const startValue = previousValue.current;
    const endValue = value;
    const duration = 500;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - (1 - progress) ** 3;
      const current = Math.round(startValue + (endValue - startValue) * easeOut);

      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
    previousValue.current = value;
  }, [value]);

  return <>{displayValue.toLocaleString()}</>;
};

// Dropdown content item animation variants
const itemVariants = {
  hidden: { opacity: 0, y: 8, filter: 'blur(4px)' },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      delay: i * 0.06,
      duration: 0.3,
      ease: [0.25, 0.46, 0.45, 0.94],
    },
  }),
};

export const CreditRingIndicator = ({
  workspace,
  onPurchaseClick,
  onViewDetailsClick,
  onSaveTipsClick,
}: Props) => {
  const theme = useMantineTheme();
  const [isOpen, setIsOpen] = useState(false);

  const { data: balanceData, isLoading } = useQuery<CreditBalanceData>(
    getCreditBalanceQueryKey([workspace?.id!]),
    () => getCreditBalance(workspace?.id!),
    {
      enabled: !!workspace?.id,
      refetchInterval: 60000,
      refetchOnWindowFocus: true,
      staleTime: 0, // Always refetch on window focus to catch credit purchases
    }
  );

  const { health, ringValue, ringColor, statusConfig } = useMemo(() => {
    if (!balanceData) {
      return {
        health: 'healthy' as CreditHealth,
        ringValue: 0,
        ringColor: theme.colors.dark[5],
        statusConfig: getStatusConfig('healthy', theme),
      };
    }

    const creditHealth = getHealthFromBalance(balanceData);
    const color = getHealthColor(creditHealth, theme);
    const config = getStatusConfig(creditHealth, theme);

    const totalPossible =
      balanceData.included.limit + balanceData.purchased.balance + balanceData.bonus.balance;

    const remainingPercentage =
      totalPossible > 0 ? Math.min(100, (balanceData.total / totalPossible) * 100) : 0;

    return {
      health: creditHealth,
      ringValue: remainingPercentage,
      ringColor: color,
      statusConfig: config,
    };
  }, [balanceData, theme]);

  if (isLoading || !balanceData) {
    return (
      <MotionBox
        initial={{ opacity: 0 }}
        animate={{ opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        sx={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          background: theme.colors.dark[7],
        }}
      />
    );
  }

  const StatusIcon = statusConfig.icon;

  return (
    <HoverCard
      width={200}
      shadow="xl"
      radius="lg"
      position="right"
      withArrow
      arrowSize={10}
      openDelay={50}
      closeDelay={120}
      onOpen={() => setIsOpen(true)}
      onClose={() => setIsOpen(false)}
    >
      <HoverCard.Target>
        <MotionBox
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.95 }}
          sx={{
            cursor: 'pointer',
            position: 'relative',
          }}
        >
          {/* Glow effect - only show when not healthy */}
          <AnimatePresence mode="sync">
            {health !== 'healthy' && (
              <MotionBox
                key={health}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: [0.3, 0.5, 0.3], scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                sx={{
                  position: 'absolute',
                  inset: -6,
                  borderRadius: '50%',
                  background: ringColor,
                  filter: 'blur(8px)',
                  zIndex: 0,
                }}
              />
            )}
          </AnimatePresence>

          <MotionRingProgress
            size={40}
            thickness={3}
            roundCaps
            sections={[{ value: ringValue, color: ringColor }]}
            sx={{
              position: 'relative',
              zIndex: 1,
            }}
            label={
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconCoins size={16} style={{ color: ringColor }} />
              </Box>
            }
          />
        </MotionBox>
      </HoverCard.Target>

      <HoverCard.Dropdown
        sx={{
          background: theme.colors.dark[8],
          padding: theme.spacing.md,
          overflow: 'hidden',
          border: 0,
          boxShadow: 'none',
        }}
      >
        <Stack spacing="xs" align="center">
          {/* Credit count */}
          <motion.div
            custom={0}
            initial="hidden"
            animate={isOpen ? 'visible' : 'hidden'}
            variants={itemVariants}
            style={{ textAlign: 'center' }}
          >
            <Text
              size={rem(28)}
              weight={700}
              lh={1}
              sx={{
                fontVariantNumeric: 'tabular-nums',
                color: 'white',
              }}
            >
              <AnimatedNumber value={balanceData.total} />
            </Text>
            <Text size="xs" color="dimmed" mt={4}>
              credits available
            </Text>
          </motion.div>

          {/* Progress bar */}
          <motion.div
            custom={1}
            initial="hidden"
            animate={isOpen ? 'visible' : 'hidden'}
            variants={itemVariants}
            style={{ width: '100%' }}
          >
            <Box
              sx={{
                height: 4,
                borderRadius: 2,
                background: theme.colors.dark[6],
                overflow: 'hidden',
              }}
            >
              <MotionBox
                initial={{ width: 0 }}
                animate={{ width: `${ringValue}%` }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.1 }}
                sx={{
                  height: '100%',
                  background: ringColor,
                  borderRadius: 2,
                }}
              />
            </Box>
          </motion.div>

          {/* Status pill */}
          <motion.div
            custom={2}
            initial="hidden"
            animate={isOpen ? 'visible' : 'hidden'}
            variants={itemVariants}
          >
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                borderRadius: theme.radius.md,
              }}
            >
              <StatusIcon size={13} style={{ color: statusConfig.color }} />
              <Text size="xs" weight={500} sx={{ color: statusConfig.color }}>
                {statusConfig.message}
              </Text>
            </Box>
          </motion.div>

          {/* CTA */}
          <motion.div
            custom={3}
            initial="hidden"
            animate={isOpen ? 'visible' : 'hidden'}
            variants={itemVariants}
            style={{ width: '100%' }}
          >
            <Button
              mt="xs"
              fullWidth
              size="xs"
              color="dark"
              leftIcon={<IconSparkles size={14} />}
              onClick={onPurchaseClick}
              sx={{
                fontWeight: 600,
                '&:hover': {
                  transform: 'translateY(-1px)',
                },
                transition: 'transform 150ms ease',
              }}
            >
              Get credits
            </Button>
          </motion.div>

          {/* Details link */}
          {onViewDetailsClick && (
            <motion.div
              custom={4}
              initial="hidden"
              animate={isOpen ? 'visible' : 'hidden'}
              variants={itemVariants}
            >
              <Anchor
                size="xs"
                color="dimmed"
                onClick={onViewDetailsClick}
                sx={{
                  opacity: 0.7,
                  transition: 'opacity 150ms ease',
                  '&:hover': {
                    opacity: 1,
                    textDecoration: 'none',
                  },
                }}
              >
                View details →
              </Anchor>
            </motion.div>
          )}

          {/* Save credits tips link */}
          {onSaveTipsClick && (
            <motion.div
              custom={5}
              initial="hidden"
              animate={isOpen ? 'visible' : 'hidden'}
              variants={itemVariants}
            >
              <Anchor
                size="xs"
                color="dimmed"
                onClick={onSaveTipsClick}
                sx={{
                  opacity: 0.7,
                  transition: 'opacity 150ms ease',
                  '&:hover': {
                    opacity: 1,
                    textDecoration: 'none',
                  },
                }}
              >
                Save credits →
              </Anchor>
            </motion.div>
          )}
        </Stack>
      </HoverCard.Dropdown>
    </HoverCard>
  );
};
