import { IconCash, IconClock, IconReceipt2, IconX } from '@tabler/icons-react';
import { LemonsqueezyInvoice } from '@app/domains/Payment/Payment.schema/lemonsqueezy';

export const getInvoiceStatusProperties = (status: LemonsqueezyInvoice['attributes']['status']) => {
  switch (status) {
    case 'paid':
      return { color: 'green', icon: <IconCash size={25} /> };

    case 'pending':
      return { color: 'yellow', icon: <IconClock size={25} /> };

    case 'refunded':
    case 'partial_refund':
      return { color: 'blue', icon: <IconReceipt2 size={25} /> };

    case 'void':
      return { color: 'gray', icon: <IconX size={25} /> };

    default:
      return { color: 'gray', icon: <IconReceipt2 size={25} /> };
  }
};
