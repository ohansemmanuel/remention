import { useEffect, useState } from 'react';
import { Box, Text, SegmentedControl, Center, Stack, Space } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { Project } from '@app/domains/Project/Project.types/Project';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { WorkspaceMember } from '@app/domains/Workspace/Workspace.types/WorkspaceMember';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

import { SourceType } from '../Sources.types/SourceDTO';
import { TextSourcesDataLoader } from './Text/TextSourcesDataLoader';
import { WebsiteSourcesDataLoader } from './Website/WebsiteSourcesDataLoader';

export type SourcesProps = {
  activeProject: Project;
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  workspaceUsage: WorkspaceUsage;
  workspaceMembers: WorkspaceMember[];
};

export const Sources = (props: SourcesProps) => {
  const { isEnabled } = useFeatureFlags();
  const [activeSource, setActiveSource] = useState<SourceType>('website');

  const isWebsiteSourcesEnabled = isEnabled('websiteSources');

  /**
   * Open on text sources when website crawling isn't configured on this server
   */
  useEffect(() => {
    if (!isWebsiteSourcesEnabled) {
      setActiveSource((current) => (current === 'website' ? 'text' : current));
    }
  }, [isWebsiteSourcesEnabled]);

  if (!isEnabled('knowledgeSources')) {
    return <FeatureNotConfigured feature="knowledgeSources" />;
  }

  return (
    <Stack>
      <Center>
        <SegmentedControl
          value={activeSource}
          data={[
            {
              value: 'website',
              label: 'Website',
            },
            {
              value: 'text',
              label: 'Text',
            },
            {
              value: 'file',
              label: 'File',
            },
            {
              value: 'qa',
              label: 'Q&A',
            },
            {
              value: 'notion',
              label: 'Notion',
            },
          ]}
          onChange={(value) => setActiveSource(value as SourceType)}
        />
      </Center>

      <Space h="xl" />

      {(() => {
        switch (activeSource) {
          case 'file':
            return <ComingSoon key="files" />;

          case 'text':
            return (
              <TextSourcesDataLoader
                workspaceId={props.workspace.id}
                projectId={props.activeProject.id}
                activeProject={props.activeProject}
              />
            );

          case 'website':
            if (!isWebsiteSourcesEnabled) {
              return <FeatureNotConfigured key="website-not-configured" feature="websiteSources" />;
            }

            return (
              <WebsiteSourcesDataLoader
                projectId={props.activeProject.id}
                workspaceId={props.workspace.id}
                activeProject={props.activeProject}
              />
            );

          case 'qa':
            return <ComingSoon key="Q&A" />;

          case 'notion':
            return <ComingSoon key="Notion" />;

          default:
            return assertNever(activeSource);
        }
      })()}
    </Stack>
  );
};

function ComingSoon() {
  return (
    <Center>
      <Stack align="center" spacing="xs">
        <Box h={150} w={250}>
          <RiveEmptyState animation="plug" />
        </Box>

        <GentleFade>
          <Text size="sm" color="dimmed">
            Coming soon
          </Text>
        </GentleFade>
      </Stack>
    </Center>
  );
}
