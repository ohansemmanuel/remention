import { useRouter } from 'next/router';
import { useQuery } from 'react-query';
import { useLocalStorage } from '@mantine/hooks';
import {
  rem,
  Box,
  Group,
  Stack,
  Text,
  Title,
  Progress,
  ThemeIcon,
  UnstyledButton,
  useMantineTheme,
} from '@mantine/core';
import {
  IconX,
  IconCheck,
  IconFolder,
  IconTarget,
  IconNote,
  IconRocket,
  IconEyeCog,
  IconMessageDots,
} from '@tabler/icons-react';

import { ROUTES } from '@app/constants/routes';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { LIST_VARIANT } from '@app/constants/motion';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import {
  getSetupStatus,
  getSetupStatusQueryKey,
} from '@app/domains/Project/Project.api/getSetupStatus';

type Props = {
  projectId: ProjectId;
  workspaceSlug: string;
  projectSlug: string;
};

type ChecklistItem = {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  completed: boolean;
  href: string;
};

const STORAGE_KEY = 'setup_checklist_dismissed';

export const SetupChecklist = ({ projectId, workspaceSlug, projectSlug }: Props) => {
  const theme = useMantineTheme();
  const router = useRouter();
  const [isDismissed, setIsDismissed] = useLocalStorage({
    key: `${STORAGE_KEY}_${projectId}`,
    defaultValue: false,
  });

  const { data: status, isLoading } = useQuery(getSetupStatusQueryKey(projectId), () =>
    getSetupStatus(projectId)
  );

  if (isDismissed || isLoading || !status) return null;

  const buildRoute = (route: string) =>
    route.replace(':workspace', workspaceSlug).replace(':project', projectSlug);

  const items: ChecklistItem[] = [
    {
      id: 'project',
      label: 'Set up your project',
      description: 'Create your first project with keywords',
      icon: <IconRocket size={16} />,
      completed: true,
      href: buildRoute(ROUTES.overview),
    },
    {
      id: 'reply_instructions',
      label: 'Add reply instructions',
      description: 'Tell Remention AI how to craft replies on your behalf',
      icon: <IconNote size={16} />,
      completed: status.hasReplyInstruction,
      href: buildRoute(ROUTES.settings),
    },
    {
      id: 'search_query',
      label: 'Configure search queries',
      description: 'Set up search queries for your keywords to find more relevant mentions',
      icon: <IconTarget size={16} />,
      completed: status.hasSearchQuery,
      href: `${buildRoute(ROUTES.settings)}?configure=query#project`,
    },
    {
      id: 'rating_focus',
      label: 'Set a rating focus',
      description: 'Tell our AI what to prioritize when scoring mentions for your keywords',
      icon: <IconEyeCog size={16} />,
      completed: status.hasRatingFocus,
      href: `${buildRoute(ROUTES.settings)}?configure=ratingFocus#project`,
    },
    {
      id: 'sources',
      label: 'Add knowledge sources',
      description: 'Help Remention AI understand your product deeply',
      icon: <IconFolder size={16} />,
      completed: status.hasSources,
      href: buildRoute(ROUTES.sources),
    },
    {
      id: 'first_reply',
      label: 'Generate your first AI reply',
      description: 'Try generating a reply on any mention',
      icon: <IconMessageDots size={16} />,
      completed: status.hasFirstReplyGeneration,
      href: buildRoute(ROUTES.mentions),
    },
  ];

  const completedCount = items.filter((item) => item.completed).length;
  const totalCount = items.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  if (completedCount === totalCount) return null;

  return (
    <MotionStack
      initial="hidden"
      animate="visible"
      variants={LIST_VARIANT.parent}
      spacing="md"
      mb="xl"
    >
      <MotionBox variants={LIST_VARIANT.child}>
        <Box
          sx={{
            borderRadius: theme.radius.lg,
            border: `1px solid ${theme.colors.dark[5]}`,
            background: theme.colors.dark[8],
            padding: theme.spacing.lg,
          }}
        >
          <Group position="apart" mb="md">
            <Box>
              <Title order={4} size="h5">
                Complete your setup
              </Title>
              <Text size="xs" color="dimmed" mt={2}>
                Better setup = more relevant mentions and higher quality replies
              </Text>
            </Box>

            <Group spacing="sm">
              <Text size="sm" fw={600} color="pink.5">
                {completedCount}/{totalCount}
              </Text>
              <UnstyledButton
                onClick={() => setIsDismissed(true)}
                sx={{
                  opacity: 0.4,
                  '&:hover': { opacity: 1 },
                  transition: 'opacity 0.15s ease',
                }}
              >
                <IconX size={16} />
              </UnstyledButton>
            </Group>
          </Group>

          <Progress
            value={progressPercent}
            color="pink"
            size="sm"
            radius="xl"
            mb="lg"
            sx={{ background: theme.colors.dark[6] }}
          />

          <Stack spacing={rem(6)}>
            {items.map((item) => (
              <UnstyledButton
                key={item.id}
                onClick={() => !item.completed && router.push(item.href)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing.sm,
                  padding: `${rem(8)} ${rem(10)}`,
                  borderRadius: theme.radius.md,
                  cursor: item.completed ? 'default' : 'pointer',
                  '&:hover': item.completed ? {} : { background: theme.colors.dark[6] },
                  transition: 'background 0.15s ease',
                }}
              >
                <ThemeIcon
                  size="sm"
                  radius="50%"
                  color={item.completed ? 'pink' : 'dark.5'}
                  variant={item.completed ? 'filled' : 'outline'}
                >
                  {item.completed ? <IconCheck size={12} /> : item.icon}
                </ThemeIcon>

                <Box sx={{ flex: 1 }}>
                  <Text
                    size="sm"
                    fw={500}
                    color={item.completed ? 'dimmed' : 'white'}
                    td={item.completed ? 'line-through' : undefined}
                  >
                    {item.label}
                  </Text>
                  {!item.completed && (
                    <Text size="xs" color="dark.3">
                      {item.description}
                    </Text>
                  )}
                </Box>
              </UnstyledButton>
            ))}
          </Stack>
        </Box>
      </MotionBox>
    </MotionStack>
  );
};
