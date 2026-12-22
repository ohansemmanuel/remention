import { useRouter } from 'next/router';
import { useForm } from '@mantine/form';
import { usePostHog } from 'posthog-js/react';
import { useMutation, useQuery } from 'react-query';
import { showNotification } from '@mantine/notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Burger, Container, Drawer, MediaQuery, useMantineTheme } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';
import { createProject } from '@app/domains/Project/Project.api/createProject';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { updateWorkspaceSettings } from '@app/domains/Workspace/Workspace.api/updateWorkspaceSettings';
import {
  getSuggestedMetadata,
  getSuggestedMetadataQueryKey,
} from '@app/domains/Project/Project.api/getSuggestedMetadata';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

import { OnboardingSidebar } from './OnboardingSidebar';
import { WebsiteStep } from './steps/WebsiteStep';
import { DescriptionStep } from './steps/DescriptionStep';
import { KeywordsStep } from './steps/KeywordsStep';
import { PlatformsStep } from './steps/PlatformsStep';
import { ReplyStyleStep } from './steps/ReplyStyleStep';
import { CompleteStep } from './steps/CompleteStep';
import { OnboardingStep, ONBOARDING_STEPS, OnboardingFormValues } from './types';

type Props = {
  workspace: Workspace;
  workspaceUsage: WorkspaceUsage;
  subscriptionTier?: WorkspaceSubscriptionTier;
};

const AVAILABLE_PLATFORMS = platforms
  .filter((p) => p.type !== 'tiktok' && p.type !== 'instagram')
  .map((p) => p.type);

export const Onboarding = ({ workspace, workspaceUsage, subscriptionTier }: Props) => {
  const theme = useMantineTheme();
  const router = useRouter();
  const posthog = usePostHog();
  const user = useLoggedInUser();
  const stepStartTime = useRef(Date.now());

  const [currentStep, setCurrentStep] = useState<OnboardingStep>('website');
  const [suggestedKeywords, setSuggestedKeywords] = useState<
    {
      value: string;
      query: string;
      ratingFocus: string;
    }[]
  >([]);
  const [creationStatus, setCreationStatus] = useState<'creating' | 'success' | 'error'>(
    'creating'
  );
  const [creationError, setCreationError] = useState<string>();

  const unavailablePlatformIds = workspaceUsage.unavailablePlatforms.map((up) => up.id);
  const disabledPlatformIds = workspace.disabledPlatforms || [];

  const { getUnconfiguredPlatformFeature } = useFeatureFlags();

  const DEFAULT_STARTER_PLATFORMS = ['reddit', 'bsky'];
  const isSelectablePlatform = (p: string) =>
    !disabledPlatformIds.some((disabled) => disabled === p) &&
    !unavailablePlatformIds.includes(p) &&
    getUnconfiguredPlatformFeature(p) === null;
  const defaultEnabledPlatforms = DEFAULT_STARTER_PLATFORMS.filter(isSelectablePlatform);

  const form = useForm<OnboardingFormValues>({
    initialValues: {
      name: '',
      url: '',
      slug: '',
      title: '',
      image: '',
      tone: '',
      keywords: [],
      description: '',
      replyInstruction: '',
      enabledPlatforms: defaultEnabledPlatforms,
    },
  });

  /**
   * Feature flags load after the first render. Drop starter platforms this server
   * can't search (e.g. X/Reddit without Tavily) and fall back to one it can.
   */
  useEffect(() => {
    const current = form.values.enabledPlatforms;
    const configured = current.filter((p) => getUnconfiguredPlatformFeature(p) === null);

    if (configured.length === current.length) return;

    const fallback = AVAILABLE_PLATFORMS.find(isSelectablePlatform);

    form.setFieldValue(
      'enabledPlatforms',
      configured.length > 0 || !fallback ? configured : [fallback]
    );
  }, [getUnconfiguredPlatformFeature]);

  const metadataQuery = useQuery(
    getSuggestedMetadataQueryKey([{ url: form.values.url, name: form.values.name }]),
    () => getSuggestedMetadata({ url: form.values.url, name: form.values.name }),
    {
      retry: false,
      refetchOnWindowFocus: false,
      enabled: currentStep === 'description',
      onSuccess: (data) => {
        const normalizedKeywords = data.data.keywords.map((k) => {
          if (typeof k === 'string') {
            return { value: k, query: '', ratingFocus: '' };
          }
          return {
            query: k.query ?? '',
            value: k.value ?? '',
            ratingFocus: k.ratingFocus ?? '',
          };
        });

        form.setValues({
          title: data.data.title,
          image: data.data.image ?? '',
          keywords: normalizedKeywords.slice(0, 2),
          description: data.data.description,
        });
        setSuggestedKeywords(normalizedKeywords);
      },
      onError: () => {
        form.setValues({
          title: form.values.name,
          image: '',
          keywords: [],
          description: '',
        });
        showNotification({
          color: 'yellow',
          title: 'Could not fetch project details',
          message: 'Please fill in your project details manually',
        });
      },
    }
  );

  const createProjectMutation = useMutation(createProject);

  useEffect(() => {
    posthog?.capture('onboarding_step_viewed', {
      step: currentStep,
      step_index: ONBOARDING_STEPS.indexOf(currentStep),
    });
    stepStartTime.current = Date.now();
  }, [currentStep]);

  const [drawerOpened, { open: openDrawer, close: closeDrawer }] = useDisclosure(false);

  const goToStep = useCallback((step: OnboardingStep) => setCurrentStep(step), []);

  const goToStepMobile = useCallback(
    (step: OnboardingStep) => {
      setCurrentStep(step);
      closeDrawer();
    },
    [closeDrawer]
  );

  const goNext = useCallback(() => {
    const currentIndex = ONBOARDING_STEPS.indexOf(currentStep);

    if (currentIndex < ONBOARDING_STEPS.length - 1) {
      const timeOnStep = Date.now() - stepStartTime.current;
      posthog?.capture('onboarding_step_completed', {
        step: currentStep,
        step_index: currentIndex,
        time_on_step_ms: timeOnStep,
      });
      setCurrentStep(ONBOARDING_STEPS[currentIndex + 1]);
    }
  }, [currentStep]);

  const goPrevious = useCallback(() => {
    const currentIndex = ONBOARDING_STEPS.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(ONBOARDING_STEPS[currentIndex - 1]);
    }
  }, [currentStep]);

  const buildReplyInstruction = (): string | null => {
    const trimmed = form.values.replyInstruction.trim();
    return trimmed || null;
  };

  const handleSubmit = async () => {
    if (user.type !== 'logged-in-user') return;

    setCurrentStep('complete');
    setCreationStatus('creating');

    const formatUrl = (url: string) => {
      if (url.startsWith('https://') || url.startsWith('http://')) return url;
      return `https://${url}`;
    };

    try {
      const disabledPlatforms = AVAILABLE_PLATFORMS.filter(
        (p) => !form.values.enabledPlatforms.includes(p)
      ) as MentionPlatform[];

      // Save platform preferences before creating the project so that
      // keyword-creation workflows use the correct disabled platforms.
      try {
        await updateWorkspaceSettings({
          workspaceId: workspace.id,
          disabledPlatforms,
        });
      } catch (error) {
        // Non-critical: don't block onboarding if this fails
        posthog?.capture('onboarding_platform_settings_failed', {
          workspaceId: workspace.id,
          disabledPlatforms,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      const result = await createProjectMutation.mutateAsync({
        name: form.values.name,
        slug: form.values.slug,
        title: form.values.title,
        createdBy: user.uid,
        workspaceId: workspace.id,
        keywords: form.values.keywords,
        url: formatUrl(form.values.url),
        description: form.values.description,
        replyInstruction: buildReplyInstruction(),
        image: form.values.image ? formatUrl(form.values.image) : null,
      });

      switch (result.type) {
        case 'success': {
          setCreationStatus('success');
          posthog?.capture('onboarding_completed', {
            keywords_count: form.values.keywords.length,
            platforms_count: form.values.enabledPlatforms.length,
            has_reply_instruction: !!form.values.replyInstruction.trim(),
            has_tone: !!form.values.tone,
            tone: form.values.tone || null,
          });
          break;
        }

        case 'slug_already_exists':
          setCreationStatus('error');
          setCreationError(
            'A project with this slug already exists. Please go back and change it.'
          );
          break;

        case 'validation_error':
          setCreationStatus('error');
          setCreationError(result.errors.join(', '));
          break;

        case 'workspace_keyword_limit_reached':
          setCreationStatus('error');
          setCreationError(result.message);
          break;

        case 'workspace_project_limit_reached':
          setCreationStatus('error');
          setCreationError(result.message);
          break;

        case 'unknown_error':
          setCreationStatus('error');
          setCreationError(result.message);
          break;

        default:
          assertNever(result);
      }
    } catch {
      setCreationStatus('error');
      setCreationError('An unexpected error occurred. Please try again.');
      posthog?.capture('onboarding_creation_failed', {
        error: 'unexpected_error',
      });
    }
  };

  const handleGoToDashboard = useCallback(() => {
    if (createProjectMutation.data?.type === 'success') {
      const path = ROUTES.mentions
        .replace(':workspace', workspace.slug)
        .replace(':project', createProjectMutation.data.data.slug);
      router.push(path);
    }
  }, [createProjectMutation.data, workspace.slug, router]);

  const handleRetry = () => {
    setCurrentStep('reply_style');
  };

  const handleExit = () => {
    posthog?.capture('onboarding_exited', {
      exited_at_step: currentStep,
      step_index: ONBOARDING_STEPS.indexOf(currentStep),
    });
    router.push(ROUTES.home);
  };

  const renderStep = () => {
    switch (currentStep) {
      case 'website':
        return <WebsiteStep form={form} workspaceId={workspace.id} onNext={goNext} />;

      case 'description':
        return (
          <DescriptionStep
            form={form}
            onNext={goNext}
            onPrevious={goPrevious}
            metadataQuery={metadataQuery}
          />
        );

      case 'keywords':
        return (
          <KeywordsStep
            form={form}
            maxKeywords={workspaceUsage.maxKeywords}
            subscriptionTier={subscriptionTier}
            suggestedKeywords={suggestedKeywords}
            keywordSuggestionError={metadataQuery.data?.data.keywordSuggestionError ?? null}
            onNext={goNext}
            onPrevious={goPrevious}
          />
        );

      case 'platforms':
        return (
          <PlatformsStep
            form={form}
            unavailablePlatforms={workspaceUsage.unavailablePlatforms.map((p) => p.id)}
            onNext={goNext}
            onPrevious={goPrevious}
          />
        );

      case 'reply_style':
        return (
          <ReplyStyleStep
            form={form}
            isCreating={createProjectMutation.isLoading}
            onSubmit={handleSubmit}
            onPrevious={goPrevious}
          />
        );

      case 'complete':
        return (
          <CompleteStep
            status={creationStatus}
            errorMessage={creationError}
            onGoToDashboard={handleGoToDashboard}
            onRetry={handleRetry}
          />
        );

      default:
        return assertNever(currentStep);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        background: theme.colors.dark[8],
      }}
    >
      <MediaQuery smallerThan="sm" styles={{ display: 'none' }}>
        <Box>
          <OnboardingSidebar currentStep={currentStep} onStepClick={goToStep} onExit={handleExit} />
        </Box>
      </MediaQuery>

      <Drawer
        opened={drawerOpened}
        onClose={closeDrawer}
        size={240}
        withCloseButton={false}
        styles={{
          body: { padding: 0, height: '100%' },
          content: { background: theme.colors.dark[8] },
        }}
      >
        <OnboardingSidebar
          variant="inline"
          currentStep={currentStep}
          onStepClick={goToStepMobile}
          onExit={handleExit}
        />
      </Drawer>

      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          marginLeft: 240,
          [`@media (max-width: ${theme.breakpoints.sm})`]: {
            marginLeft: 0,
          },
        }}
      >
        <MediaQuery largerThan="sm" styles={{ display: 'none' }}>
          <Box
            sx={{
              position: 'fixed',
              top: 0,
              left: 0,
              zIndex: 100,
              padding: theme.spacing.md,
            }}
          >
            <Burger
              size="sm"
              color={theme.colors.gray[5]}
              opened={drawerOpened}
              onClick={openDrawer}
            />
          </Box>
        </MediaQuery>

        <Container size="xs" py="xl">
          {renderStep()}
        </Container>
      </Box>
    </Box>
  );
};
