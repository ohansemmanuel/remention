import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { UserId } from '@app/domains/User/User.types/UserId';
import { EmailDigestMentionStats } from '@app/domains/EmailDigest/EmailDigest.types/EmailDigestStats';

export interface EmailDigestPayload {
  to: string;
  from: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  metadata: {
    workspaceId: WorkspaceId;
    userId: UserId;
    sentAt: number;
  };
}

export interface EmailDigestData {
  userName: string;
  workspaceName: string;
  period: 'daily' | 'weekly';
  // stats within period
  mentionStats: EmailDigestMentionStats;
  links: {
    overview: string;
  };
}
