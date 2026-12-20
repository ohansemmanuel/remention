import { Layout } from '@app/ui-lib/components/Layout';
import TermsOfService from 'features/TermsOfService';
import { withUser } from 'next-firebase-auth';

export default withUser()((props) => (
  <Layout {...props} variant="website">
    <TermsOfService />
  </Layout>
));
