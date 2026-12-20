import React from 'react';
import { Stack } from '@mantine/core';
import { useQuery } from 'react-query';
import { IconAlertCircle } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';
import { getInvoices, getInvoicesQueryKey } from '@app/domains/Payment/Payment.api/getInvoices';

import { PaymentInvoice } from './PaymentInvoice';

type Props = {
  opened: boolean;
  onClose: () => void;
};

export const PaymentInvoicesDrawer = ({ opened, onClose }: Props) => {
  const { uid } = useLoggedInUser();
  const allInvoicesQuery = useQuery(getInvoicesQueryKey([]), () => getInvoices(), {
    enabled: !!uid,
    refetchOnWindowFocus: false,
  });

  return (
    <Drawer opened={opened} onClose={onClose} title="All invoices">
      <Stack spacing="md">
        {(() => {
          switch (allInvoicesQuery.status) {
            case 'loading':
            case 'idle':
              return (
                <>
                  <Item.Loading />
                  <Item.Loading />
                  <Item.Loading />
                </>
              );

            case 'error':
              return (
                <Item onClick={() => allInvoicesQuery.refetch()} actionLabel="Retry">
                  <Item.Avatar color="red">
                    <IconAlertCircle />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Error loading invoices</Item.Title>
                    <Item.Description>Click to retry</Item.Description>
                  </Item.Content>
                </Item>
              );

            case 'success':
              if (!allInvoicesQuery.data.length) {
                return (
                  <Item>
                    <Item.Avatar color="yellow">
                      <IconAlertCircle />
                    </Item.Avatar>
                    <Item.Content>
                      <Item.Title>You have no invoices yet</Item.Title>
                      <Item.Description>
                        Your invoices will appear here once you have one
                      </Item.Description>
                    </Item.Content>
                  </Item>
                );
              }

              return (
                <ItemGroup>
                  {allInvoicesQuery.data.map((inv) => (
                    <PaymentInvoice key={inv.id} invoice={inv} />
                  ))}
                </ItemGroup>
              );
            default:
              return null;
          }
        })()}
      </Stack>
    </Drawer>
  );
};
