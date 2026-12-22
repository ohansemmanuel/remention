import {
  Box,
  Flex,
  Group,
  Stack,
  Button,
  Header,
  Navbar,
  Space,
  Burger,
  AppShell,
  MediaQuery,
  ScrollArea,
  useMantineTheme,
  getDefaultZIndex,
} from '@mantine/core';
import { Flame, Home2, Folders, Antenna, Settings } from 'tabler-icons-react';
import { Crisp } from 'crisp-sdk-web';
import { useRouter } from 'next/router';
import { getAuth } from 'firebase/auth';
import { AnimatePresence } from 'framer-motion';
import { useDisclosure } from '@mantine/hooks';
import { IconCalendar, IconMessageChatbot, IconMoneybag } from '@tabler/icons-react';
import React, { useState, PropsWithChildren, useCallback, useEffect, useMemo } from 'react';

import { assertNever } from '@app/utils/assertNever';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { ROUTES, URL_PARAMS } from '@app/constants/routes';
import { showNotification } from '@mantine/notifications';
import { DEMO_SCHEDULE_LINK } from '@app/constants/brand';
import { CRISP_WEBSITE_ID } from '@app/constants/publicTokens';
import { UserId } from '@app/domains/User/User.types/UserId';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { signOutAndClearSession } from '@app/domains/Auth/Auth.utils/session';
import { CheckoutLinksProvider } from '@app/ui-lib/contexts/CheckoutLinksContext';
import { AppProvider } from '@app/ui-lib/contexts/AppContext';
import { UserProfileButton } from '@app/domains/User/User.components/UserProfileButton';
import { getLemonsqueezyAppSubscriptionLink } from '@app/domains/Payment/Payment.utils/getLemonsqueezyAppSubscriptionLink';
import { PurchaseCreditsModal } from 'features/Settings/PurchaseCreditsModal';
import { CreditSavingTipsModal } from 'features/Settings/CreditSavingTipsModal';

import Image from 'next/image';
import { Popup } from '../Popup';
import { Select } from '../Select';
import { Textarea } from '../TextArea';
import { MotionBox } from '../MotionBox';

import { Logo } from './Logo';
import { NavLink } from './NavLink';
import { LayoutActionMsg } from './types';
import { ContentContainer } from './ContentContainer';
import { ContentLayoutRoot } from './ContentLayoutRoot';
import { SidebarSocialLinks } from './SidebarSocialLinks';
import { SigningOutContainer } from './SigningOutContainer';
import { BottomLayoutMessage } from './BottomLayoutMessage';
import { mapBottomLayoutMessageStatus } from './mapBottomLayoutMessageStatus';
import { CreditWarningBannerContainer } from './CreditWarningBannerContainer';
import { CreditRingIndicator } from './CreditRingIndicator';
import { SidebarSetupChecklist } from 'features/Overview/Onboarded/SidebarSetupChecklist';

type Props = {
  flush?: boolean;
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
};

const HEADER_HEIGHT = 60;

export const AppLayout = ({
  flush,
  children,
  projects,
  workspace,
  workspaces,
}: PropsWithChildren<Props>) => {
  const auth = getAuth();
  const router = useRouter();
  const theme = useMantineTheme();

  const [opened, setOpened] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackPopupOpen, feedbackPopupCallbacks] = useDisclosure();
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [saveTipsModalOpen, setSaveTipsModalOpen] = useState(false);

  // Credits, purchases and the affiliate program only exist when billing is on
  const billingEnabled = isBillingEnabled();

  const [authState, setAuthState] = useState<{ type: 'logged_out' } | { type: 'logged_in' }>({
    type: 'logged_in',
  });

  const [currentProjectSlug, setCurrentProjectSlug] = useState(
    () => router.query.project?.toString() || null
  );

  const bottomLayoutMessageStatus = useMemo(
    () => mapBottomLayoutMessageStatus({ workspace }),
    [workspace]
  );

  const onMsg = useCallback((msg: LayoutActionMsg) => {
    switch (msg.type) {
      case 'logout_clicked': {
        /**
         * Signs out of Firebase, clears the session cookie and per-user browser
         * state, then fully reloads the login page so nothing from this account
         * stays in memory for the next person using the browser
         */
        setAuthState({ type: 'logged_out' });
        setTimeout(() => {
          signOutAndClearSession();
        }, 300);

        return;
      }

      case 'workspace_clicked': {
        const path = `${ROUTES.plainOverview}?${URL_PARAMS.overview.activeWorkspaceSlug}=${msg.workspace.slug}`;

        router.push(path);
        return;
      }

      default:
        assertNever(msg);
    }
  }, []);

  useEffect(() => {
    if (auth.currentUser && auth.currentUser.email) {
      Crisp.user.setEmail(auth.currentUser.email);
    }
  }, [auth.currentUser]);

  // Handle project change
  useEffect(() => {
    setCurrentProjectSlug(router.query.project?.toString() || null);
  }, [router.query.project]);

  const handleProjectSlugChange = useCallback(
    (slug: string) => {
      // Get the current path segments
      const pathSegments = router.asPath.split('/');
      // Replace the project segment (index 2) with the new project
      pathSegments[2] = slug;
      // Reconstruct the path
      const newPath = pathSegments.join('/');

      // Don't push if the path hasn't changed
      if (newPath === router.asPath) {
        return;
      }

      router.push(newPath);
    },
    [router]
  );

  // Show forced onboarding notification
  useEffect(() => {
    if (router.query[URL_PARAMS.overview.forceOnboarding]) {
      const query = { ...router.query };
      delete query[URL_PARAMS.overview.forceOnboarding];

      // remove the query param from the url by doing a replace
      router.replace({
        query,
      });

      showNotification({
        title: 'Create your first project to continue',
        message: 'Your workspace is already set up. Get started by creating your first project!',
      });
    }
  }, [router.query[URL_PARAMS.overview.forceOnboarding]]);

  const commonPaymentLinkProps = useMemo(() => {
    if (!auth.currentUser?.uid || !auth.currentUser.displayName || !auth.currentUser.email) {
      return null;
    }

    return {
      workspaceId: workspace.id,
      email: auth.currentUser.email,
      uid: auth.currentUser.uid as UserId,
      name: auth.currentUser.displayName,
    };
  }, [workspace.id, auth.currentUser?.uid, auth.currentUser?.displayName, auth.currentUser?.email]);

  const paymentLinks = useMemo(
    () => ({
      max: commonPaymentLinkProps
        ? getLemonsqueezyAppSubscriptionLink({ tier: 'max', ...commonPaymentLinkProps })
        : '/signup?plan=max',
      pro: commonPaymentLinkProps
        ? getLemonsqueezyAppSubscriptionLink({ tier: 'pro', ...commonPaymentLinkProps })
        : '/signup?plan=pro',
      starter: commonPaymentLinkProps
        ? getLemonsqueezyAppSubscriptionLink({ tier: 'starter', ...commonPaymentLinkProps })
        : '/signup?plan=starter',
      business: '#',
    }),
    [commonPaymentLinkProps]
  );

  return (
    <AppShell
      styles={{
        root: {
          background: 'rgb(5, 5, 10)',
        },
        main: {
          paddingTop: 'calc(var(--mantine-header-height, 0px) + 0rem)',
        },
      }}
      navbarOffsetBreakpoint="lg"
      asideOffsetBreakpoint="lg"
      fixed
      navbar={
        <Navbar
          pl="lg"
          hiddenBreakpoint="lg"
          hidden={!opened}
          width={{ sm: 200 }}
          sx={{
            border: 0,
            background: 'rgb(5, 5, 10)',
            zIndex: getDefaultZIndex('modal') - 1,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              padding: '5px 0',
              flexDirection: 'column',
              borderRadius: theme.radius.lg,
              marginBottom: theme.spacing.md,
              background: theme.colors.dark[9],
              height: `calc(100vh - ${HEADER_HEIGHT}px - 10px)`,
            }}
          >
            <ScrollArea
              py="0"
              h={600}
              px="10px"
              type="scroll"
              scrollbarSize={7}
              scrollHideDelay={100}
            >
              <Navbar.Section>
                <NavLink
                  icon={<Home2 size={16} strokeWidth={3} />}
                  label="Overview"
                  pathWithoutEnv={ROUTES.overview}
                />

                <NavLink
                  icon={<Folders size={16} strokeWidth={3} />}
                  label="Sources"
                  pathWithoutEnv={ROUTES.sources}
                />

                <NavLink
                  icon={<Antenna size={16} strokeWidth={3} />}
                  label="Mentions"
                  pathWithoutEnv={ROUTES.mentions}
                />

                <NavLink
                  label="Automations"
                  icon={<Flame size={16} strokeWidth={3} />}
                  pathWithoutEnv={ROUTES.automations}
                />

                <NavLink
                  icon={<Settings size={17} strokeWidth={3} />}
                  label="Settings"
                  pathWithoutEnv={ROUTES.settings}
                />
              </Navbar.Section>

              <Navbar.Section
                mt="xl"
                sx={() => ({ borderTop: `1px solid ${theme.colors.dark[6]}` })}
              >
                <Space h="md" />

                {CRISP_WEBSITE_ID && (
                  <NavLink
                    label="Chat with us"
                    pathWithoutEnv="#"
                    onClick={() => Crisp.chat.open()}
                    icon={<IconMessageChatbot size={16} strokeWidth={3} />}
                  />
                )}

                {billingEnabled && (
                  <NavLink
                    isExternal
                    pathWithoutEnv="#"
                    label="Affiliate Program"
                    icon={<IconMoneybag size={16} strokeWidth={3} />}
                    externalHref="https://remention.lemonsqueezy.com/affiliates"
                  />
                )}

                {DEMO_SCHEDULE_LINK && (
                  <NavLink
                    isExternal
                    pathWithoutEnv="#"
                    label="Schedule a demo"
                    externalHref={DEMO_SCHEDULE_LINK}
                    icon={<IconCalendar size={16} strokeWidth={3} />}
                  />
                )}
              </Navbar.Section>

              {(() => {
                const activeProject = projects.find((p) => p.slug === currentProjectSlug);
                if (!activeProject || !auth.currentUser?.uid) return null;

                return (
                  <SidebarSetupChecklist
                    userId={auth.currentUser.uid}
                    projectId={activeProject.id}
                    workspaceSlug={workspace.slug}
                    projectSlug={activeProject.slug}
                  />
                );
              })()}
            </ScrollArea>

            {/* Sidebar Footer */}
            <Stack mt="auto" p="md" spacing="md" align="center">
              {/* Credit Ring - Hero Element */}
              {billingEnabled && (
                <CreditRingIndicator
                  workspace={workspace}
                  onPurchaseClick={() => setPurchaseModalOpen(true)}
                  onViewDetailsClick={() => {
                    const project = currentProjectSlug || projects[0]?.slug;
                    if (project) {
                      const settingsUrl = ROUTES.settings
                        .replace(':workspace', workspace.slug)
                        .replace(':project', project);
                      router.push(`${settingsUrl}#billing`);
                    }
                  }}
                  onSaveTipsClick={() => setSaveTipsModalOpen(true)}
                />
              )}

              {/* Secondary Actions */}
              <Stack spacing={8} align="center" w="100%">
                <SidebarSocialLinks />

                {/* Feedback (sent via Crisp chat) */}
                {CRISP_WEBSITE_ID && (
                  <Button
                    size="xs"
                    color="indigo"
                    variant="subtle"
                    compact
                    onClick={feedbackPopupCallbacks.open}
                    leftIcon={<IconMessageChatbot size={13} />}
                    sx={{
                      fontWeight: 500,
                    }}
                  >
                    Give feedback
                  </Button>
                )}
              </Stack>
            </Stack>

            <Popup isOpen={feedbackPopupOpen} onClose={feedbackPopupCallbacks.close}>
              <Popup.Header>Talk to us</Popup.Header>
              <Popup.Description>
                Your feedback means everything. Let us know your thoughts!
              </Popup.Description>

              <Popup.Body>
                <Stack align="center">
                  <Textarea
                    minRows={3}
                    maxRows={6}
                    autosize
                    sx={{
                      width: '100%',
                    }}
                    value={feedbackMessage}
                    placeholder="What's on your mind?"
                    onChange={(e) => setFeedbackMessage(e.currentTarget.value)}
                  />

                  <Button
                    fullWidth
                    mt="lg"
                    leftIcon={<IconMessageChatbot size={18} />}
                    onClick={() => {
                      // Send message via Crisp
                      if (feedbackMessage) {
                        $crisp.push([
                          'do',
                          'message:send',
                          ['text', `💬 [Feedback]: ${feedbackMessage}`],
                        ]);
                        $crisp.push(['do', 'chat:open']); // Open chat after sending
                        setFeedbackMessage(''); // Clear input
                        feedbackPopupCallbacks.close(); // Close popup
                      }
                    }}
                  >
                    Send feedback
                  </Button>
                </Stack>
              </Popup.Body>
            </Popup>

            <Navbar.Section px="10px">
              <MediaQuery largerThan="md" styles={{ display: 'none' }}>
                <Box
                  my="md"
                  sx={{
                    paddingTop: theme.spacing.sm,
                  }}
                >
                  {authState.type === 'logged_in' && (
                    <UserProfileButton onMsg={onMsg} workspaces={workspaces} />
                  )}
                </Box>
              </MediaQuery>
            </Navbar.Section>
          </Box>
        </Navbar>
      }
      header={
        <Header
          p="md"
          sx={{
            border: 0,
            background: 'rgb(5, 5, 10)',
          }}
          height={HEADER_HEIGHT}
        >
          <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
            <MediaQuery largerThan="lg" styles={{ display: 'none' }}>
              <Burger
                size="sm"
                mr="3px"
                opened={opened}
                onClick={() => setOpened((o) => !o)}
                color={theme.colors.gray[6]}
                title="Open navigation"
              />
            </MediaQuery>

            <Group
              sx={{
                width: '100%',
              }}
            >
              <Group align="center">
                <Box pl="sm">
                  {/* use standard link and not Next's <Link> */}
                  {/* eslint-disable-next-line */}
                  <a href="/">
                    <MediaQuery largerThan={480} styles={{ display: 'none' }}>
                      <Flex w="fit-content">
                        <Image
                          src="/images/brand/icon.png"
                          alt="Remention"
                          width={23}
                          height={23}
                          style={{
                            maxHeight: '100%',
                          }}
                        />
                      </Flex>
                    </MediaQuery>
                    <MediaQuery smallerThan={480} styles={{ display: 'none' }}>
                      <Flex w="120px">
                        <Logo />
                      </Flex>
                    </MediaQuery>
                  </a>
                </Box>
              </Group>

              <Flex ml="auto" w="fit-content" align="center">
                {projects?.length > 0 ? (
                  <Select
                    size="sm"
                    value={currentProjectSlug}
                    onChange={handleProjectSlugChange}
                    data={projects.map((p) => ({ label: `${p.name}`, value: p.slug }))}
                  />
                ) : null}

                <MediaQuery smallerThan="md" styles={{ display: 'none' }}>
                  {/* Extra div needed for MediaQuery to style the parent container */}
                  <div>
                    {authState.type === 'logged_in' && (
                      <UserProfileButton onMsg={onMsg} workspaces={workspaces} />
                    )}
                  </div>
                </MediaQuery>
              </Flex>
            </Group>
          </div>
        </Header>
      }
    >
      <CheckoutLinksProvider paymentLinks={paymentLinks}>
        <AnimatePresence>
          {authState.type === 'logged_in' ? (
            <AppProvider
              projects={projects}
              workspace={workspace}
              workspaces={workspaces}
              currentProjectSlug={currentProjectSlug}
            >
              {billingEnabled && <CreditWarningBannerContainer />}

              <ContentLayoutRoot
                flush={flush}
                allowBottomLayoutMessage={bottomLayoutMessageStatus.type === 'show'}
              >
                <ContentContainer flush={flush}>{children}</ContentContainer>
              </ContentLayoutRoot>

              {bottomLayoutMessageStatus.type === 'show' && (
                <MotionBox
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  initial={{ scale: 0.9, opacity: 0 }}
                  transition={{
                    delay: 0.1,
                    duration: 0.3,
                  }}
                >
                  <BottomLayoutMessage status={bottomLayoutMessageStatus} />
                </MotionBox>
              )}

              {billingEnabled && (
                <>
                  {/* Purchase Credits Modal - triggered from sidebar ring */}
                  <PurchaseCreditsModal
                    opened={purchaseModalOpen}
                    onClose={() => setPurchaseModalOpen(false)}
                  />

                  {/* Credit Saving Tips Modal - triggered from sidebar ring */}
                  <CreditSavingTipsModal
                    opened={saveTipsModalOpen}
                    onClose={() => setSaveTipsModalOpen(false)}
                  />
                </>
              )}
            </AppProvider>
          ) : (
            <SigningOutContainer />
          )}
        </AnimatePresence>
      </CheckoutLinksProvider>
    </AppShell>
  );
};
