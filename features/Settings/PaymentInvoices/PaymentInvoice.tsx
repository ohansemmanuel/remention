import React from 'react';
import { capitalize } from 'radash';
import format from 'date-fns/format';
import { Anchor, Indicator } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { LemonsqueezyInvoice } from '@app/domains/Payment/Payment.schema/lemonsqueezy';

import { getInvoiceStatusProperties } from './getInvoiceStatusProperties';

export const PaymentInvoice = ({ invoice }: { invoice: LemonsqueezyInvoice }) => {
  const status = invoice.attributes.status;
  const createdAt = invoice.attributes.created_at;
  const amount = invoice.attributes.total_formatted;
  const invoiceUrl = invoice.attributes.urls?.invoice_url || null;

  const { color, icon } = getInvoiceStatusProperties(status);

  return (
    <Item key={invoice.id}>
      <Indicator color={color} inline size={8} offset={12} position="bottom-end">
        <Item.Avatar>{icon}</Item.Avatar>
      </Indicator>

      <Item.Content>
        <Item.Title>{format(new Date(createdAt), 'MMM d, yyyy')}</Item.Title>
        <Item.Description>
          {' '}
          {`${capitalize(status.replace('_', ' '))} · ${amount}`}
        </Item.Description>
      </Item.Content>

      <Item.Side>
        {invoiceUrl ? (
          <Item.Value variant="secondary">
            <Anchor href={invoiceUrl} target="_blank" fw={600}>
              View invoice
            </Anchor>
          </Item.Value>
        ) : null}
      </Item.Side>
    </Item>
  );
};
