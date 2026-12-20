import {
  Text,
  Badge,
  Box,
  Card,
  Group,
  Space,
  Stack,
  Button,
  Tooltip,
  ActionIcon,
} from '@mantine/core';
import { IconChecks, IconInfoCircle } from '@tabler/icons-react';

import { PLAN_DETAILS } from '@app/constants/plan';
import { WORKSPACE_LIMITS } from '@app/constants/limits';
import { useCheckoutLinks } from '@app/ui-lib/contexts/CheckoutLinksContext';

import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { hasCookieYesAdvertisementConsent } from '@app/utils/cookieYesConsent';
import { WorkspaceSubscriptionTier } from '../Workspace.types/WorkspaceSubscription';

type Props = {
  activePlan?: WorkspaceSubscriptionTier;
  cta?: string;
};

function getPluralizedLabel(count: number, singular: string) {
  return `${count} ${singular}${count > 1 ? 's' : ''}`;
}

function getWorkspaceTooltip(tier: WorkspaceSubscriptionTier) {
  const { maxProjects, maxWorkspaces } = WORKSPACE_LIMITS.PAID_TIER[tier];
  const totalProjects = maxProjects * maxWorkspaces;

  return `Total of ${totalProjects} ${
    totalProjects > 1 ? 'projects' : 'project'
  } across your workspace`;
}

function PlanFeature({ label, tooltip }: { label: string; tooltip?: string }) {
  return (
    <Group spacing={2}>
      <ActionIcon size="xs" aria-label={`Feature check for ${label}`}>
        <IconChecks size="1.125rem" color="pink" />
      </ActionIcon>
      <Text size="sm">{label}</Text>
      {tooltip && (
        <Tooltip label={tooltip} withinPortal multiline maw={300} color="dark.4">
          <ActionIcon size="xs" aria-label={`More information about ${label}`}>
            <IconInfoCircle size="1.125rem" color="gray" />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
  );
}

function openEnterpriseChat() {
  if (typeof window !== 'undefined' && window.$crisp) {
    window.$crisp.push(['do', 'chat:open']);
  }
}

export function SubscriptionPlans({ activePlan, cta = 'Upgrade' }: Props) {
  const { paymentLinks } = useCheckoutLinks();

  return (
    <Box>
      <Group
        position="center"
        spacing="xl"
        sx={{
          alignItems: 'stretch',
        }}
      >
        {Object.entries(PLAN_DETAILS).map(([tier, details]) => (
          <Card
            key={tier}
            shadow="sm"
            p="xl"
            sx={(theme) => ({
              width: 300,
              shadow: theme.shadows.xl,
              backgroundColor: theme.colors.dark[9],
              border: `1px solid ${
                activePlan === tier ? theme.colors.pink[6] : theme.colors.dark[7]
              }`,
              borderWidth: activePlan === tier ? 2 : 1,
            })}
          >
            <Stack spacing="xs">
              <Group position="apart">
                <Text
                  weight={700}
                  sx={{
                    fontSize: '1.5rem',
                  }}
                >
                  {details.name}
                </Text>
                {details.popular && (
                  <Badge variant="filled" color="pink">
                    Most Popular
                  </Badge>
                )}
              </Group>

              <Text color="dimmed" size="sm">
                {details.description}
              </Text>

              <Stack spacing={1}>
                <Group spacing={4}>
                  <Text size="xl" weight={700}>
                    ${details.price}
                  </Text>
                  <Text size="sm" color="dimmed">
                    /month
                  </Text>
                </Group>

                <Text size="xs" color="dimmed">
                  {/* Billed ${details.yearlyPrice} annually */}
                  Get 2 months free when billed annually
                </Text>
              </Stack>

              <Button
                fullWidth
                mt="md"
                variant={activePlan === tier ? 'filled' : 'outline'}
                aria-label={`${activePlan === tier ? 'Current Plan' : cta} - ${details.name} plan`}
                component={
                  activePlan !== tier && paymentLinks[tier as WorkspaceSubscriptionTier]
                    ? 'a'
                    : 'button'
                }
                href={paymentLinks[tier as WorkspaceSubscriptionTier]}
                onClick={() => {
                  if (hasCookieYesAdvertisementConsent()) {
                    try {
                      fbq?.('track', 'StartTrial', {
                        currency: 'USD',
                        value: details.price,
                        predicted_ltv: details.price * 12,
                      });
                    } catch {}
                  }
                }}
              >
                {activePlan === tier ? 'Current Plan' : cta}
              </Button>

              {/* Features section */}
              <Stack spacing={8} mt="md">
                {/* Workspace limit */}
                {/* <PlanFeature
                  label={getPluralizedLabel(
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier].maxWorkspaces,
                    'workspace'
                  )}
                  tooltip="Create separate workspaces to organize different brands, clients, or projects. Each workspace has its own team, settings, and analytics"
                /> */}

                {/* Projects per workspace */}
                <PlanFeature
                  label={`Up to ${getPluralizedLabel(
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier].maxProjects,
                    'project'
                  )}`}
                  tooltip={getWorkspaceTooltip(tier as WorkspaceSubscriptionTier)}
                />

                {/* Keywords per project */}
                <PlanFeature
                  label={`${
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier].maxKeywords
                  } keywords per project`}
                  tooltip={`Total of ${
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier].maxKeywords *
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier].maxProjects *
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier].maxWorkspaces
                  } keywords across all projects`}
                />

                {/* Unlimited mentions */}
                <PlanFeature
                  label="Unlimited mentions"
                  tooltip="No limit on the number of mentions per month. You always get the latest results"
                />

                {/* Team members */}
                <PlanFeature
                  label={`Up to ${
                    WORKSPACE_LIMITS.PAID_TIER[tier as WorkspaceSubscriptionTier]
                      .maxDefaultWorkspaceUsers
                  } team members`}
                  tooltip="Team members are the users who have access to your workspace. You can add additional team members beyond your plan's limit for $20/month per user"
                />

                {tier === 'max' ? (
                  <PlanFeature
                    label="Business Automations"
                    tooltip="Automate your workflow with our advanced automation triggers available only to businesses"
                  />
                ) : (
                  <PlanFeature
                    label="Standard Automations"
                    tooltip="Enjoy our standard automations available on all plans"
                  />
                )}

                {(tier === 'pro' || tier === 'max') && (
                  <PlanFeature
                    label="Webhook support"
                    tooltip="Send automation results to your webhook URL"
                  />
                )}

                {/* Standard features */}
                <PlanFeature
                  label="Workspace analytics"
                  tooltip="Track your workspace's performance and progress with detailed analytics"
                />

                <PlanFeature
                  label="24/7 Support"
                  tooltip="Get help and support from our dedicated team whenever you need it"
                />
              </Stack>
            </Stack>
          </Card>
        ))}

        <Card
          p="xl"
          mih={300}
          shadow="sm"
          sx={(theme) => ({
            width: 300,
            shadow: theme.shadows.xl,
            backgroundColor: theme.colors.dark[7],
            border: `1px solid ${theme.colors.dark[7]}`,
          })}
        >
          <Text
            weight={700}
            sx={{
              fontSize: '1.5rem',
            }}
          >
            Agency or Enterprise?
          </Text>

          <Text size="sm" mt="md">
            <MotionUnstyledButton
              onClick={openEnterpriseChat}
              sx={(t) => ({
                fontWeight: 700,
                fontSize: t.fontSizes.sm,
                color: t.colors.pink[6],
              })}
            >
              Contact us
            </MotionUnstyledButton>{' '}
            to discuss custom pricing and requirements
          </Text>

          <Space h="xl" />

          <Stack spacing="xs">
            <PlanFeature
              label="Custom limits"
              tooltip="Let's talk about your needs and how we can help you"
            />
          </Stack>
        </Card>
      </Group>
    </Box>
  );
}
