import {
  Text,
  rem,
  Box,
  Card,
  Group,
  Stack,
  Avatar,
  Tooltip,
  Indicator,
  ThemeIcon,
  ActionIcon,
  useMantineTheme,
} from '@mantine/core';
import { formatDistanceToNow } from 'date-fns';
import { Clock, World } from 'tabler-icons-react';

import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { Project } from '../Project.types/Project';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { capitalize } from '@app/ui-lib/utils/capitalize';

type ProjectCardProps = {
  project: Project;
  onClick?: () => void;
  isActive?: boolean;
};

export const ProjectCard = ({
  project,
  onClick = () => {},
  isActive = false,
}: ProjectCardProps) => {
  const theme = useMantineTheme();
  const cleanUrl = project.url.replace('https://', '').replace('http://', '').replace('www.', '');

  return (
    <MotionBox
      p="xs"
      mb={rem(5)}
      whileTap={{ scale: 0.9 }}
      whileHover={{ scale: 0.95 }}
      sx={(t) => ({
        ':hover': {
          borderRadius: t.radius.lg,
          backgroundColor: t.colors.dark[7],
        },
      })}
    >
      <Indicator
        withBorder
        size={15}
        offset={3}
        color="pink"
        disabled={!isActive}
        position="top-end"
      >
        <Card
          w={315}
          pb="md"
          shadow="none"
          onClick={onClick}
          sx={{
            maxWidth: '300px',
            backgroundColor: 'transparent',
            '&:hover': {
              cursor: 'pointer',
            },
          }}
        >
          <Card.Section
            sx={{
              position: 'relative',
            }}
          >
            <Avatar
              h={160}
              w="100%"
              bg="pink"
              size="100%"
              src={project.image}
              styles={{
                placeholder: {
                  fontSize: '3rem',
                  fontWeight: 500,
                },
              }}
            >
              <Text px="lg" size="xl">
                {capitalize(project.name)}
              </Text>
            </Avatar>
          </Card.Section>

          <Stack
            spacing={rem(2)}
            py="lg"
            sx={{
              position: 'relative',
            }}
          >
            <Box
              sx={{
                position: 'absolute',
                top: -70,
                right: 0,
              }}
            >
              <ThemeIcon
                color="white"
                size={60}
                radius="50%"
                sx={(t) => ({
                  boxShadow: '0 8px 16px rgba(0, 0, 0, 0.2)',
                  transform: 'translateY(-2px)',
                  transition: 'all 0.2s ease',
                  ':hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 12px 20px rgba(0, 0, 0, 0.25)',
                  },
                })}
              >
                <Avatar src={`${GOOGLE_FAVICON_URL}${cleanUrl}`} size="100%" radius="50%">
                  {project.name[0].toUpperCase()}
                </Avatar>
              </ThemeIcon>
            </Box>

            <Box maw={200}>
              <Text size="md" fw={500} truncate>
                {capitalize(project.name)}
              </Text>
            </Box>

            <Text size="sm" color="dimmed" mb="auto" lineClamp={2}>
              {project.description}
            </Text>

            <Group spacing={rem(4)} mt="sm">
              <Clock size={16} color={theme.colors.gray[7]} />
              <Tooltip color="dark" label="Creation date">
                <Text
                  mr="auto"
                  size="sm"
                  sx={{
                    opacity: 0.4,
                  }}
                >
                  {`${formatDistanceToNow(project.createdAt)} ago`}
                </Text>
              </Tooltip>
            </Group>

            {project.url && (
              <Group spacing={rem(4)}>
                <ActionIcon size="xs" variant="subtle">
                  <World size={16} color={theme.colors.gray[7]} />
                </ActionIcon>
                <Box maw={200}>
                  <Text
                    size="sm"
                    truncate
                    sx={{
                      opacity: 0.4,
                    }}
                  >
                    {project.url}
                  </Text>
                </Box>
              </Group>
            )}
          </Stack>
        </Card>
      </Indicator>
    </MotionBox>
  );
};
