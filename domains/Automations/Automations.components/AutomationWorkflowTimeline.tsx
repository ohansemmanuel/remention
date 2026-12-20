import {
  Box,
  Text,
  Group,
  HoverCard,
  ScrollArea,
  Timeline as MantineTimeline,
} from '@mantine/core';
import {
  IconX,
  IconChecks,
  IconLoader,
  IconPlayerPlay,
  IconChevronDown,
  IconPlayerPause,
  IconPlayerStopFilled,
} from '@tabler/icons-react';
import { ReactNode } from 'react';
import { format } from 'date-fns';

import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { GentleFade } from '@app/ui-lib/components/GentleFade';

import { useTestRun } from '../Automation.contexts/TestRun';
import { Timeline, TimelineEntry } from '../Automation.types/Timeline';

const TimelineWrapper = ({ children }: { children: ReactNode }) => (
  <GentleFade
    px="sm"
    py={2}
    sx={(t) => ({
      borderRadius: t.radius.lg,
      backgroundColor: t.fn.rgba(t.colors.pink[6], 0.05),
      color: t.colors.pink[5],
      ':hover': {
        backgroundColor: t.fn.rgba(t.colors.pink[6], 0.2),
      },
    })}
  >
    {children}
  </GentleFade>
);

const TimelineEntryText = ({ entry }: { entry: TimelineEntry }) => {
  return (
    <Text size="sm">
      {(() => {
        switch (entry.action) {
          case 'workflow_started':
            return 'Workflow Started';
          case 'workflow_stopped':
            return 'Workflow Stopped';
          case 'workflow_paused':
            return 'Workflow Paused';
          case 'workflow_resumed':
            return 'Workflow Resumed';
          case 'workflow_completed':
            return 'Workflow Completed';
          case 'workflow_failed':
            return 'Workflow Failed';
          case 'node_processing_start':
            return 'Processing Node';
          case 'node_processing_complete':
            return 'Node Processed';
          case 'node_processing_failed':
            return 'Node Processing Failed';
          case 'node_processing_paused':
            return 'Node Processing Paused';
          case 'node_processing_resumed':
            return 'Node Processing Resumed';
          default:
            return assertNever(entry);
        }
      })()}
    </Text>
  );
};

const TimelineEntryIcon = ({ entry }: { entry: TimelineEntry }) => {
  switch (entry.action) {
    case 'workflow_stopped':
      return <IconPlayerStopFilled size={16} />;

    case 'workflow_paused':
    case 'node_processing_paused':
      return <IconPlayerPause size={16} />;

    case 'workflow_started':
    case 'workflow_resumed':
    case 'node_processing_resumed':
      return <IconPlayerPlay size={16} />;

    case 'workflow_completed':
    case 'node_processing_complete':
      return <IconChecks size={16} />;

    case 'workflow_failed':
    case 'node_processing_failed':
      return <IconX size={16} />;

    case 'node_processing_start':
      return <IconLoader size={16} />;

    default:
      return assertNever(entry);
  }
};

const TimelineHistoryDisplay = ({ timeline }: { timeline: Timeline }) => {
  return (
    <MotionBox initial="hidden" animate="visible" variants={LIST_VARIANT.parent}>
      <Text mb="md" size="sm" fw={500} color="dimmed">
        Timeline
      </Text>

      <MantineTimeline
        lineWidth={2}
        color="dark.6"
        bulletSize={24}
        active={timeline.length - 1}
        sx={() => ({
          border: 0,
          backgroundColor: 'transparent',
        })}
      >
        {timeline.map((entry, index) => (
          <MantineTimeline.Item key={entry.timestamp} bullet={<TimelineEntryIcon entry={entry} />}>
            <MotionBox variants={LIST_VARIANT.child} ml="sm">
              <TimelineEntryText entry={entry} />
              <Text color="dimmed" size="xs">
                {format(new Date(entry.timestamp), 'HH:mm:ss')}
              </Text>
            </MotionBox>
          </MantineTimeline.Item>
        ))}
      </MantineTimeline>
    </MotionBox>
  );
};

export const AutomationWorkflowTimeline = () => {
  const { timeline } = useTestRun();

  const latest = timeline[timeline.length - 1];

  if (!latest) {
    return null;
  }

  switch (latest.action) {
    case 'workflow_started':
    case 'workflow_stopped':
    case 'workflow_paused':
    case 'workflow_resumed':
    case 'workflow_failed':
    case 'workflow_completed':
    case 'node_processing_start':
    case 'node_processing_complete':
    case 'node_processing_failed':
    case 'node_processing_paused':
    case 'node_processing_resumed':
      return (
        <HoverCard shadow="md" position="bottom">
          <HoverCard.Target>
            <Box>
              <TimelineWrapper key={latest.timestamp}>
                <Group>
                  <Group spacing={6} align="center">
                    <TimelineEntryIcon entry={latest} />
                    <TimelineEntryText entry={latest} />
                    <IconChevronDown size={10} />
                  </Group>
                </Group>
              </TimelineWrapper>
            </Box>
          </HoverCard.Target>

          <HoverCard.Dropdown
            sx={(t) => ({
              border: 0,
              backgroundColor: t.colors.dark[8],
            })}
          >
            <ScrollArea.Autosize mah={300} miw={200} maw={200}>
              <TimelineHistoryDisplay timeline={timeline} />
            </ScrollArea.Autosize>
          </HoverCard.Dropdown>
        </HoverCard>
      );

    default:
      return assertNever(latest);
  }
};
