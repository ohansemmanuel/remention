import { titleCase } from 'title-case';
import { useEffect, useRef, useState } from 'react';
import { Avatar, Box, Indicator, Loader, Text, useMantineTheme } from '@mantine/core';
import {
  IconPlus,
  IconChecks,
  IconLinkOff,
  IconArrowBackUp,
  IconAlertCircle,
} from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { Source } from '../../Sources.types/Source';
import { AddWebsiteSource } from './AddWebsiteSource';
import { SourceStatus } from '../../Sources.types/SourceDTO';
import { WebsiteSourceDetails } from './WebsiteSourceDetails';
import { isWebsiteSource } from '../../Sources.utils/isWebsiteSource';

type WebsiteSourcesListProps = {
  sources: Source[];
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  activeProject: Project;
};

type State =
  | {
      type: 'list_sources';
    }
  | {
      type: 'add_new_source';
    };

const mapSourceStatusToLabel = (status: SourceStatus) => {
  switch (status) {
    case 'ready':
      return 'READY FOR AGENTS';

    case 'processing':
      return 'PROCESSING';

    case 'error':
      return 'PROCESSING FAILED';

    default:
      return assertNever(status);
  }
};

export const WebsiteSourcesList = ({
  sources,
  projectId,
  workspaceId,
  activeProject,
}: WebsiteSourcesListProps) => {
  const justMounted = useRef(true);
  const theme = useMantineTheme();

  const websiteSources = sources.filter(isWebsiteSource);

  const [activeSource, setActiveSource] = useState<Source | null>(null);
  const [state, setState] = useState<State>(
    websiteSources.length === 0
      ? {
          type: 'add_new_source',
        }
      : {
          type: 'list_sources',
        }
  );

  useEffect(() => {
    if (justMounted.current) {
      justMounted.current = false;
      return;
    }

    if (websiteSources.length === 0) {
      setState({ type: 'add_new_source' });
    }
  }, [websiteSources.length]);

  switch (state.type) {
    case 'add_new_source':
      return (
        <Box pos="relative">
          {websiteSources.length > 0 && (
            <GentleFade key="back_button">
              <TextButton
                color="pink"
                onClick={() => setState({ type: 'list_sources' })}
                leftIcon={<IconArrowBackUp size={16} />}
                sx={{
                  left: 70,
                  top: -50,
                  opacity: 0.7,
                  position: 'absolute',
                }}
              >
                Back
              </TextButton>
            </GentleFade>
          )}

          <AddWebsiteSource
            projectId={projectId}
            workspaceId={workspaceId}
            onAddSource={() => setState({ type: 'list_sources' })}
          />
        </Box>
      );

    case 'list_sources':
      return (
        <Box pos="relative">
          <FadeIn>
            <TextButton
              onClick={() => setState({ type: 'add_new_source' })}
              leftIcon={<IconPlus size={16} />}
              sx={{
                position: 'absolute',
                right: 0,
                top: -50,
              }}
            >
              Add new
            </TextButton>
          </FadeIn>

          <MotionStack
            spacing={5}
            initial="hidden"
            animate="visible"
            key={websiteSources.length}
            variants={LIST_VARIANT.parent}
          >
            {websiteSources.map((source) => {
              const websiteData = source.data;

              const mainUrl = websiteData.links[0]?.url || '';

              return (
                <Item
                  key={source.id}
                  onClick={() => setActiveSource(source)}
                  variants={LIST_VARIANT.child}
                >
                  <Box
                    mr="sm"
                    mt={4}
                    sx={{
                      alignSelf: 'flex-start',
                    }}
                  >
                    <Indicator
                      inline
                      size={18}
                      offset={10}
                      withBorder
                      color="gray"
                      label={websiteData.links.length}
                    >
                      <Item.Avatar color="white">
                        {mainUrl ? (
                          <Avatar
                            size="md"
                            radius="xl"
                            alt={websiteData.title}
                            src={`${GOOGLE_FAVICON_URL}${mainUrl}`}
                          />
                        ) : (
                          <IconLinkOff size={18} />
                        )}
                      </Item.Avatar>
                    </Indicator>
                  </Box>

                  <Item.Content>
                    <Item.Title truncate>{websiteData.title}</Item.Title>
                    <Item.Description truncate>
                      {websiteData.description && (
                        <>
                          <Text component="span" size={13}>
                            {titleCase(websiteData.description || 'No description provided')}
                          </Text>

                          <Text component="span"> &middot; </Text>
                        </>
                      )}

                      {(() => {
                        switch (source.status) {
                          case 'processing':
                            return (
                              <Loader
                                ml={4}
                                size={14}
                                color="pink"
                                style={{
                                  top: 2,
                                  marginRight: 4,
                                  position: 'relative',
                                }}
                              />
                            );

                          case 'ready':
                            return (
                              <IconChecks
                                size={14}
                                stroke={3}
                                color={theme.colors.green[6]}
                                style={{
                                  top: 2,
                                  marginRight: 4,
                                  position: 'relative',
                                }}
                              />
                            );

                          case 'error':
                            return (
                              <IconAlertCircle
                                size={14}
                                color={theme.colors.red[6]}
                                style={{
                                  top: 2,
                                  marginRight: 4,
                                  position: 'relative',
                                }}
                              />
                            );
                        }
                      })()}

                      <Text
                        fw={500}
                        size="xs"
                        component="span"
                        variant="secondary"
                        color={
                          source.status === 'ready'
                            ? 'dimmed'
                            : source.status === 'error'
                            ? 'red'
                            : 'yellow'
                        }
                      >
                        {mapSourceStatusToLabel(source.status)}
                      </Text>
                    </Item.Description>
                  </Item.Content>
                </Item>
              );
            })}
          </MotionStack>

          <Drawer
            opened={!!activeSource}
            onClose={() => setActiveSource(null)}
            title={activeSource?.data.title || ''}
          >
            {activeSource && (
              <WebsiteSourceDetails
                source={activeSource}
                activeProject={activeProject}
                onClose={() => setActiveSource(null)}
              />
            )}
          </Drawer>
        </Box>
      );

    default:
      return assertNever(state);
  }
};
