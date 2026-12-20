import { Layout } from '@app/ui-lib/components/Layout';
import PrivacyPolicy from 'features/PrivacyPolicy';
import { withUser } from 'next-firebase-auth';

export default withUser()((props) => (
  <Layout {...props} variant="website">
    <PrivacyPolicy />
  </Layout>
));
