import {
  rem,
  Text,
  Box,
  Stack,
  Title,
  Group,
  Center,
  Badge,
  Avatar,
  Alert,
  Space,
  Button,
  Tooltip,
  SegmentedControl,
  useMantineTheme,
} from '@mantine/core';
import {
  IconAbc,
  IconLock,
  IconLink,
  IconPlus,
  IconUsers,
  IconSearch,
  IconTicket,
  IconCrown,
  IconArrowUp,
  IconCalendar,
  IconBuilding,
  IconUserPlus,
  IconBriefcase,
  IconInfoCircle,
  IconAlertCircle,
  IconStatusChange,
  IconAlertTriangle,
} from '@tabler/icons-react';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from 'react-query';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import { useUser } from 'next-firebase-auth';
import { useDisclosure } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import { format, formatDistanceToNow, isPast } from 'date-fns';

import {
  getProjectKeywords,
  getProjectKeywordsQueryKey,
} from '@app/domains/Project/Project.api/getProjectKeywords';
import { Item } from '@app/ui-lib/components/Item';
import { PLAN_DETAILS } from '@app/constants/plan';
import { assertNever } from '@app/utils/assertNever';
import { Popup } from '@app/ui-lib/components/Popup';
import { formatLimit } from '@app/utils/formatLimit';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { capitalize } from '@app/ui-lib/utils/capitalize';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { EmailAvatar } from '@app/ui-lib/components/EmailAvatar';
import {
  KeywordAccordion,
  KeywordEntry,
} from '@app/domains/Keyword/Keword.components/KeywordAccordion';
import { Project } from '@app/domains/Project/Project.types/Project';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { ExpandableTextarea } from '@app/ui-lib/components/ExpandableTextarea';
import { updateProject } from '@app/domains/Project/Project.api/updateProject';
import { getSetupStatusQueryKey } from '@app/domains/Project/Project.api/getSetupStatus';
import { LemonsqueezyInvoice } from '@app/domains/Payment/Payment.schema/lemonsqueezy';
import { ManagePlanPopup } from '@app/domains/Payment/Payment.components/ManagePlanPopup';
import { IntegrationSettings } from 'features/Settings/SocialProviders/IntegrationSettings';
import { CreateNewProjectPopup } from '@app/domains/Project/Project.components/CreateNewProject/popup';
import { ProjectLimitsReachedPopup } from '@app/domains/Project/Project.components/ProjectLimitsReached/Popup';
import { DeleteProjectConfirmationPopup } from '@app/domains/Project/Project.components/DeleteProjectConfirmation/Popup';

import { CreditBalance } from './CreditBalance';
import { EditMemberDrawer } from './EditMemberDrawer';
import { WorkspaceEditDrawer } from './WorkspaceEditDrawer';
import { PurchaseCreditsModal } from './PurchaseCreditsModal';
import { UserInterfaceSettings } from './UserInterfaceSettings';
import { CreditSavingTipsModal } from './CreditSavingTipsModal';
import { PaymentInvoice } from './PaymentInvoices/PaymentInvoice';
import { MentionsPlatformSelector } from './MentionsPlatformSelector';
import { PaymentInvoicesDrawer } from './PaymentInvoices/PaymentInvoicesDrawer';
import { EmailPreferencesSettings } from './EmailPreferencesSettings';
import { NotificationChannelSettings } from './NotificationChannelSettings';

import { WorkspaceUsage } from '../../domains/Workspace/Workspace.types/WorkspaceUsage';
import { WorkspaceMember } from '../../domains/Workspace/Workspace.types/WorkspaceMember';
import { isLTDSubscription } from '../../domains/Workspace/Workspace.utils/LTDSubscriptionUtils';
import { SubscriptionPlans } from '../../domains/Workspace/Workspace.components/SubscriptionPlans';
import { SubscriptionPlansPopup } from '../../domains/Workspace/Workspace.components/SubscriptionPlansPopup';
import { InviteWorkspaceMemberPopup } from '../../domains/Workspace/Workspace.components/InviteWorkspaceMemberPopup';

const TIER_LABELS = {
  starter: 'Starter',
  pro: 'Pro',
  max: 'Max',
  business: 'Business',
} as const;

type Props = {
  project: Project;
  workspaceUsage: WorkspaceUsage;
  workspaceMembers: WorkspaceMember[];
  recentInvoices?: LemonsqueezyInvoice[];
};

type SettingsTab = 'billing' | 'project' | 'team' | 'integrations' | 'workspace';

const isSettingsTab = (string: string): string is SettingsTab =>
  ['billing', 'project', 'team', 'integrations', 'workspace'].includes(string);

/**
 * The billing tab (plan, credits, limits, invoices, upgrades) only exists when billing is on
 */
const isAvailableSettingsTab = (tab: string) => tab !== 'billing' || isBillingEnabled();

export const Settings = ({
  project,
  workspaceUsage,
  workspaceMembers,
  recentInvoices = [],
}: Props) => {
  const user = useUser();
  const router = useRouter();
  const theme = useMantineTheme();
  const queryClient = useQueryClient();
  const { projects: allProjects, workspace } = useApp();

  const [activeTab, setActiveTab] = useState<SettingsTab>('project');
  const [upgradePlanModalOpen, setUpgradePlanModalOpen] = useState(false);
  const [inviteMemberModalOpen, { toggle: toggleInviteMemberModalOpen }] = useDisclosure(false);
  const [managePlanPopupOpen, { toggle: toggleManagePlanPopupOpen }] = useDisclosure(false);
  const [ltdDetailsPopupOpen, { toggle: toggleLtdDetailsPopupOpen }] = useDisclosure(false);
  const [deleteProjectPopupOpen, { open: openDeleteProjectPopup, close: closeDeleteProjectPopup }] =
    useDisclosure(false);
  const [isNewProjectModalOpen, { open: openNewProjectModal, close: closeNewProjectModal }] =
    useDisclosure(false);
  const [isInvoicesDrawerOpen, { open: openInvoicesDrawer, close: closeInvoicesDrawer }] =
    useDisclosure(false);

  const [
    isProjectsLimitReachedModalOpen,
    { open: openProjectsLimitReachedModal, close: closeProjectsLimitReachedModal },
  ] = useDisclosure(false);

  const [
    workspaceEditDrawerOpen,
    { open: openWorkspaceEditDrawer, close: closeWorkspaceEditDrawer },
  ] = useDisclosure(false);

  const [memberEditDrawerOpen, { open: openMemberEditDrawer, close: closeMemberEditDrawer }] =
    useDisclosure(false);
  const [selectedMember, setSelectedMember] = useState<WorkspaceMember | null>(null);
  const [
    purchaseCreditsModalOpen,
    { open: openPurchaseCreditsModal, close: closePurchaseCreditsModal },
  ] = useDisclosure(false);

  const [saveTipsModalOpen, { open: openSaveTipsModal, close: closeSaveTipsModal }] =
    useDisclosure(false);

  const currentUserMember = workspaceMembers.find((member) => member.userId === user.id);
  const isCurrentUserAdmin = currentUserMember?.role === 'admin';

  const openCrispChat = () => {
    if (typeof window !== 'undefined' && window.$crisp) {
      window.$crisp.push(['do', 'chat:open']);
    }
  };

  const currentTier =
    workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : null;

  const planLabel =
    workspace.subscription.type === 'NO_CC_TRIAL'
      ? 'Free Trial'
      : `${TIER_LABELS[workspace.subscription.tier]} Plan`;

  const projectSettingsForm = useForm({
    initialValues: {
      description: project.description ?? '',
      keywords: [] as KeywordEntry[],
      replyInstruction: project.replyInstruction ?? '',
    },
    validate: {
      description: (value) =>
        value.length < 10 ? 'Description must be at least 10 characters long' : null,
      keywords: (value) => {
        if (value.length === 0) return 'At least one keyword is required';
        if (value.length > workspaceUsage.maxKeywords) {
          return `You are on the ${currentTier || 'free trial'} plan and can only add up to ${
            workspaceUsage.maxKeywords
          } keywords`;
        }
        return null;
      },
      replyInstruction: (value) => {
        if (value.length > 3000) return 'Reply instruction must be less than 3000 characters long';
        return null;
      },
    },
  });

  const projectKeywordsQuery = useQuery({
    queryKey: getProjectKeywordsQueryKey([project.id]),
    queryFn: () => getProjectKeywords(project.id),
    enabled: !!project.id,
    onSuccess: (data) => {
      projectSettingsForm.setValues({
        keywords: data.data.map((keyword) => ({
          value: keyword.value,
          query: keyword.query || '',
          ratingFocus: keyword.ratingFocus || '',
        })),
      });
    },
    refetchOnWindowFocus: false,
  });

  const [isUpdatingProject, setIsUpdatingProject] = useState(false);
  const [keywordConfigureField, setKeywordConfigureField] = useState<
    'query' | 'ratingFocus' | null
  >(null);

  const handleSubmit = async (values: typeof projectSettingsForm.values) => {
    const t = await user?.getIdToken();

    if (!t) throw new Error('User not authenticated');

    try {
      setIsUpdatingProject(true);
      await updateProject(project.id, {
        token: t,
        description: values.description,
        keywords: values.keywords,
        replyInstruction: values.replyInstruction,
      });

      showNotification({
        color: 'green',
        title: 'Project updated',
        message: 'Project settings updated successfully',
      });

      queryClient.invalidateQueries(getSetupStatusQueryKey(project.id));
    } catch (error) {
      showNotification({
        title: 'Error',
        color: 'red',
        message: error instanceof Error ? error.message : 'Failed to update project settings',
      });
    } finally {
      setIsUpdatingProject(false);
      /**
       * Reload the page to reflect the latest changes
       * Also across the other tabs
       */
      router.reload();
    }
  };

  useEffect(() => {
    const [pathWithQuery, hash] = router.asPath.split('#');
    const queryString = pathWithQuery.split('?')[1] || '';
    const params = new URLSearchParams(queryString);

    if (isSettingsTab(hash) && isAvailableSettingsTab(hash)) {
      setActiveTab(hash);
    }

    const hasActionParams = params.has('scrollTo') || params.has('configure');

    const scrollTarget = params.get('scrollTo');
    if (scrollTarget) {
      setTimeout(() => {
        const el = document.getElementById(scrollTarget);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }

    const configureParam = params.get('configure');
    if (configureParam === 'query' || configureParam === 'ratingFocus') {
      setKeywordConfigureField(configureParam);
      setTimeout(() => {
        const el = document.getElementById('keywords-settings');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 500);
    }

    if (hasActionParams) {
      const basePath = pathWithQuery.split('?')[0];
      const cleanUrl = hash ? `${basePath}#${hash}` : basePath;
      router.replace(cleanUrl, undefined, { shallow: true });
    }
  }, [router.asPath]);

  const isProjectsLimitReached = workspaceUsage.currentProjects >= workspaceUsage.maxProjects;

  const subscriptionTier =
    workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : undefined;

  const renderContent = (tab: SettingsTab) => {
    switch (tab) {
      case 'billing':
        return (
          <FadeIn key={tab}>
            <Stack spacing={rem(40)}>
              <SubscriptionPlansPopup
                isOpen={upgradePlanModalOpen}
                activePlan={currentTier ?? undefined}
                onClose={() => setUpgradePlanModalOpen(false)}
              />

              <Stack spacing="xs">
                <Group position="apart">
                  <Title order={2} size="h5" opacity={0.9}>
                    Current Plan
                  </Title>

                  {isLTDSubscription(workspace.subscription) && (
                    <TranslucentButton
                      size="xs"
                      variant="outline"
                      onClick={toggleLtdDetailsPopupOpen}
                      rightIcon={<IconInfoCircle size={16} color={theme.colors.pink[5]} />}
                    >
                      Lifetime plan details
                    </TranslucentButton>
                  )}
                </Group>

                {workspace.subscription.type === 'NO_CC_TRIAL' ? (
                  <Group align="center">
                    <Badge
                      size="md"
                      sx={{
                        alignSelf: 'flex-start',
                      }}
                    >
                      {planLabel}
                    </Badge>
                  </Group>
                ) : (
                  <Stack
                    p="md"
                    spacing={2}
                    sx={(t) => ({
                      borderRadius: t.radius.xl,
                      backgroundImage: t.fn.gradient({ from: 'indigo', to: 'orange', deg: 45 }),
                    })}
                  >
                    <Group>
                      <Group>
                        <Badge
                          size="md"
                          color="dark"
                          sx={{
                            alignSelf: 'flex-start',
                          }}
                        >
                          {planLabel} {isLTDSubscription(workspace.subscription) && '- Lifetime'}
                        </Badge>
                      </Group>

                      <Button
                        compact
                        ml="auto"
                        size="xs"
                        color="dark.9"
                        onClick={toggleManagePlanPopupOpen}
                        leftIcon={<IconStatusChange size={rem(16)} />}
                      >
                        Manage plan
                      </Button>
                    </Group>

                    <Text size="sm" color="gray.4" pl="xs" fw={500}>
                      {PLAN_DETAILS[currentTier as keyof typeof PLAN_DETAILS].subDescription}
                    </Text>
                  </Stack>
                )}

                {workspace.subscription.type === 'NO_CC_TRIAL' && (
                  <>
                    <Group spacing={4}>
                      <Text size="sm" color="dimmed">
                        {isPast(new Date(workspace.subscription.trialEndsAt))
                          ? `Expired on ${format(
                              new Date(workspace.subscription.trialEndsAt),
                              'MMM d, yyyy'
                            )}`
                          : `Expires in ${formatDistanceToNow(
                              new Date(workspace.subscription.trialEndsAt)
                            )}`}
                      </Text>
                    </Group>

                    <TranslucentButton
                      size="sm"
                      color="pink"
                      variant="outline"
                      leftIcon={<IconArrowUp size={rem(16)} />}
                      onClick={() => setUpgradePlanModalOpen(true)}
                      sx={{
                        alignSelf: 'flex-start',
                      }}
                    >
                      Upgrade now
                    </TranslucentButton>
                  </>
                )}
              </Stack>

              <Stack spacing="md">
                <Stack spacing={4}>
                  <Title order={2} size="h5" opacity={0.9}>
                    AI Credits
                  </Title>
                  <Text size="sm" color="dimmed">
                    Track and manage your AI credit usage. Credits are consumed when using AI
                    features like reply generation, mention enrichment, and automations.
                  </Text>
                </Stack>

                <CreditBalance
                  onPurchaseClick={openPurchaseCreditsModal}
                  onSaveTipsClick={openSaveTipsModal}
                />
              </Stack>

              <Stack spacing="md">
                <ItemGroup title="Plan limits">
                  <Item>
                    <Item.Avatar>
                      <IconBriefcase size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Projects</Item.Title>
                      <Item.Description>
                        Organize your work into distinct projects to track performance, and measure
                        success across different initiatives or campaigns
                      </Item.Description>
                    </Item.Content>
                    <Item.Side>
                      <Item.Value variant="primary">Max projects per workspace</Item.Value>
                      <Item.Value variant="secondary" fw={700} fz="lg">
                        {formatLimit(workspaceUsage.maxProjects)}
                      </Item.Value>
                    </Item.Side>
                  </Item>

                  <Item>
                    <Item.Avatar>
                      <IconSearch size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Keywords</Item.Title>
                      <Item.Description>
                        Track mentions of your brand, competitors, and industry keywords
                      </Item.Description>
                    </Item.Content>
                    <Item.Side>
                      <Item.Value variant="primary">Max keywords per project</Item.Value>
                      <Item.Value variant="secondary" fw={700} fz="lg">
                        {formatLimit(workspaceUsage.maxKeywords)}
                      </Item.Value>
                    </Item.Side>
                  </Item>

                  <Item>
                    <Item.Avatar>
                      <IconUsers size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Team Members</Item.Title>
                      <Item.Description>
                        Collaborate effectively by inviting team members to your workspace
                      </Item.Description>
                    </Item.Content>
                    <Item.Side>
                      <Item.Value variant="primary">Max team members per workspace</Item.Value>
                      <Item.Value variant="secondary" fw={700} fz="lg">
                        {formatLimit(workspaceUsage.maxDefaultWorkspaceUsers)}
                      </Item.Value>
                    </Item.Side>
                  </Item>
                </ItemGroup>

                {workspaceUsage.unavailablePlatforms.length > 0 && (
                  <Item
                    onClick={() => {
                      setUpgradePlanModalOpen(true);
                    }}
                    actionLabel="Get access to these platforms"
                  >
                    <Item.Avatar color="red">
                      <IconAlertCircle size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Unavailable Platforms</Item.Title>
                      <Item.Description>
                        {workspaceUsage.unavailablePlatforms.map((p) => p.label).join(', ')}
                      </Item.Description>
                    </Item.Content>
                  </Item>
                )}
              </Stack>

              {recentInvoices.length > 0 && (
                <Stack spacing="xs">
                  <Group position="apart">
                    <Title order={2} size="h5" opacity={0.9}>
                      Recent invoices
                    </Title>

                    <TextButton onClick={openInvoicesDrawer}>See all</TextButton>
                  </Group>

                  <ItemGroup>
                    {recentInvoices.map((inv) => (
                      <PaymentInvoice key={inv.id} invoice={inv} />
                    ))}
                  </ItemGroup>
                </Stack>
              )}

              {workspace.subscription.type === 'NO_CC_TRIAL' ||
              (workspace.subscription.type === 'PAID_TIER' &&
                workspace.subscription.tier !== 'business') ? (
                <Stack spacing="md">
                  <Title order={2} size="h5" opacity={0.9} id="upgrade-plan">
                    Upgrade Plan
                  </Title>

                  <Text color="dimmed" size="sm">
                    Upgrade your plan to get access to more features and limits
                  </Text>

                  {isLTDSubscription(workspace.subscription) && (
                    <Alert mb="md" color="yellow" icon={<IconAlertTriangle size={50} />}>
                      You are on a lifetime plan. Upgrading will switch you to a regular plan. Need
                      help?{' '}
                      <TextButton onClick={openCrispChat} size="inherit" color="light">
                        Contact us
                      </TextButton>
                    </Alert>
                  )}

                  <SubscriptionPlans activePlan={currentTier ?? undefined} />
                </Stack>
              ) : null}
            </Stack>
          </FadeIn>
        );

      case 'project': {
        if (!project) return null;
        const cleanUrl = project.url
          .replace('https://', '')
          .replace('http://', '')
          .replace('www.', '');

        return (
          <FadeIn key={tab}>
            <Stack spacing={rem(40)}>
              <Stack spacing="md">
                <Group position="apart">
                  <Title order={2} size="h5" opacity={0.9}>
                    Project Details
                  </Title>

                  <TranslucentButton
                    size="xs"
                    color="pink"
                    onClick={() => {
                      if (isProjectsLimitReached) {
                        openProjectsLimitReachedModal();
                      } else {
                        openNewProjectModal();
                      }
                    }}
                    leftIcon={<IconPlus size={18} />}
                  >
                    New Project
                  </TranslucentButton>
                </Group>

                <ItemGroup>
                  <Item>
                    <Item.Avatar>
                      <IconBriefcase size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Name</Item.Title>
                      <Item.Description>{project.name}</Item.Description>
                    </Item.Content>
                  </Item>

                  <Item>
                    <Item.Avatar color="white">
                      <Avatar src={`${GOOGLE_FAVICON_URL}${cleanUrl}`} size="100%" radius="50%">
                        {project.name[0].toUpperCase()}
                      </Avatar>
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Website</Item.Title>
                      <Item.Description>{cleanUrl}</Item.Description>
                    </Item.Content>
                  </Item>

                  <Item>
                    <Item.Avatar>
                      <IconAbc size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Title</Item.Title>
                      <Item.Description>{project.title}</Item.Description>
                    </Item.Content>
                  </Item>

                  <Item>
                    <Item.Avatar>
                      <IconLink size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Slug</Item.Title>
                      <Item.Description>{project.slug}</Item.Description>
                    </Item.Content>
                  </Item>
                </ItemGroup>
              </Stack>

              <GentleFade delay={0.7}>
                <Stack spacing="md">
                  <Title order={2} size="h5" opacity={0.9}>
                    Editable Settings
                  </Title>

                  <form onSubmit={projectSettingsForm.onSubmit(handleSubmit)}>
                    <Stack spacing="md">
                      <Box>
                        <ExpandableTextarea
                          required
                          minRows={10}
                          label="Description"
                          popupTitle="Edit Description"
                          popupDescription="Project description"
                          placeholder="Project description"
                          {...projectSettingsForm.getInputProps('description')}
                        />
                      </Box>

                      <Box id="reply-instruction">
                        <Textarea
                          size="sm"
                          minRows={5}
                          label="Reply Instruction"
                          placeholder="Custom instructions for AI replies (e.g., Always reply in French. Do this, not that)"
                          {...projectSettingsForm.getInputProps('replyInstruction')}
                        />
                      </Box>

                      <Box id="keywords-settings">
                        {(() => {
                          switch (projectKeywordsQuery.status) {
                            case 'idle':
                            case 'loading':
                              return <Item.Loading />;

                            case 'error':
                              return (
                                <Item
                                  onClick={() => projectKeywordsQuery.refetch()}
                                  actionLabel="Retry"
                                >
                                  <Item.Avatar>
                                    <IconAlertCircle />
                                  </Item.Avatar>
                                  <Item.Content>
                                    <Item.Title>Error loading keywords</Item.Title>
                                    <Item.Description>
                                      An error occurred while loading the keywords for this project
                                    </Item.Description>
                                  </Item.Content>
                                </Item>
                              );

                            case 'success':
                              return (
                                <KeywordAccordion
                                  keywords={projectSettingsForm.values.keywords}
                                  maxKeywords={workspaceUsage.maxKeywords}
                                  onChange={(keywords) => {
                                    projectSettingsForm.setFieldValue('keywords', keywords);
                                    projectSettingsForm.clearFieldError('keywords');
                                  }}
                                  error={projectSettingsForm.errors.keywords as string | null}
                                  initialExpandField={keywordConfigureField}
                                />
                              );

                            default:
                              return assertNever(projectKeywordsQuery);
                          }
                        })()}
                      </Box>

                      <Button type="submit" fullWidth my="xl" loading={isUpdatingProject}>
                        Save Changes
                      </Button>
                    </Stack>
                  </form>
                </Stack>
              </GentleFade>

              {/* Only workspace admins can delete projects */}
              {isCurrentUserAdmin && (
                <GentleFade delay={1.0}>
                  <Stack spacing="md">
                    <Title order={2} size="h4" opacity={0.9} color="red.5">
                      Danger Zone
                    </Title>

                    <Alert
                      color="red"
                      variant="outline"
                      sx={{
                        background: 'transparent',
                      }}
                    >
                      <Group spacing="sm" noWrap>
                        <Stack spacing={2}>
                          <Text size="sm" weight={600}>
                            Delete this project
                          </Text>
                          <Text size="sm">
                            Once you delete a project, there is no going back. Please be certain.
                          </Text>
                        </Stack>

                        <TranslucentButton
                          ml="auto"
                          size="sm"
                          color="red"
                          onClick={openDeleteProjectPopup}
                          leftIcon={<IconAlertTriangle size={16} />}
                        >
                          Delete this project
                        </TranslucentButton>
                      </Group>
                    </Alert>
                  </Stack>
                </GentleFade>
              )}
            </Stack>
          </FadeIn>
        );
      }

      case 'team':
        return (
          <FadeIn key={tab}>
            <Stack spacing={rem(40)}>
              <Group>
                <Stack spacing="xs" mr="auto">
                  <Title order={2} size="h5" opacity={0.9}>
                    Team
                  </Title>
                  <Text color="dimmed" size="sm">
                    Teammates that have access to this workspace
                  </Text>
                </Stack>

                {workspaceUsage.maxDefaultWorkspaceUsers === workspaceMembers.length ? (
                  <Tooltip
                    withinPortal
                    multiline
                    maw={300}
                    color="dark.6"
                    label={`Max team members reached. You are on the ${
                      currentTier || 'free trial'
                    } plan and can only add up to ${
                      workspaceUsage.maxDefaultWorkspaceUsers
                    } team member${workspaceUsage.maxDefaultWorkspaceUsers > 1 ? 's' : ''}`}
                  >
                    <TranslucentButton leftIcon={<IconLock size={rem(16)} />} color="gray">
                      Invite
                    </TranslucentButton>
                  </Tooltip>
                ) : (
                  <TranslucentButton
                    leftIcon={<IconUserPlus size={rem(16)} />}
                    onClick={toggleInviteMemberModalOpen}
                  >
                    Invite
                  </TranslucentButton>
                )}
              </Group>

              <ItemGroup>
                {workspaceMembers.map((member) => (
                  <Item
                    key={member.userId}
                    {...(isCurrentUserAdmin && {
                      onClick: () => {
                        setSelectedMember(member);
                        openMemberEditDrawer();
                      },
                      actionLabel: 'Edit',
                    })}
                  >
                    <Item.Avatar>
                      <EmailAvatar
                        size={40}
                        email={member.email}
                        label={member.name}
                        withDefaultImage
                      />
                    </Item.Avatar>

                    <Item.Content>
                      <Item.Title>{member.name}</Item.Title>
                      {isCurrentUserAdmin ? (
                        <Item.Description>
                          {member.email} · {capitalize(member.role)}
                        </Item.Description>
                      ) : (
                        <Item.Description>{member.email}</Item.Description>
                      )}
                    </Item.Content>

                    {!isCurrentUserAdmin && (
                      <Item.Side>
                        <Item.Value variant="primary">{capitalize(member.role)}</Item.Value>
                        <Item.Value variant="secondary">Role</Item.Value>
                      </Item.Side>
                    )}
                  </Item>
                ))}
              </ItemGroup>
            </Stack>
          </FadeIn>
        );

      case 'integrations':
        return (
          <FadeIn key={tab}>
            <IntegrationSettings workspaceId={workspace.id} projectId={project.id} />
          </FadeIn>
        );

      case 'workspace':
        return (
          <FadeIn key={tab}>
            <Stack spacing={rem(40)}>
              <Stack spacing="md">
                <Title order={2} size="h5" opacity={0.9}>
                  Workspace Settings
                </Title>

                <ItemGroup>
                  <Item
                    {...(isCurrentUserAdmin && {
                      onClick: () => {
                        openWorkspaceEditDrawer();
                      },
                      actionLabel: 'Edit',
                    })}
                  >
                    <Item.Avatar>
                      <IconBuilding size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Workspace Name</Item.Title>
                      <Item.Description>{workspace.name}</Item.Description>
                    </Item.Content>
                  </Item>
                </ItemGroup>

                <Space h="xl" />

                <UserInterfaceSettings />

                <Space h="xl" />

                <EmailPreferencesSettings />

                <Space h="xl" />

                <NotificationChannelSettings projectId={project.id} workspaceId={workspace.id} />

                <Space h="xl" />

                <MentionsPlatformSelector
                  workspaceId={workspace.id}
                  initiallyDisabled={workspace.disabledPlatforms || []}
                  disabledByPlan={workspaceUsage.unavailablePlatforms.map((p) => p.id)}
                />
              </Stack>
            </Stack>
          </FadeIn>
        );

      default:
        return assertNever(tab);
    }
  };

  return (
    <>
      <Stack spacing="xl">
        <Center>
          <SegmentedControl
            size="sm"
            radius="xl"
            value={activeTab}
            onChange={(value: SettingsTab) => {
              setActiveTab(value);

              router.replace(`${router.asPath.split('#')[0]}#${value}`, undefined, {
                shallow: true,
              });
            }}
            data={[
              { label: 'Project', value: 'project', disabled: !project },
              { label: 'Billing', value: 'billing' },
              { label: 'Integrations', value: 'integrations' },
              { label: 'Team', value: 'team' },
              { label: 'Workspace', value: 'workspace' },
            ].filter((tab) => isAvailableSettingsTab(tab.value))}
          />
        </Center>
        {renderContent(activeTab)}
      </Stack>

      <PaymentInvoicesDrawer opened={isInvoicesDrawerOpen} onClose={closeInvoicesDrawer} />

      <WorkspaceEditDrawer
        workspace={workspace}
        isOpen={workspaceEditDrawerOpen}
        onClose={closeWorkspaceEditDrawer}
        onSuccess={() => {
          closeWorkspaceEditDrawer();
          router.reload();
        }}
      />

      <EditMemberDrawer
        member={selectedMember}
        workspace={workspace}
        allProjects={allProjects}
        isOpen={memberEditDrawerOpen}
        onClose={() => {
          closeMemberEditDrawer();
          setSelectedMember(null);
        }}
        onSuccess={() => {
          closeMemberEditDrawer();
          setSelectedMember(null);
          router.reload();
        }}
      />

      <InviteWorkspaceMemberPopup
        workspace={workspace}
        workspaceUsage={workspaceUsage}
        isOpen={inviteMemberModalOpen}
        canRegenerateInviteLink={isCurrentUserAdmin}
        onClose={() => {
          toggleInviteMemberModalOpen();
        }}
      />

      <ManagePlanPopup
        isOpen={managePlanPopupOpen}
        onClose={() => {
          toggleManagePlanPopupOpen();
        }}
      />

      <Popup size="md" isOpen={ltdDetailsPopupOpen} onClose={toggleLtdDetailsPopupOpen}>
        <Popup.Header>Lifetime Deal Details</Popup.Header>
        <Popup.Description>Your lifetime deal information and benefits</Popup.Description>

        <Popup.Body>
          {isLTDSubscription(workspace.subscription) &&
            workspace.subscription.type === 'PAID_TIER' &&
            workspace.subscription.ltd && (
              <ItemGroup>
                <Item>
                  <Item.Avatar>
                    <IconBuilding size={rem(24)} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Partner</Item.Title>
                    <Item.Description fw={600}>
                      {workspace.subscription.ltd.partner.charAt(0).toUpperCase() +
                        workspace.subscription.ltd.partner.slice(1)}
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Item>
                  <Item.Avatar>
                    <IconCrown size={rem(24)} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Lifetime Tier</Item.Title>
                    <Item.Description fw={600}>
                      {workspace.subscription.ltd.tier.replace('-', ' ').toUpperCase()}
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Item>
                  <Item.Avatar>
                    <IconCalendar size={rem(24)} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Activated</Item.Title>
                    <Item.Description fw={600}>
                      {format(new Date(workspace.createdAt), 'MMM d, yyyy')}
                    </Item.Description>
                  </Item.Content>
                </Item>

                {workspace.subscription.ltd.redemptionCode && (
                  <Item>
                    <Item.Avatar>
                      <IconTicket size={rem(24)} />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>Redemption Code</Item.Title>
                      <Item.Description fw={600}>
                        {workspace.subscription.ltd.redemptionCode}
                      </Item.Description>
                    </Item.Content>
                  </Item>
                )}
              </ItemGroup>
            )}
        </Popup.Body>
      </Popup>

      <CreateNewProjectPopup
        workspace={workspace}
        isOpen={isNewProjectModalOpen}
        onClose={closeNewProjectModal}
        subscriptionTier={subscriptionTier}
        maxKeywords={workspaceUsage.maxKeywords}
      />

      <ProjectLimitsReachedPopup
        subscriptionTier={subscriptionTier}
        isOpen={isProjectsLimitReachedModalOpen}
        onClose={closeProjectsLimitReachedModal}
        maxProjects={workspaceUsage.maxProjects}
      />

      {project && (
        <DeleteProjectConfirmationPopup
          project={project}
          isOpen={deleteProjectPopupOpen}
          onClose={closeDeleteProjectPopup}
        />
      )}

      <PurchaseCreditsModal opened={purchaseCreditsModalOpen} onClose={closePurchaseCreditsModal} />
      <CreditSavingTipsModal opened={saveTipsModalOpen} onClose={closeSaveTipsModal} />
    </>
  );
};
