import { UseFormReturnType } from '@mantine/form';
import { IconArrowLeft } from '@tabler/icons-react';
import { ActionIcon, Alert, Box, Button, Space, Text, Title } from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { KeywordAccordion } from '@app/domains/Keyword/Keword.components/KeywordAccordion';
import { KeywordSuggestionError } from '@app/domains/Project/Project.types/KeywordSuggestionError';

import type { OnboardingFormValues, OnboardingKeyword } from '../types';

type Props = {
  form: UseFormReturnType<OnboardingFormValues>;
  maxKeywords: number;
  subscriptionTier?: string;
  suggestedKeywords: OnboardingKeyword[];
  keywordSuggestionError: KeywordSuggestionError;
  onNext: () => void;
  onPrevious: () => void;
};

export const KeywordsStep = ({
  form,
  maxKeywords,
  subscriptionTier,
  suggestedKeywords,
  keywordSuggestionError,
  onNext,
  onPrevious,
}: Props) => {
  const handleContinue = () => {
    if (form.values.keywords.length === 0) {
      form.setFieldError('keywords', 'Add at least one keyword so we know what to look for');
      return;
    }
    if (form.values.keywords.length > maxKeywords) {
      form.setFieldError(
        'keywords',
        `Your ${subscriptionTier || 'free trial'} plan supports up to ${maxKeywords} keywords`
      );
      return;
    }
    onNext();
  };

  const handleAddSuggested = (suggestion: OnboardingKeyword) => {
    const alreadyExists = form.values.keywords.some(
      (k) => k.value.toLowerCase() === suggestion.value.toLowerCase()
    );

    if (alreadyExists || form.values.keywords.length >= maxKeywords) return;
    form.setFieldValue('keywords', [...form.values.keywords, suggestion]);
  };

  const unusedSuggestions = suggestedKeywords.filter(
    (s) => !form.values.keywords.some((k) => k.value.toLowerCase() === s.value.toLowerCase())
  );

  return (
    <MotionStack initial="hidden" animate="visible" variants={LIST_VARIANT.parent} spacing="lg">
      <MotionBox variants={LIST_VARIANT.child} mb="xs">
        <ActionIcon
          ml={-5}
          onClick={onPrevious}
          sx={() => ({
            opacity: 0.7,
            ':hover': {
              opacity: 1,
            },
          })}
        >
          <IconArrowLeft size="20" />
        </ActionIcon>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <Title order={2} size="h2">
          Choose your keywords
        </Title>
        <Space h={4} />
        <Text size="sm" color="dimmed">
          These are the terms we&apos;ll monitor across social media. For each keyword, you can
          define a search query to help us find exactly what you&apos;re looking for
        </Text>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <Box
          my="sm"
          p="sm"
          sx={(t) => ({
            borderRadius: t.radius.lg,
            border: `1px solid ${t.colors.dark[5]}`,
          })}
        >
          <Text size="xs" color="pink.5" fw={600} mb={4}>
            <span role="img" aria-label="Light bulb">
              💡
            </span>{' '}
            Tip: expand each keyword to see the search query and rating focus
          </Text>
        </Box>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <KeywordAccordion
          keywords={form.values.keywords}
          maxKeywords={maxKeywords}
          onChange={(keywords) => {
            form.setFieldValue('keywords', keywords);
            form.clearFieldError('keywords');
          }}
          error={form.errors.keywords as string | null}
        />
      </MotionBox>

      {keywordSuggestionError && (
        <MotionBox variants={LIST_VARIANT.child}>
          <Alert color="yellow" title="No keyword suggestions">
            {keywordSuggestionError === 'ai_provider_auth'
              ? 'The AI provider rejected the API key, so we couldn’t suggest keywords. Add your own above. Whoever runs this instance should check GEMINI_API_KEY.'
              : 'We couldn’t suggest keywords this time. Add your own above.'}
          </Alert>
        </MotionBox>
      )}

      {unusedSuggestions.length > 0 && (
        <MotionBox variants={LIST_VARIANT.child}>
          <Text size="xs" color="dimmed" mb={6}>
            Suggested keywords:
          </Text>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {unusedSuggestions.map((suggestion) => (
              <Button
                key={suggestion.value}
                size="xs"
                variant="outline"
                compact
                onClick={() => handleAddSuggested(suggestion)}
                sx={(t) => ({
                  borderColor: t.colors.dark[5],
                  color: t.colors.gray[5],
                  '&:hover': {
                    borderColor: t.colors.pink[5],
                    color: t.colors.pink[5],
                    background: 'transparent',
                  },
                })}
              >
                + {suggestion.value}
              </Button>
            ))}
          </Box>
        </MotionBox>
      )}

      <Space h="xl" />

      <MotionBox variants={LIST_VARIANT.child}>
        <Button fullWidth onClick={handleContinue}>
          Continue
        </Button>
      </MotionBox>
    </MotionStack>
  );
};
