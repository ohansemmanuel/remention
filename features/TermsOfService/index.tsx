import { Container, Title, Text, List, Stack, Box, Space } from '@mantine/core';

import { APP_NAME } from '@app/constants/app';
import { LegalTemplateNotice } from '@app/ui-lib/components/LegalTemplateNotice';

export default function TermsOfService() {
  return (
    <>
      <Container size="md" py="10vh">
        <Stack spacing="xl">
          <Title ta="center" order={1} size="4rem">
            Terms of Service
          </Title>

          <LegalTemplateNotice />

          <Space h="xl" />

          <Box>
            <Text>
              Welcome to {APP_NAME} (the &quot;Site&quot;), a website owned and operated by the
              operator of this instance (&quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or
              &quot;our&quot;). Certain features of the Site may be subject to additional
              guidelines, terms, or rules, which will be posted on the Site in connection with such
              features. All such additional terms are incorporated by reference into these Terms of
              Service (&quot;Terms&quot;).
            </Text>
            <Text mt="md">
              By accessing or using the Site, you represent and warrant that (i) you are at least 18
              years of age and have the right, authority, and capacity to enter into these Terms;
              and (ii) you agree to be bound by all provisions of these Terms. If you do not agree,
              do not access or use the Site.
            </Text>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              1. ACCOUNTS
            </Title>
            <Title order={3} size="h4" mb="sm">
              1.1 Account Creation
            </Title>
            <Text mb="md">
              To access certain features of the Site, you must register for an account
              (&quot;Account&quot;). You agree to provide true and accurate information when
              registering and to keep that information updated at all times. You may delete your
              Account at any time by following the instructions provided on the Site. We reserve the
              right to suspend or terminate your Account as described in Section 8 (Termination).
            </Text>

            <Title order={3} size="h4" mb="sm">
              1.2 Account Responsibilities
            </Title>
            <Text>
              You are responsible for maintaining the confidentiality of your Account login
              credentials and for all activities that occur under your Account. Notify us
              immediately of any unauthorized use or breach of security. We will not be liable for
              any losses arising from unauthorized use of your Account.
            </Text>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              2. Description of Service
            </Title>
            <Text>
              {APP_NAME} is an AI-driven platform that identifies opportunities for businesses to
              engage in online conversations by monitoring social media platforms (Twitter,
              LinkedIn, Reddit). The service includes AI-powered conversation monitoring,
              opportunity identification, and response generation tools designed to enhance your
              product&apos;s online presence.
            </Text>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              3. User Accounts and Access
            </Title>
            <List spacing="sm">
              <List.Item>You must maintain accurate account information at all times</List.Item>
              <List.Item>
                User roles are divided into Admin and Member, each with specific access permissions
              </List.Item>
              <List.Item>
                You are responsible for all activity occurring under your account
              </List.Item>
              <List.Item>
                Sharing of accounts between multiple users is strictly prohibited
              </List.Item>
            </List>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              4. Subscription and Payment Terms
            </Title>
            <Text>
              Service access is provided through subscription tiers, each with specific limitations
              on workspaces, projects, keywords, AI-generated replies, and social platform
              integrations. Subscription fees are billed in advance and are non-refundable. You
              agree to maintain valid payment information for your chosen subscription plan.
            </Text>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              5. Usage Restrictions
            </Title>
            <List spacing="sm">
              <List.Item>
                You must not engage in spamming or automated mass-posting activities
              </List.Item>
              <List.Item>
                Misuse of AI-generated responses for deceptive marketing is prohibited
              </List.Item>
              <List.Item>
                You must comply with all social media platforms&apos; terms of service
              </List.Item>
              <List.Item>
                Any attempt to reverse engineer or extract the AI models is prohibited
              </List.Item>
            </List>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              6. Intellectual Property
            </Title>
            <Text>
              While you retain ownership of your content, {APP_NAME} maintains ownership of its AI
              technology, algorithms, and platform features. AI-generated responses are provided
              under a limited license for your business use. You grant {APP_NAME} the right to
              analyze your usage patterns to improve our services.
            </Text>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              7. Disclaimers and Limitations
            </Title>
            <Text>
              {APP_NAME} provides no guarantees regarding social media engagement levels, AI
              response accuracy, or platform availability. We maintain a target of 99.9% uptime but
              are not liable for any service interruptions or resulting business losses.
            </Text>
          </Box>

          <Box>
            <Title order={2} size="h3" mb="md">
              8. Governing Law
            </Title>
            <Text>
              These terms are governed by the laws of the jurisdiction where the operator of this
              instance is legally registered. Any disputes shall be resolved through arbitration in
              accordance with the rules of the relevant arbitration authority in that jurisdiction.
            </Text>
          </Box>

          <Box>
            <Text size="sm" c="dimmed" mt="xl">
              Last updated: February 28, 2025
            </Text>
            <Text size="sm" c="dimmed" mt="xs">
              Copyright © {new Date().getFullYear()} {APP_NAME}. All rights reserved.
            </Text>
          </Box>
        </Stack>
      </Container>
    </>
  );
}
