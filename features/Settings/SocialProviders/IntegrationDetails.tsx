import {
  Box,
  Text,
  Space,
  Stack,
  Group,
  Badge,
  Center,
  Button,
  Tooltip,
  ActionIcon,
  NumberInput,
  SegmentedControl,
  useMantineTheme,
} from '@mantine/core';
import {
  IconTrash,
  IconCheck,
  IconLoader,
  IconPencil,
  IconArrowDown,
  IconInfoCircle,
} from '@tabler/icons-react';
import {
  Title,
  Legend,
  BarElement,
  LinearScale,
  CategoryScale,
  Chart as ChartJS,
  Tooltip as ChartTooltip,
} from 'chart.js';
import axios from 'axios';
import { Bar } from 'react-chartjs-2';
import { titleCase } from 'title-case';
import { formatDistanceToNow } from 'date-fns';
import { useUser } from 'next-firebase-auth';
import { useLocalStorage } from '@mantine/hooks';
import { AlertTriangle } from 'tabler-icons-react';
import { useState, useRef, useEffect } from 'react';
import { notifications } from '@mantine/notifications';
import { useQuery, useQueryClient } from 'react-query';

import { Item } from '@app/ui-lib/components/Item';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { Popup } from '@app/ui-lib/components/Popup';
import { LOCAL_STORAGE_KEY } from '@app/constants/storage';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import {
  getAllWarmupScheduleDetails,
  getAllWarmupScheduleDetailsQueryKey,
} from '@app/domains/WarmupSchedule/WarmupSchedule.api/getWarmupScheduleDetails';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { ConnectedProvider } from '@app/domains/Social/Social.types/SocialProvider';
import { updateKarmaGoal } from '@app/domains/WarmupSchedule/WarmupSchedule.api/updateKarmaGoal';
import { IntegrationAvatar } from '@app/domains/Integration/Integration.components/IntegrationAvatar';
import { ConnectedIntegration } from '@app/domains/Integration/Integration.types/ConnectedIntegration';
import { updateTargetWarmupDays } from '@app/domains/WarmupSchedule/WarmupSchedule.api/updateTargetWarmupDays';

import { RefreshIntegration } from './IntegrationRefresh';

// Register Chart.js components
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, ChartTooltip, Legend);

type ContentProps = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  providerDetails: ConnectedProvider | ConnectedIntegration | null;

  onRevoke: () => void;
};

type PostScheduleGraphProps = {
  postSchedule: number[];
  activeDays?: number;
};

const PostScheduleGraph = ({ postSchedule = [], activeDays = 0 }: PostScheduleGraphProps) => {
  const chartRef = useRef<any>(null);
  const theme = useMantineTheme();
  const currentDay = Math.max(1, activeDays); // Ensure day is at least 1
  const currentDayIndex = currentDay - 1; // Convert to 0-indexed

  const getBarPosition = () => {
    if (!chartRef.current) return null;

    const chart = chartRef.current;
    const metasets = chart.getDatasetMeta(0);

    if (!metasets || !metasets.data || currentDayIndex >= metasets.data.length) {
      return null;
    }

    // Get the target bar
    const bar = metasets.data[currentDayIndex];
    if (!bar) return null;

    // Return center position
    return {
      x: bar.x,
      y: bar.y,
    };
  };

  const labels = postSchedule.map((_, i) => `Day ${i + 1}`);

  const data = {
    labels,
    datasets: [
      {
        label: 'Posts Per Day',
        data: postSchedule,
        backgroundColor: (ctx: any) => {
          // Create gradient based on value
          const { chart } = ctx;
          const { chartArea } = chart;

          if (!chartArea) {
            return 'rgba(53, 162, 235, 0.7)';
          }

          // Check if this is the current active day
          const { dataIndex } = ctx;
          if (dataIndex === activeDays - 1) {
            return theme.colors.pink[6]; // Highlight current day with orange
          }

          // Past days (completed)
          if (dataIndex < activeDays - 1) {
            return theme.colors.green[6]; // Green for past days
          }

          // Create gradient based on bar height for future days
          const value = ctx.raw || 0;
          const maxValue = Math.max(...postSchedule);
          const intensity = value / maxValue;

          return intensity < 0.3
            ? 'rgba(53, 162, 235, 0.6)'
            : intensity < 0.7
            ? 'rgba(53, 162, 235, 0.8)'
            : 'rgba(53, 162, 235, 1)';
        },
        borderColor: (ctx: any) => {
          const { dataIndex } = ctx;
          if (dataIndex === activeDays - 1) {
            return theme.colors.pink[6]; // Orange border for current day
          }

          if (dataIndex < activeDays - 1) {
            return theme.colors.green[6]; // Green border for past days
          }

          return theme.colors.blue[6];
        },
        borderWidth: (ctx: any) => {
          const { dataIndex } = ctx;
          return dataIndex === activeDays - 1 ? 2 : 1; // Thicker border for current day
        },
        borderRadius: 6,
        maxBarThickness: 35,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        padding: 10,
        callbacks: {
          label: (context: any) => {
            const value = context.raw;
            return `${value} post${value !== 1 ? 's' : ''}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Maximum Posts',
        },
        ticks: {
          precision: 0,
          stepSize: 1,
        },
        grid: {
          color: 'rgba(0, 0, 0, 0.05)',
        },
      },
    },
  };

  // Set up the marker position after the chart renders
  useEffect(() => {
    // Small delay to ensure chart is rendered
    const timer = setTimeout(() => {
      const pos = getBarPosition();
      const marker = document.getElementById('current-day-marker');

      if (pos && marker) {
        marker.style.left = `${pos.x}px`;
        marker.style.top = '0px';
        marker.style.display = 'flex';
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [currentDay]);

  return (
    <Box sx={{ height: 250, width: '100%', padding: '10px 0' }} pos="relative">
      <Bar ref={chartRef} data={data} options={options} key={`chart-${currentDay}`} />

      <Box
        id="current-day-marker"
        sx={{
          zIndex: 5,
          display: 'none',
          marginTop: '5px',
          position: 'absolute',
          alignItems: 'center',
          flexDirection: 'column',
          transform: 'translateX(-50%)',
        }}
      >
        <Text size="xs" weight={700} color={theme.colors.pink[6]}>
          Now
        </Text>
        <IconArrowDown size={16} color={theme.colors.pink[6]} />
      </Box>
    </Box>
  );
};

const WarmupScheduleDetails = ({
  platformUserId,
  platform,
}: {
  platformUserId: string;
  platform: 'reddit';
}) => {
  const queryClient = useQueryClient();

  const [selectedSchedule, setSelectedSchedule] = useLocalStorage<
    'default' | 'reddit_karma_builder'
  >({
    defaultValue: 'default',
    key: LOCAL_STORAGE_KEY.warmup_schedule_selected_tab,
  });

  const [editingKarmaGoal, setEditingKarmaGoal] = useState<number | undefined>(undefined);
  const [editingTargetWarmupDays, setEditingTargetWarmupDays] = useState<number | undefined>(
    undefined
  );
  const [editingWarmupType, setEditingWarmupType] = useState<
    'default' | 'reddit_karma_builder' | undefined
  >(undefined);

  const [isKarmaGoalPopupOpen, setIsKarmaGoalPopupOpen] = useState(false);
  const [isTargetWarmupDaysPopupOpen, setIsTargetWarmupDaysPopupOpen] = useState(false);
  const [isUpdatingKarmaGoal, setIsUpdatingKarmaGoal] = useState(false);
  const [isUpdatingTargetWarmupDays, setIsUpdatingTargetWarmupDays] = useState(false);

  const query = useQuery(
    getAllWarmupScheduleDetailsQueryKey([
      {
        platformUserId,
        platform,
      },
    ]),
    () => getAllWarmupScheduleDetails({ platformUserId, platform })
  );

  const handleOpenKarmaGoalPopup = (currentKarmaGoal: number) => {
    setEditingKarmaGoal(currentKarmaGoal);
    setIsKarmaGoalPopupOpen(true);
  };

  const handleCloseKarmaGoalPopup = () => {
    setIsKarmaGoalPopupOpen(false);
    setEditingKarmaGoal(undefined);
  };

  const handleUpdateKarmaGoal = async () => {
    if (!editingKarmaGoal || editingKarmaGoal < 1) {
      notifications.show({
        title: 'Invalid karma goal',
        message: 'Karma goal must be at least 1',
        color: 'red',
      });

      return;
    }

    try {
      setIsUpdatingKarmaGoal(true);

      await updateKarmaGoal({
        platformUserId,
        platform,
        karmaGoal: editingKarmaGoal,
      });

      // Invalidate and refetch the warmup schedule data
      await queryClient.invalidateQueries(
        getAllWarmupScheduleDetailsQueryKey([{ platformUserId, platform }])
      );

      notifications.show({
        title: 'Karma Goal Updated',
        message: `Your karma goal has been updated to ${editingKarmaGoal}`,
        color: 'green',
      });

      setIsKarmaGoalPopupOpen(false);
      setEditingKarmaGoal(undefined);
    } catch (error) {
      console.error('Failed to update karma goal:', error);
      notifications.show({
        title: 'Error',
        message: 'Failed to update karma goal. Please try again.',
        color: 'red',
      });
    } finally {
      setIsUpdatingKarmaGoal(false);
    }
  };

  const handleOpenTargetWarmupDaysPopup = (
    currentTargetWarmupDays: number,
    warmupType: 'default' | 'reddit_karma_builder'
  ) => {
    setEditingTargetWarmupDays(currentTargetWarmupDays);
    setEditingWarmupType(warmupType);
    setIsTargetWarmupDaysPopupOpen(true);
  };

  const handleCloseTargetWarmupDaysPopup = () => {
    setIsTargetWarmupDaysPopupOpen(false);
    setEditingTargetWarmupDays(undefined);
    setEditingWarmupType(undefined);
  };

  const handleUpdateTargetWarmupDays = async () => {
    if (!editingTargetWarmupDays || editingTargetWarmupDays < 1) {
      notifications.show({
        title: 'Invalid target warmup days',
        message: 'Target warmup days must be at least 1',
        color: 'red',
      });

      return;
    }

    try {
      setIsUpdatingTargetWarmupDays(true);

      await updateTargetWarmupDays({
        platformUserId,
        platform,
        warmupType: editingWarmupType!,
        targetWarmupDays: editingTargetWarmupDays,
      });

      // Invalidate and refetch the warmup schedule data
      await queryClient.invalidateQueries(
        getAllWarmupScheduleDetailsQueryKey([{ platformUserId, platform }])
      );

      notifications.show({
        title: 'Target Warmup Days Updated',
        message: `Your target warmup days has been updated to ${editingTargetWarmupDays}`,
        color: 'green',
      });

      setIsTargetWarmupDaysPopupOpen(false);
      setEditingTargetWarmupDays(undefined);
      setEditingWarmupType(undefined);
    } catch (error) {
      console.error('Failed to update target warmup days:', error);
      notifications.show({
        title: 'Error',
        message: 'Failed to update target warmup days. Please try again.',
        color: 'red',
      });
    } finally {
      setIsUpdatingTargetWarmupDays(false);
    }
  };

  switch (query.status) {
    case 'idle':
    case 'loading':
      return (
        <>
          <Item.Loading />
          <Item.Loading />
        </>
      );

    case 'error':
      return <ErrorUI label="Failed to fetch warmup schedule" retry={query.refetch} />;

    case 'success':
      const { default: defaultSchedule, reddit_karma_builder: karmaBuilderSchedule } = query.data;

      if (!defaultSchedule && !karmaBuilderSchedule) {
        return (
          <ItemGroup title="Warmup Schedule">
            <Item>
              <Item.Avatar color="yellow">
                <AlertTriangle />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Data unavailable</Item.Title>
                <Item.Description>
                  Reconnect your account or attempt to post a reply to initiate the warmup process
                </Item.Description>
              </Item.Content>
            </Item>
          </ItemGroup>
        );
      }

      const availableSchedules = [
        { value: 'default', label: 'Default' },
        ...(karmaBuilderSchedule
          ? [{ value: 'reddit_karma_builder', label: 'Reddit Karma Builder' }]
          : []),
      ];

      const effectiveSelectedSchedule =
        selectedSchedule === 'reddit_karma_builder' && karmaBuilderSchedule
          ? 'reddit_karma_builder'
          : 'default';

      const effectiveCurrentSchedule =
        effectiveSelectedSchedule === 'default' ? defaultSchedule : karmaBuilderSchedule;

      if (!effectiveCurrentSchedule) {
        return (
          <ItemGroup title="Warmup Schedule">
            <Item>
              <Item.Avatar color="yellow">
                <AlertTriangle />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Data unavailable</Item.Title>
                <Item.Description>
                  Reconnect your account or attempt to post a reply to initiate the warmup process
                </Item.Description>
              </Item.Content>
            </Item>
          </ItemGroup>
        );
      }

      const warmupInProgress =
        effectiveCurrentSchedule.activeDays < effectiveCurrentSchedule.targetWarmupDays;

      return (
        <>
          {availableSchedules.length > 1 && (
            <>
              <Center>
                <SegmentedControl
                  color="dark.7"
                  data={availableSchedules}
                  value={effectiveSelectedSchedule}
                  onChange={(value) =>
                    setSelectedSchedule(value as 'default' | 'reddit_karma_builder')
                  }
                />
              </Center>
              <Space h="xl" />
            </>
          )}

          <FadeIn key={effectiveSelectedSchedule}>
            {warmupInProgress ? (
              <Item>
                <Item.Avatar color="yellow" size="lg">
                  <IconLoader size={20} />
                </Item.Avatar>
                <Item.Content>
                  <Item.Title color="yellow">Warmup In Progress</Item.Title>
                  <Item.Description>
                    Your account is warming up to prevent it from being flagged as spam
                  </Item.Description>
                </Item.Content>
              </Item>
            ) : (
              <Item>
                <Item.Avatar color="green" size="lg">
                  <IconCheck size={20} />
                </Item.Avatar>
                <Item.Content>
                  <Item.Title color="green">Warmup Completed</Item.Title>
                  <Item.Description>
                    Your account can now post up to the maximum posts per day
                  </Item.Description>
                </Item.Content>
              </Item>
            )}

            <Space h="xl" />

            <ItemGroup title="Today's Quota">
              <Item>
                <Item.Content>Posts Remaining</Item.Content>
                <Item.Side>
                  <Text
                    size="sm"
                    color={
                      effectiveCurrentSchedule.todaysQuota.status === 'exhausted'
                        ? 'red'
                        : effectiveCurrentSchedule.todaysQuota.status === 'not_started'
                        ? 'dimmed'
                        : 'green'
                    }
                    weight={500}
                  >
                    {effectiveCurrentSchedule.todaysQuota.remaining} of{' '}
                    {effectiveCurrentSchedule.todaysQuota.total}
                  </Text>
                </Item.Side>
              </Item>
              <Item>
                <Item.Content>Posts Used Today</Item.Content>
                <Item.Side>
                  <Text size="sm" color="dimmed">
                    {effectiveCurrentSchedule.todaysQuota.used}
                  </Text>
                </Item.Side>
              </Item>
              <Item>
                <Item.Content>Today's Status</Item.Content>
                <Item.Side>
                  <Text
                    size="sm"
                    weight={500}
                    color={(() => {
                      switch (effectiveCurrentSchedule.todaysQuota.status) {
                        case 'exhausted':
                          return 'red';

                        case 'not_started':
                          return 'dimmed';

                        case 'available':
                          return 'green';

                        default:
                          return assertNever(effectiveCurrentSchedule.todaysQuota.status);
                      }
                    })()}
                  >
                    {(() => {
                      switch (effectiveCurrentSchedule.todaysQuota.status) {
                        case 'not_started':
                          return 'Ready to post';

                        case 'available':
                          return 'Quota available';

                        case 'exhausted':
                          return 'Quota exhausted';

                        default:
                          return assertNever(effectiveCurrentSchedule.todaysQuota.status);
                      }
                    })()}
                  </Text>
                </Item.Side>
              </Item>
            </ItemGroup>

            <Space h="xl" />

            <ItemGroup title="Warmup">
              <Item>
                <Item.Content>Active Days</Item.Content>
                <Item.Side>
                  <Text size="sm" color="dimmed">
                    {effectiveCurrentSchedule.activeDays}
                  </Text>
                </Item.Side>
              </Item>
              <Item>
                <Item.Content>Target Warmup Days</Item.Content>
                <Item.Side>
                  <Group spacing="xs" align="center">
                    <Text size="sm" color="dimmed">
                      {effectiveCurrentSchedule.targetWarmupDays}
                    </Text>

                    <Tooltip label="Edit target warmup days" color="dark.6">
                      <ActionIcon
                        color="pink.7"
                        size="sm"
                        onClick={() =>
                          handleOpenTargetWarmupDaysPopup(
                            effectiveCurrentSchedule.targetWarmupDays,
                            effectiveCurrentSchedule.warmupType
                          )
                        }
                      >
                        <IconPencil size={16} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Item.Side>
              </Item>

              {effectiveSelectedSchedule === 'reddit_karma_builder' &&
                effectiveCurrentSchedule.warmupType === 'reddit_karma_builder' && (
                  <Item>
                    <Item.Content>
                      <Group spacing="xs" align="center">
                        <Text>Karma Goal</Text>

                        <Tooltip
                          maw={300}
                          multiline
                          withinPortal
                          color="dark.6"
                          label="The karma builder will complete when this goal is reached OR when 30 days elapse, whichever comes first"
                        >
                          <IconInfoCircle size={16} opacity={0.5} />
                        </Tooltip>
                      </Group>
                    </Item.Content>

                    <Item.Side>
                      <Group spacing="xs" align="center">
                        <Text size="sm" color="dimmed">
                          {effectiveCurrentSchedule.karmaGoal}
                        </Text>

                        <Tooltip label="Edit karma goal" color="dark.6">
                          <ActionIcon
                            color="pink.7"
                            size="sm"
                            onClick={() =>
                              handleOpenKarmaGoalPopup(effectiveCurrentSchedule.karmaGoal ?? 500)
                            }
                          >
                            <IconPencil size={16} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Item.Side>
                  </Item>
                )}

              <Item>
                <Item.Content>Status</Item.Content>
                <Item.Side>
                  <Text size="sm" color="dimmed">
                    {warmupInProgress ? 'In Progress' : 'Completed'}
                  </Text>
                </Item.Side>
              </Item>
            </ItemGroup>

            <Space h="xl" />

            <Box pos="relative">
              <Tooltip
                maw={300}
                multiline
                withinPortal
                color="dark.6"
                label="To protect your account, posting capacity increases gradually as your account warms up"
              >
                <Box pos="absolute" top={0} right={0}>
                  <IconInfoCircle size={16} opacity={0.5} />
                </Box>
              </Tooltip>

              {warmupInProgress && (
                <ItemGroup title="Post Limits">
                  <PostScheduleGraph
                    postSchedule={effectiveCurrentSchedule.postSchedule}
                    activeDays={effectiveCurrentSchedule.activeDays}
                  />
                </ItemGroup>
              )}
            </Box>
          </FadeIn>

          {/* Karma Goal Edit Popup */}
          <Popup isOpen={isKarmaGoalPopupOpen} onClose={handleCloseKarmaGoalPopup} size="md">
            <Popup.Header>Update Karma Goal</Popup.Header>

            <Popup.Body>
              <Stack spacing="md">
                <Popup.Description>
                  Set your karma goal. The builder will complete when your goal is reached or after
                  30 days
                </Popup.Description>

                <NumberInput
                  label="Goal"
                  placeholder="Enter karma goal"
                  min={1}
                  value={editingKarmaGoal}
                  onChange={(value) =>
                    setEditingKarmaGoal(typeof value === 'number' ? value : undefined)
                  }
                  disabled={isUpdatingKarmaGoal}
                  styles={(t) => ({
                    input: {
                      border: '1px solid',
                      borderColor: t.colors.dark[6],
                      backgroundColor: t.colors.dark[8],
                    },
                    control: {
                      border: 0,
                    },
                    label: {
                      color: t.colors.dark[2],
                      paddingBottom: t.spacing.xs,
                    },
                  })}
                />

                <Space h="md" />

                <Button
                  fullWidth
                  loading={isUpdatingKarmaGoal}
                  onClick={handleUpdateKarmaGoal}
                  disabled={!editingKarmaGoal || editingKarmaGoal < 1}
                >
                  Update Goal
                </Button>
              </Stack>
            </Popup.Body>
          </Popup>

          {/* Target Warmup Days Edit Popup */}
          <Popup
            isOpen={isTargetWarmupDaysPopupOpen}
            onClose={handleCloseTargetWarmupDaysPopup}
            size="md"
          >
            <Popup.Header>Update Target Warmup Days</Popup.Header>

            <Popup.Body>
              <Stack spacing="md">
                <Popup.Description>
                  Set your target warmup days. The warmup will complete after this many days of
                  activity
                </Popup.Description>

                <NumberInput
                  label="Days"
                  placeholder="Enter target warmup days"
                  min={1}
                  value={editingTargetWarmupDays}
                  onChange={(value) =>
                    setEditingTargetWarmupDays(typeof value === 'number' ? value : undefined)
                  }
                  disabled={isUpdatingTargetWarmupDays}
                  styles={(t) => ({
                    input: {
                      border: '1px solid',
                      borderColor: t.colors.dark[6],
                      backgroundColor: t.colors.dark[8],
                    },
                    control: {
                      border: 0,
                    },
                    label: {
                      color: t.colors.dark[2],
                      paddingBottom: t.spacing.xs,
                    },
                  })}
                />

                <Space h="md" />

                <Button
                  fullWidth
                  loading={isUpdatingTargetWarmupDays}
                  onClick={handleUpdateTargetWarmupDays}
                  disabled={!editingTargetWarmupDays || editingTargetWarmupDays < 1}
                >
                  Update Target Days
                </Button>
              </Stack>
            </Popup.Body>
          </Popup>
        </>
      );

    default:
      return assertNever(query);
  }
};

export const IntegrationDetailsContent = ({
  workspaceId,
  projectId,
  onRevoke,
  providerDetails,
}: ContentProps) => {
  const [isRevoking, setIsRevoking] = useState(false);
  const user = useUser();

  const handleRevoke = async () => {
    if (!providerDetails) return;

    const { platform, platformUserId } = providerDetails;
    const token = await user.getIdToken(); // Get token once

    if (!token) {
      notifications.show({
        title: 'Authentication Error',
        message: 'User token is missing. Please re-authenticate.',
        color: 'red',
      });
      return;
    }

    // Dynamically construct the revoke endpoint
    const revokeEndpoint = `/api/auth/${platform}/revoke`;

    try {
      setIsRevoking(true);
      await axios.post(
        revokeEndpoint,
        {
          workspaceId,
          projectId,
          platformUserId,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      notifications.show({
        title: 'Success',
        message: 'Account disconnected successfully',
        color: 'green',
      });
      onRevoke?.(); // Use optional chaining in case onRevoke is undefined
    } catch (error) {
      console.error(`Failed to disconnect ${platform} account:`, error);
      notifications.show({
        title: 'Error',
        message: `Failed to disconnect ${platform} account. Please try again.`,
        color: 'red',
      });
    } finally {
      setIsRevoking(false);
    }
  };

  /**
   * Destructure and don't render null - to preserve modal animation
   */
  const { platform = '', platformUserName, createdAt = new Date() } = providerDetails ?? {};

  return (
    <Stack spacing="md">
      <Center>
        <Stack spacing="xs" align="center">
          {platform && <IntegrationAvatar integration={platform} size="lg" />}
          <Badge color="gray.1">{platform ? titleCase(platform) : ''}</Badge>
        </Stack>
      </Center>

      <ItemGroup title="Integration Details">
        <Item>
          <Item.Content>Platform</Item.Content>
          <Item.Side>
            <Center inline>
              <Group spacing="xs">
                <Text size="sm">{platform}</Text>
                {platform && <IntegrationAvatar integration={platform} size="sm" />}
              </Group>
            </Center>
          </Item.Side>
        </Item>

        <Item>
          <Item.Content>Account</Item.Content>
          <Item.Side>
            <Text size="sm" color="dimmed">
              {platformUserName}
            </Text>
          </Item.Side>
        </Item>

        <Item>
          <Item.Content>Connected</Item.Content>
          <Item.Side>
            <Text size="sm" color="dimmed">
              {createdAt &&
                formatDistanceToNow(new Date(createdAt), {
                  addSuffix: true,
                })}
            </Text>
          </Item.Side>
        </Item>

        <Space h="xl" />

        {platform === 'reddit' && providerDetails?.platformUserId && (
          <FadeIn delay={0.7}>
            <WarmupScheduleDetails
              platformUserId={providerDetails?.platformUserId}
              platform={platform}
            />
            <Space h="xl" />
          </FadeIn>
        )}

        <RefreshIntegration
          projectId={projectId}
          workspaceId={workspaceId}
          providerDetails={providerDetails}
        />

        <FadeIn delay={platform === 'reddit' ? 0.8 : 0.6}>
          <Button
            fullWidth
            color="red"
            loading={isRevoking}
            onClick={handleRevoke}
            leftIcon={<IconTrash size={18} />}
            disabled={isRevoking}
          >
            Disconnect
          </Button>
        </FadeIn>
      </ItemGroup>

      <Space h="xl" />
      <Space h="xl" />
    </Stack>
  );
};

type DrawerProps = {
  isOpen: boolean;
  onClose: () => void;
} & ContentProps;

export const IntegrationDetails = ({ isOpen, onClose, onRevoke, ...props }: DrawerProps) => (
  <Drawer onClose={onClose} opened={isOpen}>
    <IntegrationDetailsContent
      onRevoke={() => {
        onRevoke();
        onClose();
      }}
      {...props}
    />
  </Drawer>
);
