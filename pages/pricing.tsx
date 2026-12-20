import { GetServerSideProps } from 'next';
import Pricing from 'features/Pricing';
import { withUser } from 'next-firebase-auth';
import { Layout } from '@app/ui-lib/components/Layout';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';

/**
 * Nothing to buy when billing is disabled (self-hosted mode)
 */
export const getServerSideProps: GetServerSideProps = async () =>
  isBillingEnabled() ? { props: {} } : { redirect: { destination: '/', permanent: false } };

export default withUser()(() => (
  <Layout variant="website">
    <Pricing />
  </Layout>
));
