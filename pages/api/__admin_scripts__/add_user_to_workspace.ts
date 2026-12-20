import { z } from 'zod';
import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { checkBasicAuth } from '@app/utils/checkBasicAuth';
import { UserService } from '@app/domains/User/User.service';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';

const log = new Logger({ name: 'admin/add_user_to_workspace' });

// Validation schema for request body
const bodySchema = z.object({
  email: z.string().email('Invalid email address'),
  workspaceId: z.string().min(1, 'Workspace ID is required'),
  role: z.enum(['admin', 'member']).optional().default('member'),
});

const patch = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    // Check basic authentication
    if (!checkBasicAuth(req)) {
      return res.status(401).json({
        message: 'Unauthorized - Invalid credentials',
      });
    }

    const validatedBody = bodySchema.parse(req.body);
    const { workspaceId, email, role } = validatedBody;

    // Check if user exists
    const user = await UserService.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({
        message: 'User not found',
        email,
      });
    }

    log.info('Adding user to workspace', {
      userId: user.uid,
      email,
      workspaceId,
      role,
    });

    // Add user to workspace
    const memberResult = await WorkspaceMemberService.addMember({
      userId: user.uid as UserId,
      email: user.email || email,
      avatar: user.photoURL || null,
      name: user.displayName || email.split('@')[0],
      workspaceId: workspaceId as WorkspaceId,
      role,
    });

    switch (memberResult.type) {
      case 'success':
        log.info('User added to workspace successfully', {
          userId: user.uid,
          email,
          workspaceId,
          role,
          memberId: memberResult.id,
        });

        return res.status(200).json({
          message: 'User added to workspace successfully',
          userId: user.uid,
          email,
          workspaceId,
          role,
          memberId: memberResult.id,
        });

      case 'workspace_user_limit_reached':
        log.warn('Workspace user limit reached', {
          userId: user.uid,
          email,
          workspaceId,
        });

        return res.status(400).json({
          message: 'Workspace user limit reached',
          userId: user.uid,
          email,
          workspaceId,
        });

      default:
        return assertNever(memberResult);
    }
  } catch (error) {
    log.error('Error adding user to workspace:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: 'Validation error',
        errors: error.issues,
      });
    }

    return res.status(500).json({
      message: 'Internal server error',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'PATCH') {
    return patch(req, res);
  }

  return res.status(405).json({
    message: 'Method not allowed',
    allowedMethods: ['PATCH'],
  });
}
