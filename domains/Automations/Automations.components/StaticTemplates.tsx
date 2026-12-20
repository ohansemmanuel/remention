import React from 'react';
import Link from 'next/link';
import { Box, Text, ScrollArea, Stack, Title, Group, Badge } from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { OptionalFeature } from '@app/constants/features';
import { ROUTES, URL_PARAMS } from '@app/constants/routes';
import { MotionGroup } from '@app/ui-lib/components/MotionGroup';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';

import { TEMPLATES } from '../Automation.constants/templates';
import { TEMPLATE_ALIAS } from '../Automation.constants/templateAlias';

import { AutomationCard } from './AutomationCard';

type StaticTemplatesProps = {
  workspace: Workspace;
  project: Project;
};

/**
 * Optional features each template depends on (beyond core services)
 */
const TEMPLATE_REQUIRED_FEATURES: Record<string, OptionalFeature[]> = {
  [TEMPLATE_ALIAS.POST_TO_SLACK_TEMPLATE_ALIAS]: ['slackIntegration'],
  [TEMPLATE_ALIAS.POST_TO_DISCORD_TEMPLATE_ALIAS]: ['discordIntegration'],
  [TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS]: ['redditApi', 'redditIntegration'],
};

export const StaticTemplates = ({ workspace, project }: StaticTemplatesProps) => {
  const { isEnabled } = useFeatureFlags();

  const getNotConfiguredFeature = (templateAlias: string) =>
    (TEMPLATE_REQUIRED_FEATURES[templateAlias] ?? []).find((feature) => !isEnabled(feature)) ??
    null;

  return (
    <Stack>
      <Stack spacing="xs">
        <Group>
          <Title order={2} size="lg">
            Templates
          </Title>
          <Badge size="xs" color="blue" variant="light">
            More coming soon!
          </Badge>
        </Group>

        <Text size="sm" color="dimmed">
          Get started with a pre-built template
        </Text>
      </Stack>

      <Box
        pl="xl"
        pt="xl"
        pr={0}
        pb={0}
        sx={(t) => ({
          borderRadius: t.radius.xl,
          backgroundColor: t.colors.dark[9],
        })}
      >
        <ScrollArea type="scroll" scrollbarSize={4} offsetScrollbars>
          <MotionGroup
            noWrap
            sx={{
              overflowY: 'hidden',
            }}
            variants={LIST_VARIANT.parent}
            initial="hidden"
            animate="visible"
          >
            {TEMPLATES.map((template, index) => {
              const path =
                ROUTES.newAutomation
                  .replace(':workspace', workspace.slug)
                  .replace(':project', project.slug) +
                `?${URL_PARAMS.automations.templateAlias}=${template.templateAlias}`;

              return (
                <Link href={path} passHref legacyBehavior key={template.templateAlias}>
                  <a style={{ textDecoration: 'none' }}>
                    <AutomationCard
                      key={index}
                      index={index}
                      variant="template"
                      title={template.title}
                      imageUrl={template.imageUrl}
                      description={template.description}
                      businessOnly={template.businessOnly}
                      notConfiguredFeature={getNotConfiguredFeature(template.templateAlias)}
                      backgroundColor={template.outerBackgroundColor}
                    />
                  </a>
                </Link>
              );
            })}
          </MotionGroup>
        </ScrollArea>
      </Box>
    </Stack>
  );
};
