import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { LemonsqueezyInvoice } from '@app/domains/Payment/Payment.schema/lemonsqueezy';

export const getInvoices = async (params?: { limit?: number }): Promise<LemonsqueezyInvoice[]> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const search = params?.limit ? `?limit=${params.limit}` : '';

  const response = await axios.get<{ type: string; data: LemonsqueezyInvoice[] }>(
    `/api/payment/invoices${search}`,
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.data;
};

type Options = Parameters<typeof getInvoices>;

export const getInvoicesQueryKey = (params: Options) => [
  QUERY_KEYS.PAYMENT_INVOICES,
  ...(params || []),
];
