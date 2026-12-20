import { AuthPage } from 'features/AuthPage';
import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

const Page = () => <AuthPage variant="sign_up" />;

export default withUser({
  whenAuthed: AuthAction.REDIRECT_TO_APP,
})(Page);

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.RENDER,
})();
