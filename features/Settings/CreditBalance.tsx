import {
  Group,
  Box,
  Stack,
  Text,
  Button,
  Paper,
  Collapse,
  UnstyledButton,
  rem,
  useMantineTheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconMoneybag, IconChevronDown, IconSparkles } from '@tabler/icons-react';
import { useQuery } from 'react-query';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { Item } from '@app/ui-lib/components/Item';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import {
  getCreditBalance,
  getCreditBalanceQueryKey,
  CreditBalanceData,
} from '@app/domains/Credits/Credits.api/getCreditBalance';

type Props = {
  onPurchaseClick?: () => void;
  onSaveTipsClick?: () => void;
};

// Custom progress bar with cleaner color scheme
const CreditProgressBar = ({ remaining, total }: { remaining: number; total: number }) => {
  const theme = useMantineTheme();
  const remainingPercent = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;
  const usedPercent = 100 - remainingPercent;

  return (
    <Box
      sx={{
        display: 'flex',
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
        background: theme.colors.dark[6],
      }}
    >
      {/* Remaining credits - teal/cyan (positive) */}
      <Box
        sx={{
          width: `${remainingPercent}%`,
          background: `linear-gradient(90deg, ${theme.colors.teal[5]}, ${theme.colors.cyan[5]})`,
          borderRadius: remainingPercent === 100 ? 4 : '4px 0 0 4px',
          transition: 'width 300ms ease',
        }}
      />
      {/* Used credits - neutral slate (not alarming) */}
      <Box
        sx={{
          width: `${usedPercent}%`,
          background: theme.fn.rgba(theme.colors.dark[4], 0.5),
          borderRadius: usedPercent === 100 ? 4 : '0 4px 4px 0',
          transition: 'width 300ms ease',
        }}
      />
    </Box>
  );
};

export const CreditBalance = ({ onPurchaseClick, onSaveTipsClick }: Props) => {
  const { workspace } = useApp();
  const theme = useMantineTheme();
  const [breakdownOpen, { toggle: toggleBreakdown }] = useDisclosure(false);

  const {
    data: balanceData,
    isLoading,
    error,
    refetch,
  } = useQuery<CreditBalanceData>(
    getCreditBalanceQueryKey([workspace?.id!]),
    () => getCreditBalance(workspace?.id!),
    {
      enabled: !!workspace?.id,
      refetchInterval: 30000,
      refetchOnWindowFocus: true,
      retry: 2,
      retryDelay: 1000,
    }
  );

  if (isLoading) {
    return (
      <ItemGroup>
        <Item.Loading />
      </ItemGroup>
    );
  }

  if (error || !balanceData) {
    return (
      <ItemGroup>
        <Item onClick={() => refetch()} actionLabel="Retry">
          <Item.Avatar>
            <IconMoneybag size={rem(24)} />
          </Item.Avatar>
          <Item.Content>
            <Item.Title>Error loading credits</Item.Title>
            <Item.Description>Something went wrong. Click to try again.</Item.Description>
          </Item.Content>
        </Item>
      </ItemGroup>
    );
  }

  const { total, included, purchased, bonus } = balanceData;
  const extraCredits = purchased.balance + bonus.balance;
  const periodUsed = included.used;

  return (
    <Paper
      p="md"
      radius="xl"
      sx={{
        background: theme.colors.dark[8],
        border: `1px solid ${theme.colors.dark[6]}`,
      }}
    >
      {/* Hero: Balance + CTA */}
      <Group position="apart" align="center">
        <Group spacing="md">
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: theme.radius.xl,
              background: theme.colors.dark[7],
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconMoneybag size={22} />
          </Box>
          <Box>
            <Group spacing={6} align="baseline">
              <Text size={24} weight={700} color="white" sx={{ lineHeight: 1 }}>
                {total.toLocaleString()}
              </Text>
              <Text size="sm" color="dimmed">
                credits available
              </Text>
            </Group>
          </Box>
        </Group>

        <Group spacing="xs">
          {onSaveTipsClick && (
            <Button size="xs" variant="subtle" color="gray" onClick={onSaveTipsClick}>
              Save credits
            </Button>
          )}
          {onPurchaseClick && (
            <Button size="xs" variant="light" color="pink" onClick={onPurchaseClick}>
              Buy credits
            </Button>
          )}
        </Group>
      </Group>

      {/* Collapsible breakdown toggle */}
      <UnstyledButton
        onClick={toggleBreakdown}
        mt="md"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: theme.colors.dark[2],
          fontSize: theme.fontSizes.xs,
          '&:hover': {
            color: theme.colors.gray[5],
          },
        }}
      >
        <IconChevronDown
          size={14}
          style={{
            transform: breakdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 200ms ease',
          }}
        />
        {breakdownOpen ? 'Hide breakdown' : 'Show breakdown'}
      </UnstyledButton>

      {/* Collapsible breakdown content */}
      <Collapse in={breakdownOpen}>
        <Box mt="md" pt="lg" sx={{ borderTop: `1px solid ${theme.colors.dark[6]}` }}>
          <Stack spacing={24}>
            {/* Monthly Plan */}
            <Box>
              <Text size="sm" weight={600} mb={4}>
                Monthly credits
              </Text>
              <Text size="xs" color="dimmed" mb="md">
                Included with your plan · Resets each billing cycle
              </Text>
              <Group position="apart" mb="xs">
                <Group spacing={6}>
                  <Text size="lg" weight={600} sx={{ color: theme.colors.teal[4] }}>
                    {included.remaining.toLocaleString()}
                  </Text>
                  <Text size="sm" color="dimmed">
                    remaining
                  </Text>
                </Group>
                <Group spacing={6}>
                  <Text size="sm" color="dimmed">
                    {periodUsed.toLocaleString()}
                  </Text>
                  <Text size="sm" color="dimmed">
                    used
                  </Text>
                </Group>
              </Group>
              <CreditProgressBar remaining={included.remaining} total={included.limit} />
              <Group position="apart" mt="xs">
                <Text size="xs" color="dimmed">
                  <IconSparkles size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  {included.limit.toLocaleString()} monthly allowance
                </Text>
              </Group>
            </Box>

            {/* Extra Credits */}
            {extraCredits > 0 && (
              <Box>
                <Text size="sm" weight={600} mb={4}>
                  Extra credits
                </Text>
                <Text size="xs" color="dimmed" mb="md">
                  Purchased or earned · Never expire
                </Text>
                <Text size="lg" weight={600}>
                  {extraCredits.toLocaleString()} credits
                </Text>
                {purchased.balance > 0 && bonus.balance > 0 && (
                  <Text size="xs" color="dimmed" mt="xs">
                    {purchased.balance.toLocaleString()} purchased ·{' '}
                    {bonus.balance.toLocaleString()} bonus
                  </Text>
                )}
              </Box>
            )}

            {/* No extra credits */}
            {extraCredits === 0 && (
              <Box>
                <Text size="sm" weight={600} mb={4}>
                  Extra credits
                </Text>
                <Text size="xs" color="dimmed" mb="sm">
                  Purchased credits never expire
                </Text>
                <Text size="sm" color="dimmed">
                  None yet
                </Text>
              </Box>
            )}
          </Stack>
        </Box>
      </Collapse>
    </Paper>
  );
};
