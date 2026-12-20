import Head from 'next/head';
import { useCallback } from 'react';
import { MotionConfig } from 'framer-motion';
import { GetServerSideProps } from 'next/types';
import { Box, MantineProvider, useMantineTheme } from '@mantine/core';
import { withUser, AuthAction } from 'next-firebase-auth';
import { ReactFlowProvider, useReactFlow } from '@xyflow/react';

import { AppProvider } from '@app/ui-lib/contexts/AppContext';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { AutomationCanvas } from '@app/domains/Automations/Automations.components/AutomationCanvas';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { isValidAutomationScreenshotToken } from '@app/domains/Automations/Automation.utils/automationScreenshotToken';

import '@xyflow/react/dist/style.css';

interface ScreenshotPageProps {
  automation: Automation;
}

function AutomationScreenshotCanvas({ automation }: { automation: Automation | null }) {
  const theme = useMantineTheme();
  const { fitView } = useReactFlow();

  const handleInit = useCallback(() => {
    // Fit view with some padding and animation for better screenshots
    setTimeout(() => {
      fitView({});
    }, 100);
  }, [fitView]);

  if (!automation) {
    return (
      <Box
        style={{
          width: '100vw',
          color: 'white',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: theme.colors.dark[7],
        }}
      >
        Automation not found
      </Box>
    );
  }

  return (
    <Box style={{ width: '100vw', height: '100vh', background: theme.colors.dark[7] }}>
      <MotionConfig reducedMotion="always">
        <AutomationCanvas
          nodes={automation.flow.nodes}
          edges={automation.flow.edges}
          onNodesChange={() => {}} // No-op for screenshot view
          onEdgesChange={() => {}} // No-op for screenshot view
          onInit={handleInit}
        />
      </MotionConfig>
    </Box>
  );
}

const FAKE_SLUG = 'screenshot_view';
const FAKE_PROJECTS = [{ slug: 'screenshot_view', name: 'Screenshot View', id: 'screenshot_view' }];
const FAKE_WORKSPACE = { slug: 'screenshot_view', name: 'Screenshot View', id: 'screenshot_view' };

export function AutomationScreenshotPage({ automation }: ScreenshotPageProps) {
  return (
    <>
      <Head>
        <title>Automation Preview</title>
        <meta name="robots" content="noindex, nofollow" />
        <style jsx global>
          {`
            body {
              margin: 0;
              padding: 0;
              overflow: hidden;
              background: rgb(5, 5, 10) !important;
            }
            html,
            body,
            #__next {
              height: 100vh;
              width: 100vw;
            }
            /* Hide any Firebase emulator warnings */
            .firebase-emulator-warning {
              display: none !important;
            }
            /* Disable all animations for consistent screenshot rendering */
            *,
            *::before,
            *::after {
              animation-duration: 0s !important;
              animation-delay: 0s !important;
              transition-duration: 0s !important;
              transition-delay: 0s !important;
            }
          `}
        </style>
      </Head>

      <MantineProvider
        theme={{
          colorScheme: 'dark',
          defaultRadius: 'lg',
          primaryColor: 'pink',
          transitionTimingFunction: 'ease-in-out',
        }}
        withGlobalStyles
        withNormalizeCSS
      >
        <ReactFlowProvider>
          <AppProvider
            // @ts-expect-error
            projects={FAKE_PROJECTS}
            // @ts-expect-error
            workspace={FAKE_WORKSPACE}
            workspaces={[]}
            currentProjectSlug={FAKE_SLUG}
          >
            <AutomationScreenshotCanvas automation={automation} />
          </AppProvider>
        </ReactFlowProvider>
      </MantineProvider>
    </>
  );
}

export const getServerSideProps: GetServerSideProps<ScreenshotPageProps> = async (context) => {
  const { id } = context.params!;

  if (!id || typeof id !== 'string') {
    return {
      notFound: true,
    };
  }

  /**
   * Only the automation preview image job (which signs the URL) may render this page
   */
  if (!isValidAutomationScreenshotToken(id, context.query.token)) {
    return {
      notFound: true,
    };
  }

  try {
    const result = await AutomationService.getAutomationById(id as AutomationId);

    if (result.type === 'automation_not_found') {
      return {
        notFound: true,
      };
    }

    return {
      props: {
        automation: result.data,
      },
    };
  } catch (error) {
    console.error('Error fetching automation for screenshot:', error);

    return {
      notFound: true,
    };
  }
};

export default withUser<ScreenshotPageProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.RENDER,
})(AutomationScreenshotPage);
