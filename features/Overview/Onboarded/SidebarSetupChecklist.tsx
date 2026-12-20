import { useRouter } from 'next/router';
import { useQuery, useQueryClient } from 'react-query';
import { useDisclosure, useLocalStorage } from '@mantine/hooks';
import {
  Box,
  rem,
  Group,
  Text,
  Stack,
  Progress,
  ThemeIcon,
  RingProgress,
  UnstyledButton,
  useMantineTheme,
} from '@mantine/core';
import { IconCheck, IconChevronRight } from '@tabler/icons-react';

import { ROUTES } from '@app/constants/routes';
import { Popup } from '@app/ui-lib/components/Popup';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import {
  SetupStatus,
  getSetupStatus,
  getSetupStatusQueryKey,
} from '@app/domains/Project/Project.api/getSetupStatus';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { LIST_VARIANT } from '@app/constants/motion';

type ChecklistItem = {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  href: string;
};

const STORAGE_KEY = 'sidebar_setup_dismissed';

type Props = {
  userId: string;
  projectId: ProjectId;
  workspaceSlug: string;
  projectSlug: string;
};

const isSetupComplete = (s: SetupStatus | undefined): boolean =>
  s !== undefined &&
  s.hasReplyInstruction &&
  s.hasSearchQuery &&
  s.hasRatingFocus &&
  s.hasSources &&
  s.hasFirstReplyGeneration;

export const SidebarSetupChecklist = ({ userId, projectId, workspaceSlug, projectSlug }: Props) => {
  const router = useRouter();
  const theme = useMantineTheme();
  const queryClient = useQueryClient();

  const [modalOpen, { open: openModal, close: closeModal }] = useDisclosure(false);
  const [isDismissed, setIsDismissed] = useLocalStorage({
    key: `${STORAGE_KEY}_${userId}_${projectId}`,
    defaultValue: false,
  });

  const cachedStatus = queryClient.getQueryData<SetupStatus>(getSetupStatusQueryKey(projectId));

  const { data: status, isLoading } = useQuery(
    getSetupStatusQueryKey(projectId),
    () => getSetupStatus(projectId),
    {
      refetchOnWindowFocus: false,
      /**
       * We prevent refetching if the setup is complete
       */
      staleTime: isSetupComplete(cachedStatus) ? Infinity : 0,
    }
  );

  if (isDismissed || isLoading || !status) return null;

  const buildRoute = (route: string) =>
    route.replace(':workspace', workspaceSlug).replace(':project', projectSlug);

  const items: ChecklistItem[] = [
    {
      id: 'project',
      label: 'Set up project',
      description: 'Create your first project with keywords',
      completed: true,
      href: buildRoute(ROUTES.overview),
    },
    {
      id: 'reply_instructions',
      label: 'Reply instructions',
      description: 'Tell Remention AI how to craft replies for your brand',
      completed: status.hasReplyInstruction,
      href: `${buildRoute(ROUTES.settings)}?scrollTo=reply-instruction#project`,
    },
    {
      id: 'search_query',
      label: 'Configure search queries',
      description: 'Set up search queries for your keywords to find more relevant mentions',
      completed: status.hasSearchQuery,
      href: `${buildRoute(ROUTES.settings)}?configure=query#project`,
    },
    {
      id: 'rating_focus',
      label: 'Set a rating focus',
      description: 'Tell our AI what to prioritize when scoring mentions for your keywords',
      completed: status.hasRatingFocus,
      href: `${buildRoute(ROUTES.settings)}?configure=ratingFocus#project`,
    },
    {
      id: 'sources',
      label: 'Knowledge sources',
      description: 'Add website or text sources to give agents more context',
      completed: status.hasSources,
      href: buildRoute(ROUTES.sources),
    },
    {
      id: 'first_reply',
      label: 'Generate a reply',
      description: 'Open any mention and generate an AI reply',
      completed: status.hasFirstReplyGeneration,
      href: buildRoute(ROUTES.mentions),
    },
  ];

  const completedCount = items.filter((i) => i.completed).length;
  const totalCount = items.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  if (completedCount === totalCount) return null;

  return (
    <>
      <MotionUnstyledButton
        whileTap={{
          scale: 0.9,
        }}
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{
          delay: 0.2,
        }}
        onClick={openModal}
        mx={rem(10)}
        mt="md"
        px="sm"
        py="xs"
        sx={{
          gap: rem(10),
          display: 'flex',
          alignItems: 'center',
          borderRadius: theme.radius.lg,
          background: theme.colors.dark[8],
          border: `1px solid ${theme.colors.dark[5]}`,
          transition: 'all 0.15s ease',
          '&:hover': {
            borderColor: theme.colors.pink[9],
            background: theme.colors.dark[7],
          },
        }}
      >
        <RingProgress
          size={32}
          thickness={3}
          roundCaps
          sections={[{ value: progressPercent, color: 'pink' }]}
          label={
            <Text size={9} fw={700} ta="center" color="pink.4">
              {completedCount}
            </Text>
          }
        />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Text size="xs" fw={600} color="gray.4" truncate>
            Setup
          </Text>
          <Text size={10} color="dimmed" truncate>
            {completedCount}/{totalCount} complete
          </Text>
        </Box>
      </MotionUnstyledButton>

      <Popup isOpen={modalOpen} onClose={closeModal} size="md">
        <Popup.Header>Complete your setup</Popup.Header>
        <Popup.Description>Finish these steps to get the most out of Remention </Popup.Description>

        <Popup.Body>
          <Progress
            mb="lg"
            mt="sm"
            size={6}
            color="pink"
            radius="xl"
            value={progressPercent}
            sx={{ background: theme.colors.dark[6] }}
          />

          <MotionStack
            spacing={0}
            initial="hidden"
            animate="visible"
            variants={LIST_VARIANT.parent}
          >
            {items.map((item) => (
              <MotionUnstyledButton
                variants={LIST_VARIANT.child}
                key={item.id}
                whileTap={{
                  scale: 0.9,
                }}
                whileHover={{
                  scale: 1.02,
                }}
                onClick={() => {
                  if (!item.completed) {
                    closeModal();
                    router.push(item.href);
                  }
                }}
                sx={{
                  gap: rem(12),
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: theme.radius.lg,
                  padding: `${rem(12)} ${rem(10)}`,
                  cursor: item.completed ? 'default' : 'pointer',
                  '&:hover': item.completed ? {} : { background: theme.colors.dark[7] },
                  transition: 'background 0.15s ease',
                }}
              >
                <ThemeIcon
                  size={24}
                  radius="50%"
                  color={item.completed ? 'pink' : 'dark.5'}
                  variant={item.completed ? 'filled' : 'outline'}
                  sx={{ flexShrink: 0, alignSelf: 'flex-start' }}
                >
                  {item.completed && <IconCheck size={14} />}
                </ThemeIcon>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Text
                    size="sm"
                    fw={500}
                    color={item.completed ? 'dark.3' : 'gray.3'}
                    td={item.completed ? 'line-through' : undefined}
                  >
                    {item.label}
                  </Text>
                  {!item.completed && (
                    <Text size="sm" color="dimmed" mt={2}>
                      {item.description}
                    </Text>
                  )}
                </Box>

                {!item.completed && <IconChevronRight size={16} color={theme.colors.dark[3]} />}
              </MotionUnstyledButton>
            ))}
          </MotionStack>

          <Group position="right" mt="lg">
            <UnstyledButton
              onClick={() => {
                setIsDismissed(true);
                closeModal();
              }}
              sx={{
                fontSize: rem(12),
                color: theme.colors.dark[3],
                '&:hover': { color: theme.colors.gray[5] },
                transition: 'color 0.15s ease',
              }}
            >
              Don&apos;t show this again
            </UnstyledButton>
          </Group>
        </Popup.Body>
      </Popup>
    </>
  );
};
