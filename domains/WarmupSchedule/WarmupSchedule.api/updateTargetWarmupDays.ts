import axios from 'axios';
import { getAuth } from 'firebase/auth';

export const updateTargetWarmupDays = async ({
  platformUserId,
  platform,
  warmupType,
  targetWarmupDays,
}: {
  platformUserId: string;
  platform: 'reddit';
  warmupType: 'default' | 'reddit_karma_builder';
  targetWarmupDays: number;
}): Promise<void> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  await axios.patch(
    '/api/warmup-schedule',
    {
      platformUserId,
      platform,
      warmupType,
      targetWarmupDays,
    },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
};
