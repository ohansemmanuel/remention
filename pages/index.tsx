import { withUser, withUserTokenSSR } from 'next-firebase-auth';

import { ROUTES } from '@app/constants/routes';
import { Layout } from '@app/ui-lib/components/Layout';
import { UserId } from '@app/domains/User/User.types/UserId';
import { isLandingPageEnabled } from '@app/utils/isLandingPageEnabled';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';

import { NoWorkspace } from 'features/NoWorkspace';
import { LandingPage } from 'features/LandingPage';

type PageProps = {
  variant: 'landing_page' | 'no_workspace';
};

const renderVariant = (variant: PageProps['variant']): { props: PageProps } => ({
  props: { variant },
});

/**
 * With the landing page off (the default for self-hosted instances), `/` redirects:
 * signed-out visitors to the login page, signed-in users to the app (the same
 * `/onboarding` entry point the login page uses). Signed-in users without a
 * workspace see `NoWorkspace` instead, because `/onboarding` sends them back here.
 */
export const getServerSideProps = withUserTokenSSR()(async ({ user }) => {
  if (isLandingPageEnabled()) {
    return renderVariant('landing_page');
  }

  if (!user?.id) {
    return { redirect: { destination: ROUTES.login, permanent: false } };
  }

  const workspaces = await WorkspaceService.getUserWorkspaces(user.id as UserId);

  if (workspaces.length > 0) {
    return { redirect: { destination: ROUTES.onboarding, permanent: false } };
  }

  return renderVariant('no_workspace');
});

const Home = ({ variant }: PageProps) => {
  if (variant === 'no_workspace') {
    return <NoWorkspace />;
  }

  return (
    <Layout variant="website">
      <LandingPage />
    </Layout>
  );
};

export default withUser<PageProps>()(Home);
