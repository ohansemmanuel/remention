import { useMemo } from 'react';
import { useDisclosure } from '@mantine/hooks';
import { useEdges, useNodes } from '@xyflow/react';
import { Button, Group, Text } from '@mantine/core';
import { IconAlertTriangle, IconX } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { WorkflowValidationErrors } from '@app/domains/Automations/Automation.types/Workflow';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { collectPostReplyPlatformIssues } from '@app/domains/Automations/Automation.utils/validateWorkflow';

type PostReplyIssue = Extract<
  WorkflowValidationErrors,
  { type: 'post_reply_platform_mismatch' | 'post_reply_platform_partial_match' }
>;

export const PostReplyNodeValidationMessages = ({ id }: { id: string }) => {
  const [issuesPopupOpen, { open, close }] = useDisclosure(false);

  const edges = useEdges();
  const nodes = useNodes<AutomationCanvasNode>();

  const platformIssues = useMemo(() => {
    const issues = collectPostReplyPlatformIssues({
      nodes,
      edges,
    });

    return issues.filter((issue): issue is PostReplyIssue => {
      if (
        issue.type === 'post_reply_platform_mismatch' ||
        issue.type === 'post_reply_platform_partial_match'
      ) {
        return issue.nodeId === id;
      }

      return false;
    });
  }, [nodes, edges, id]);

  const getSeverity = () =>
    platformIssues.some((issue) => issue.severity === 'error') ? 'error' : 'warning';

  const severity = getSeverity();
  const singular = platformIssues.length === 1;
  const postReplyNode = useMemo(() => nodes.find((node) => node.id === id), [nodes, id]);

  if (platformIssues.length === 0) {
    return null;
  }

  return (
    <>
      <FadeIn>
        <Button
          onClick={open}
          className="nowheel nodrag"
          sx={{
            position: 'absolute',
            right: -40,
            backgroundColor: 'transparent',
            ':hover': {
              backgroundColor: 'transparent',
            },
            top: postReplyNode?.data.label ? -10 : -35,
          }}
        >
          <Group spacing={2}>
            <IconAlertTriangle size={16} color={severity === 'error' ? 'red' : 'orange'} />

            <Text align="center" color={severity === 'error' ? 'red.5' : 'orange.5'}>
              {platformIssues.length}{' '}
              {severity === 'error'
                ? `critical error${singular ? '' : 's'}`
                : `warning${singular ? '' : 's'}`}
            </Text>
          </Group>
        </Button>
      </FadeIn>

      <Popup isOpen={issuesPopupOpen} onClose={close}>
        <Popup.Header>Post Reply Issues</Popup.Header>
        <Popup.Description>
          Warnings or errors in your post reply node configuration
        </Popup.Description>

        <Popup.Body mt="xl">
          <ItemGroup>
            {platformIssues.map((issue) => {
              const AlertIcon = issue.severity === 'error' ? IconX : IconAlertTriangle;
              const iconColor = issue.severity === 'error' ? 'red' : 'orange';

              return (
                <Item
                  key={`${issue.type}-${issue.nodeId}-${issue.edgeIds.join('-')}`}
                  mt="sm"
                  maw={400}
                >
                  <Item.Avatar color={iconColor}>
                    <AlertIcon size={25} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Description>{issue.msg}</Item.Description>
                  </Item.Content>
                </Item>
              );
            })}
          </ItemGroup>

          <Button onClick={close} mt="xl" fullWidth>
            Got it
          </Button>
        </Popup.Body>
      </Popup>
    </>
  );
};
