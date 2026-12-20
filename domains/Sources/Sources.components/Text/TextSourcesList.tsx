import { titleCase } from 'title-case';
import { useEffect, useRef, useState } from 'react';
import { Box, Indicator, Loader, Text, useMantineTheme } from '@mantine/core';
import {
  IconPlus,
  IconChecks,
  IconFileText,
  IconArrowBackUp,
  IconAlertCircle,
} from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { AddTextSource } from './AddTextSource';
import { Source } from '../../Sources.types/Source';
import { TextSourceDetails } from './TextSourceDetails';
import { SourceStatus } from '../../Sources.types/SourceDTO';
import { isTextSource } from '../../Sources.utils/isTextSource';

type TextSourcesListProps = {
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

export const TextSourcesList = ({
  sources,
  projectId,
  workspaceId,
  activeProject,
}: TextSourcesListProps) => {
  const justMounted = useRef(true);
  const theme = useMantineTheme();

  const [activeSource, setActiveSource] = useState<Source | null>(null);
  const textSources = sources.filter(isTextSource);

  const [state, setState] = useState<State>(
    textSources.length === 0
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

    if (textSources.length === 0) {
      setState({ type: 'add_new_source' });
    }
  }, [textSources.length]);

  switch (state.type) {
    case 'add_new_source':
      return (
        <Box pos="relative">
          {textSources.length > 0 && (
            <GentleFade key="back_button">
              <TextButton
                color="pink"
                leftIcon={<IconArrowBackUp size={16} />}
                onClick={() => setState({ type: 'list_sources' })}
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

          <AddTextSource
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
              leftIcon={<IconPlus size={16} />}
              onClick={() => setState({ type: 'add_new_source' })}
              sx={{
                right: 0,
                top: -50,
                position: 'absolute',
              }}
            >
              Add new
            </TextButton>
          </FadeIn>

          <MotionStack
            spacing={5}
            key={textSources.length}
            animate="visible"
            initial="hidden"
            variants={LIST_VARIANT.parent}
          >
            {textSources.map((source) => {
              const textData = source.data;

              return (
                <Item
                  key={source.id}
                  variants={LIST_VARIANT.child}
                  onClick={() => setActiveSource(source)}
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
                      label={textData.blocks.length}
                    >
                      <Item.Avatar color="white">
                        <IconFileText size={18} />
                      </Item.Avatar>
                    </Indicator>
                  </Box>

                  <Item.Content>
                    <Item.Title truncate>{textData.title}</Item.Title>
                    <Item.Description truncate>
                      {textData.description && (
                        <>
                          <Text component="span" size={13}>
                            {titleCase(textData.description || 'No description provided')}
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
              <TextSourceDetails
                source={activeSource}
                onClose={() => setActiveSource(null)}
                activeProject={activeProject}
              />
            )}
          </Drawer>
        </Box>
      );

    default:
      return assertNever(state);
  }
};
