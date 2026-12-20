import { Container, Title, Text, List, Stack, Box, Space, Anchor } from '@mantine/core';

import { APP_NAME, SUPPORT_EMAIL } from '@app/constants/app';
import { LegalTemplateNotice } from '@app/ui-lib/components/LegalTemplateNotice';

export default function PrivacyPolicy() {
  return (
    <Container size="md" py="10vh">
      <Stack spacing="xl">
        <Title ta="center" order={1} size="4rem">
          Privacy Policy for {APP_NAME}
        </Title>

        <Text size="sm" c="dimmed" ta="center">
          Last Updated: June 9, 2025
        </Text>

        <LegalTemplateNotice />

        <Space h="xl" />

        <Box>
          <Title order={2} size="h3" mb="md">
            I. Introduction
          </Title>
          <Text mb="md">
            {APP_NAME}, a website owned and operated by the operator of this instance
            (&quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) is an
            AI-driven platform that helps users identify optimal opportunities to mention their
            products on social media (e.g., Twitter, LinkedIn, and Reddit) and provides AI-crafted
            replies. Our Privacy Policy is designed to help you understand how we collect, use, and
            protect the information you provide when accessing or using our website (the
            &quot;Site&quot;) and any associated services (collectively, the &quot;Service&quot;).
          </Text>
          <Text mb="md">
            By accessing or using {APP_NAME}, you agree to this Privacy Policy and our Terms of
            Service. If you do not agree, please discontinue use of our Site and Service.
          </Text>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            II. Information We Collect
          </Title>
          <Text mb="md">
            We collect both &quot;Non-Personal Information&quot; and &quot;Personal
            Information.&quot;
          </Text>

          <Title order={3} size="h4" mb="md">
            Personal Information
          </Title>
          <Text mb="md">
            Personal Information is any information that can be used to identify you. This may
            include:
          </Text>
          <List spacing="sm" mb="lg">
            <List.Item>Email address</List.Item>
            <List.Item>Name or display name</List.Item>
            <List.Item>Payment information (if applicable for subscription services)</List.Item>
            <List.Item>
              User content generated or uploaded in connection with your use of the Service
            </List.Item>
          </List>

          <Title order={3} size="h4" mb="md">
            Non-Personal Information
          </Title>
          <Text mb="md">
            Non-Personal Information includes information that by itself does not identify an
            individual. Examples include:
          </Text>
          <List spacing="sm" mb="lg">
            <List.Item>Browser type and version</List.Item>
            <List.Item>Device information (type of device, operating system)</List.Item>
            <List.Item>General demographic information</List.Item>
            <List.Item>Referring/exit pages and URLs</List.Item>
            <List.Item>Date/time stamps</List.Item>
          </List>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            3. Information Sharing and Security
          </Title>
          <Text mb="md">
            We partner with trusted third-party services to provide our platform functionality:
          </Text>
          <List spacing="sm" mb="md">
            <List.Item>Authentication and data storage providers</List.Item>
            <List.Item>Social media data processing services</List.Item>
            <List.Item>Performance optimization services</List.Item>
            <List.Item>Secure payment processors for handling transactions</List.Item>
          </List>
          <Text>
            We do not sell your personal information to advertisers or third parties. All data is
            encrypted in transit and at rest, and we regularly conduct security audits to maintain
            data protection.
          </Text>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            4. Data Retention
          </Title>
          <Text>
            We retain your information for as long as your account is active or as needed to provide
            you services. We will also retain and use your information as necessary to comply with
            legal obligations.
          </Text>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            5. Cookies and Tracking Technologies
          </Title>
          <Text>
            We use cookies and similar technologies for authentication, analytics, and service
            optimization. These help us understand platform usage and improve our AI capabilities.
            You can manage cookie preferences through your browser settings, though this may affect
            certain platform functionalities.
          </Text>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            6. Your Rights
          </Title>
          <Text mb="md">You have the right to:</Text>
          <List spacing="sm">
            <List.Item>Access and export your personal information</List.Item>
            <List.Item>Modify your monitoring keywords and preferences</List.Item>
            <List.Item>Opt out of AI-generated response tracking</List.Item>
            <List.Item>Request deletion of your account and associated data</List.Item>
            <List.Item>Object to specific data processing activities</List.Item>
          </List>

          <Title order={3} size="h4" mt="xl" mb="md">
            Data Deletion Requests
          </Title>
          <Text mb="md">
            In compliance with data protection regulations and platform requirements, we provide a
            simple process for users to request the deletion of their personal data:
          </Text>
          <List spacing="sm" mb="md">
            <List.Item>
              Visit our dedicated data deletion page at <a href="/data-deletion">/data-deletion</a>
            </List.Item>
            <List.Item>Submit a request using your registered email address</List.Item>
            <List.Item>We will process your request within 30 days</List.Item>
            <List.Item>
              You will receive email confirmation once your data has been deleted
            </List.Item>
          </List>
          <Text size="sm" c="dimmed">
            Note: Some data may be retained if required by law or for legitimate business purposes,
            such as fraud prevention or security. We will clearly communicate any such retention in
            our response to your deletion request.
          </Text>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            7. Changes to This Policy
          </Title>
          <Text>
            We may update this privacy policy from time to time. We will notify you of any changes
            by posting the new privacy policy on this page and updating the &quot;last updated&quot;
            date.
          </Text>
        </Box>

        <Box>
          <Title order={2} size="h3" mb="md">
            8. Contact Us
          </Title>
          <Text>
            If you have any questions about this Privacy Policy, please contact us at{' '}
            {SUPPORT_EMAIL ? (
              <Anchor href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</Anchor>
            ) : (
              'the contact address provided by the operator of this instance'
            )}
            .
          </Text>
        </Box>
      </Stack>
    </Container>
  );
}
