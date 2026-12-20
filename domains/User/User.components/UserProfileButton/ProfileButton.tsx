import { ChevronDown } from 'tabler-icons-react';
import { IconLogout } from '@tabler/icons-react';
import { Menu, Group, Text, useMantineTheme, Avatar } from '@mantine/core';

import { EmailAvatar } from '@app/ui-lib/components/EmailAvatar';
import { LayoutActionMsg } from '@app/ui-lib/components/Layout/types';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';

export const ProfileButton = ({
  onMsg,
  email,
  photoURL,
  workspaces = [],
  label = email[0].toUpperCase(),
}: {
  email: string;
  onMsg: (msg: LayoutActionMsg) => void;
  label?: string;
  photoURL?: string;
  workspaces: Workspace[];
}) => {
  const theme = useMantineTheme();

  return (
    <Menu withArrow position="bottom" transitionProps={{ transition: 'pop', duration: 150 }}>
      <Menu.Target>
        <MotionUnstyledButton
          sx={{
            display: 'block',
            padding: theme.spacing.xs,
            borderRadius: theme.radius.lg,
            color: theme.colors.dark[0],
          }}
          whileTap={{
            scale: 0.98,
          }}
          whileHover={{
            color: theme.colors.pink[2],
          }}
        >
          <Group spacing={1}>
            {photoURL ? (
              <Avatar src={photoURL} size={35} radius="50%" />
            ) : (
              <EmailAvatar
                size={35}
                email={email}
                label={label}
                sx={{
                  border: `1px solid ${theme.colors.gray[9]}`,
                }}
              />
            )}

            <ChevronDown size="16" opacity={0.7} />
          </Group>
        </MotionUnstyledButton>
      </Menu.Target>

      <Menu.Dropdown
        p="sm"
        sx={{
          border: 0,
          minWidth: 150,
          boxShadow: theme.shadows.xl,
          backgroundColor: theme.colors.dark[9],
        }}
      >
        <Menu.Label>Workspaces</Menu.Label>

        {workspaces.length > 0 &&
          workspaces.map((workspace) => {
            const cleanName = workspace.name;

            return (
              <Menu.Item
                key={workspace.id}
                sx={{
                  ':hover': {
                    backgroundColor: theme.colors.dark[7],
                  },
                }}
                onClick={() => onMsg({ type: 'workspace_clicked', workspace })}
              >
                <Text size="xs" fw={500}>
                  {cleanName}
                </Text>
              </Menu.Item>
            );
          })}

        <Menu.Divider my="sm" opacity={0.4} />

        <Menu.Label>Account</Menu.Label>

        <Menu.Item
          color="pink"
          icon={<IconLogout size={14} />}
          onClick={() => onMsg({ type: 'logout_clicked' })}
          sx={{
            ':hover': {
              backgroundColor: theme.colors.dark[7],
            },
          }}
        >
          <Text size="xs" fw={500}>
            Logout
          </Text>
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};
