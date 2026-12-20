import { useCallback, useState } from 'react';
import { Stack, Text, Title } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { capitalize } from '@app/ui-lib/utils/capitalize';
import { Layout } from '@app/ui-lib/components/Layout/Layout';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { SubtleGradientContainer } from '@app/ui-lib/components/SubtleGradientContainer';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

import { Msg, Tab } from './types';
import { MentionsDataLoader } from './MentionsDataLoader';
import { NoAvailablePlatforms } from './NoAvailablePlatforms';
import { platforms } from '../../domains/Mention/Mention.constants/platforms';

export type MentionsProps = {
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
};

export const Mentions = ({ projects, workspace, workspaces }: MentionsProps) => {
  const availableTabs = platforms.filter(
    (p) =>
      !['tiktok', 'instagram'].includes(p.type) &&
      !(workspace.disabledPlatforms || []).includes(p.type)
  );

  const [tab, setTab] = useState<Tab>(
    availableTabs[0] ?? platforms.find((t) => t.type === 'reddit')!
  );

  const onMsg = useCallback((msg: Msg) => {
    switch (msg.type) {
      case 'mentions_brand_tab_clicked': {
        const clickedTab = platforms.find((t) => t.type === msg.brand);
        if (!clickedTab) return;

        if ((workspace.disabledPlatforms || []).includes(clickedTab.type)) return;

        setTab(clickedTab);
        break;
      }
      default:
        assertNever(msg.type);
    }
  }, []);

  return (
    <Layout variant="app" flush projects={projects} workspace={workspace} workspaces={workspaces}>
      <SubtleGradientContainer.Header mih="20vh" bgColor={tab.brandColor}>
        <Stack spacing="xs" align="center">
          <FadeIn key={tab.type}>
            <PlatformAvatar platform={tab.type} />
          </FadeIn>
          <Title order={1} align="center">
            Mentions
          </Title>
          <Text size="sm">
            Monitor mentions of your keywords across{' '}
            <span style={{ fontWeight: 'bold' }}>{capitalize(tab.name)}</span>.
            {/* Refreshed near
            real-time. */}
          </Text>
        </Stack>
      </SubtleGradientContainer.Header>

      <SubtleGradientContainer.Body bgColor={tab.brandColor}>
        {availableTabs.length === 0 ? (
          <NoAvailablePlatforms />
        ) : (
          <MentionsDataLoader
            onMsg={onMsg}
            activeTab={tab}
            projects={projects}
            workspace={workspace}
          />
        )}
      </SubtleGradientContainer.Body>
    </Layout>
  );
};
