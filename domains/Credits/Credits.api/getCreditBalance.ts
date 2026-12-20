import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

export type CreditBalanceData = {
  total: number;
  included: {
    limit: number;
    used: number;
    remaining: number;
  };
  purchased: {
    balance: number;
    used: number;
  };
  bonus: {
    balance: number;
    used: number;
  };
  usagePercentage: number;
};

type GetCreditBalanceResponse = {
  balance: CreditBalanceData;
};

export const getCreditBalance = async (workspaceId: WorkspaceId): Promise<CreditBalanceData> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get<GetCreditBalanceResponse>(
    `/api/credits/balance?workspaceId=${workspaceId}`,
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.balance;
};

type Options = Parameters<typeof getCreditBalance>;

export const getCreditBalanceQueryKey = (options: Options) =>
  [QUERY_KEYS.CREDIT_BALANCE, ...(options || [])] as const;
