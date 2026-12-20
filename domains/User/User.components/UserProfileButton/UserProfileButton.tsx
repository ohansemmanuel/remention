import { LayoutActionMsg } from '@app/ui-lib/components/Layout/types';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';

import { useLoggedInUser } from '../../User.hooks/useLoggedInUser';

import { ProfileButton } from './ProfileButton';

export const UserProfileButton = ({
  onMsg,
  workspaces,
}: {
  onMsg: (msg: LayoutActionMsg) => void;
  workspaces: Workspace[];
}) => {
  const user = useLoggedInUser();

  return (
    <ProfileButton
      onMsg={onMsg}
      email={user.email}
      workspaces={workspaces}
      photoURL={user.photoURL}
    />
  );
};
