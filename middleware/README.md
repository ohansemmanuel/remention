# Authentication Middleware

`validateSecretRequest.ts` resolves the signed-in user for an API route. It authenticates only: it does not check what the user may access. Do that in the route with `WorkspaceAccessService` or `checkResourceAccess` (see [API Routes](../docs/GENERAL_ARCHITECTURE.md#api-routes)).

## Usage

Run it with `runMiddleware` (`utils/runMiddleware.ts`) and answer `401` yourself when there is no user. The middleware never sends a response.

```typescript
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  // Authenticated. Now check access to the workspace or project in the request.
}
```

## Exports

### `validateSecretRequest`

Calls back with the user, or with `undefined` when:

- the request has no valid auth cookie and no valid `Authorization: Bearer <Firebase ID token>` header (cookies are tried first),
- the app runs in development (`NODE_ENV=development`) without `FIRESTORE_EMULATOR_HOST`. It logs `Please do not call the production database. Set up your local emulator.`, so local development can't touch a real database by mistake,
- sign-up isn't open and the user belongs to no workspace. Sign-up is closed by default, so this applies unless `OPEN_SIGNUP=true` is set without `ALLOWED_SIGNUP_EMAILS` (`isSignupRestricted()` in `utils/signupAllowlist.ts`). Anyone can create a Firebase Auth account straight from the client SDK, bypassing the sign-up route; this stops such accounts from using the API. The membership check is one cached Redis read per request.

### `validateSecretRequestWithoutWorkspace`

The same, without the workspace membership check. Use it only for routes that grant membership themselves, such as accepting a workspace invite (`pages/api/invites/existing-user.ts`).

## Notes

- The module calls `initializeAuth()` (`utils/initializeAuth.ts`) when it loads, so routes don't need to.
- Pages that render on the server use `withUserTokenSSR` from `next-firebase-auth` instead (see [Page Structure](../docs/FRONTEND_ARCHITECTURE.md#page-structure)).
- Admin scripts (`pages/api/__admin_scripts__/`) don't use this middleware; they use HTTP basic auth through `utils/checkBasicAuth.ts`.
