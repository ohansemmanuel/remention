import React from 'react';
import Head from 'next/head';
import { DefaultSeo } from 'next-seo';
import { Container, Space, Text, Title } from '@mantine/core';

import FAQ from 'features/LandingPage/Faq';

import { PricingPageSEO } from '@app/constants/seo';
import { SubscriptionPlans } from '@app/domains/Workspace/Workspace.components/SubscriptionPlans';
import { CheckoutLinksProvider } from '@app/ui-lib/contexts/CheckoutLinksContext';

const PRICING_FAQ = [
  {
    question: 'What plans does Remention offer?',
    answer:
      'Remention offers a Free Trial plan to get started, followed by flexible paid plans designed for different team sizes and needs.',
  },
  {
    question: 'Is there a free trial available?',
    answer:
      'Yes! You can try Remention free with no credit card required. Cancel anytime during the trial period.',
  },
  {
    question: "What's included in the free trial?",
    answer:
      'The free trial includes access to all core features including AI-powered conversation tracking, reply suggestions, and team collaboration tools.',
  },
  {
    question: 'Can I upgrade or downgrade my plan?',
    answer:
      'Yes! You can change your plan at any time. Changes take effect at the start of your next billing cycle.',
  },

  {
    question: 'What payment methods do you accept?',
    answer:
      'We accept all major credit cards and debit cards. Enterprise customers can also arrange alternative payment methods.',
  },
];

export default function Pricing() {
  return (
    <>
      <Head>
        <title>Remention | Pricing</title>
        <meta name="viewport" content="minimum-scale=1, initial-scale=1, width=device-width" />
        <link rel="shortcut icon" href="/favicon.svg" />
      </Head>
      <DefaultSeo {...PricingPageSEO} />
      <Container
        size="xl"
        sx={(t) => ({
          borderRadius: t.radius.lg,
        })}
      >
        <Space h="xl" />
        <Space h="xl" />
        <Space h="xl" />
        <Title ta="center" order={1} size="4rem">
          Start with Free Trial
        </Title>
        <Text ta="center" c="dimmed">
          No credit card required. Cancel anytime.
        </Text>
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

        <FAQ qa={PRICING_FAQ} />
      </Container>
    </>
  );
}
