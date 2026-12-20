import { NextApiRequest, NextApiResponse } from 'next';
import { setAuthCookies, verifyIdToken } from 'next-firebase-auth';

import { rateLimit } from '@app/utils/rateLimit';
import { UserId } from '@app/domains/User/User.types/UserId';
import { queueLoginTracking } from '@app/utils/queueLoginTracking';

import { initializeAuth } from '../../utils/initializeAuth';

initializeAuth();

/**
 * Rate limit login tracking to 1 per 20 minutes per user
 * This is relevant as the endpoint is called multiple times per login
 */
const loginTrackingRateLimit = rateLimit(1, '20 m');

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    await setAuthCookies(req, res, {});

    // Queue login tracking to run asynchronously
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.replace(/^Bearer /, '');

      if (token) {
        const user = await verifyIdToken(token);

        if (user?.id) {
          const userId = user.id as UserId;

          // Check rate limit before queuing login tracking
          const { success: rateLimitPassed } = await loginTrackingRateLimit.limit(userId);

          if (rateLimitPassed) {
            // Queue the tracking work to be done asynchronously
            const queueResult = await queueLoginTracking({
              userId,
              authToken: token,
              userEmail: user.email || undefined,
              userDisplayName: user.displayName || undefined,
              userAgent: req.headers['user-agent'] || undefined,
            });

            if (queueResult.type === 'error') {
              console.error('Failed to queue login tracking:', queueResult.error);
              // Don't fail the login if queuing fails
            } else {
              console.log(`Successfully queued login tracking for user: ${userId}`);
            }
          } else {
            console.log(`Login tracking rate limited for user: ${userId}`);
          }
        }
      }
    } catch (trackingError) {
      // Don't fail the login if tracking setup fails
      console.error('Failed to setup login tracking:', trackingError);
    }
  } catch (e) {
    return res.status(500).json({ error: 'Unexpected error.' });
  }
  return res.status(200).json({ success: true });
};

export default handler;
