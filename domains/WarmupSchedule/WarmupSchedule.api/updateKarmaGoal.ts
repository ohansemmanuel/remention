import axios from 'axios';
import { getAuth } from 'firebase/auth';

export const updateKarmaGoal = async ({
  platformUserId,
  platform,
  karmaGoal,
}: {
  platformUserId: string;
  platform: 'reddit';
  karmaGoal: number;
}): Promise<void> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  await axios.patch(
    '/api/warmup-schedule',
    {
      platformUserId,
      platform,
      warmupType: 'reddit_karma_builder',
      karmaGoal,
    },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
};
