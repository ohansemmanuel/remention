import { useQuery } from 'react-query';
import { UseFormReturnType } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { Button, Collapse, Group, Space, Text, Title } from '@mantine/core';

import {
  checkSlugAvailability,
  checkSlugAvailabilityQueryKey,
} from '@app/domains/Project/Project.api/checkSlugAvailability';
import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { getUrlFriendlyString } from '@app/utils/getUrlFriendlyString';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import type { OnboardingFormValues } from '../types';

type Props = {
  form: UseFormReturnType<OnboardingFormValues>;
  workspaceId: WorkspaceId;
  onNext: () => void;
};

export const WebsiteStep = ({ form, workspaceId, onNext }: Props) => {
  const [debouncedSlug] = useDebouncedValue(form.values.slug, 300);

  const slugAvailabilityQuery = useQuery(
    checkSlugAvailabilityQueryKey([{ slug: debouncedSlug, workspaceId }]),
    () => checkSlugAvailability({ slug: debouncedSlug, workspaceId }),
    {
      enabled: debouncedSlug.length >= 3,
      refetchOnWindowFocus: false,
      onSuccess: (data) => {
        switch (data.type) {
          case 'slug_already_exists':
            form.setFieldError('slug', 'This slug is already taken');
            break;

          case 'success':
            form.setFieldError('slug', null);
            break;

          default:
            assertNever(data);
        }
      },
      onError: () => {
        form.setFieldError('slug', 'Could not check availability');
      },
    }
  );

  const handleNameChange = (value: string) => {
    form.setFieldValue('name', value);
    form.setFieldValue('slug', getUrlFriendlyString(value));
  };

  const handleContinue = () => {
    const nameError = form.values.name.length < 3 ? 'Please enter your company name' : null;
    const urlError = form.values.url.length < 3 ? 'Please enter your website URL' : null;
    const slugError = form.values.slug.length < 3 ? 'Slug must be at least 3 characters' : null;

    form.setFieldError('name', nameError);
    form.setFieldError('url', urlError);
    form.setFieldError('slug', slugError);

    if (nameError || urlError || slugError) return;
    onNext();
  };

  const hasErrors = !!form.errors.name || !!form.errors.url || !!form.errors.slug;

  return (
    <MotionStack initial="hidden" animate="visible" variants={LIST_VARIANT.parent} spacing="lg">
      <MotionBox variants={LIST_VARIANT.child}>
        <Group spacing="xs">
          <Title order={1} size="h2">
            Welcome to Remention
          </Title>

          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="gray"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              animation: 'wave 5s infinite',
              transformOrigin: '70% 70%',
            }}
          >
            <style>
              {`
                @keyframes wave {
                  0% { transform: rotate(0.0deg) }
                  5% { transform: rotate(14.0deg) }
                  10% { transform: rotate(-8.0deg) }
                  15% { transform: rotate(14.0deg) }
                  20% { transform: rotate(-4.0deg) }
                  25% { transform: rotate(10.0deg) }
                  30% { transform: rotate(0.0deg) }
                  100% { transform: rotate(0.0deg) }
                }
              `}
            </style>
            <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
            <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
            <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
            <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
          </svg>
        </Group>

        <Space h="sm" />

        <Text size="sm" color="dimmed">
          Let&apos;s set up your project. We&apos;ll use your website to understand your business
          and start finding relevant conversations
        </Text>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <TextInput
          required
          label="Company name"
          placeholder="e.g., Stripe, Notion, Linear"
          value={form.values.name}
          error={form.errors.name}
          onChange={(e) => handleNameChange(e.currentTarget.value)}
        />
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <TextInput
          required
          label="Website URL"
          withUrlIcon
          placeholder="www.yourcompany.com"
          {...form.getInputProps('url')}
        />
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <Collapse in={debouncedSlug.length >= 3}>
          <TextInput
            required
            label="Project slug"
            placeholder="your-company"
            description="A unique identifier for your project URL"
            {...form.getInputProps('slug')}
          />
        </Collapse>
      </MotionBox>

      <Space h="sm" />

      <MotionBox variants={LIST_VARIANT.child} mt="sm">
        <Button
          fullWidth
          onClick={handleContinue}
          disabled={hasErrors}
          loading={slugAvailabilityQuery.isLoading}
        >
          {slugAvailabilityQuery.isLoading ? 'Checking...' : 'Continue'}
        </Button>
      </MotionBox>
    </MotionStack>
  );
};
