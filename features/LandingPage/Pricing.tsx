import React from 'react';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { CheckoutLinksProvider } from '@app/ui-lib/contexts/CheckoutLinksContext';
import { SubscriptionPlans } from '@app/domains/Workspace/Workspace.components/SubscriptionPlans';
import { Container, Space } from '@mantine/core';
import { SectionHeading } from './SectionHeading';

export default function Pricing() {
  if (!isBillingEnabled()) {
    return null;
  }

  return (
    <Container
      size="lg"
      sx={(t) => ({
        borderRadius: t.radius.lg,
      })}
    >
      <SectionHeading title="Pricing" subtitle="Simple, transparent pricing" />
      <Space h="xl" />
      <Space h="xl" />
      <Space h="xl" />

      <CheckoutLinksProvider
        paymentLinks={{
          starter: '/signup?plan=starter',
          pro: '/signup?plan=pro',
          max: '/signup?plan=max',
          business: '#',
        }}
      >
        <SubscriptionPlans cta="Start free trial" />
      </CheckoutLinksProvider>
      <Space h="200px" />
    </Container>
  );
}
