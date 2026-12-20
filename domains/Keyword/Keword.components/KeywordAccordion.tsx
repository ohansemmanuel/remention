import {
  Box,
  Text,
  Group,
  Stack,
  Button,
  Tooltip,
  Accordion,
  ActionIcon,
  UnstyledButton,
  TextInput as MantineTextInput,
} from '@mantine/core';
import { AnimatePresence } from 'framer-motion';
import { useRef, useState, useEffect } from 'react';
import { IconPlus, IconTrash, IconChevronDown, IconInfoCircle } from '@tabler/icons-react';

import { formatUsage } from '@app/utils/formatLimit';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { MotionBox } from '@app/ui-lib/components/MotionBox';

export type KeywordEntry = {
  value: string;
  query: string;
  ratingFocus: string;
};

type Props = {
  keywords: KeywordEntry[];
  maxKeywords: number;
  onChange: (keywords: KeywordEntry[]) => void;
  error?: string | null;
  initialExpandField?: 'query' | 'ratingFocus' | null;
};

export const KeywordAccordion = ({
  keywords,
  maxKeywords,
  onChange,
  error,
  initialExpandField,
}: Props) => {
  const [newQuery, setNewQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newRatingFocus, setNewRatingFocus] = useState('');
  const [newKeywordValue, setNewKeywordValue] = useState('');
  const [hasAutoExpanded, setHasAutoExpanded] = useState(false);
  const [expandedKeywordValue, setExpandedKeywordValue] = useState<string | null>(null);

  const newKeywordInputRef = useRef<HTMLInputElement>(null);

  const resetNewForm = () => {
    setNewKeywordValue('');
    setNewQuery('');
    setNewRatingFocus('');
    setIsAdding(false);
  };

  const handleConfirmAdd = () => {
    const trimmed = newKeywordValue.trim();
    if (!trimmed) return;
    if (keywords.length >= maxKeywords) return;
    if (keywords.some((k) => k.value.toLowerCase() === trimmed.toLowerCase())) return;

    const nextKeywords = [
      ...keywords,
      { value: trimmed, query: newQuery.trim(), ratingFocus: newRatingFocus.trim() },
    ];

    onChange(nextKeywords);
    resetNewForm();
    setExpandedKeywordValue(trimmed);
  };

  const handleStartAdding = () => {
    setExpandedKeywordValue(null);
    setIsAdding(true);
  };

  const handleRemoveKeyword = (index: number) => {
    const removed = keywords[index];
    onChange(keywords.filter((_, i) => i !== index));
    if (expandedKeywordValue === removed.value) {
      setExpandedKeywordValue(null);
    }
  };

  const handleUpdateField = (index: number, field: 'query' | 'ratingFocus', value: string) => {
    onChange(keywords.map((k, i) => (i === index ? { ...k, [field]: value } : k)));
  };

  useEffect(() => {
    if (isAdding) {
      newKeywordInputRef.current?.focus();
    }
  }, [isAdding]);

  useEffect(() => {
    if (!initialExpandField || hasAutoExpanded || keywords.length === 0) return;

    const unconfigured = keywords.find((k) => !k[initialExpandField]?.trim());
    const target = unconfigured ?? keywords[0];

    setExpandedKeywordValue(target.value);
    setHasAutoExpanded(true);
  }, [initialExpandField, keywords.length, hasAutoExpanded]);

  const keywordsCount = keywords.length;
  const isAtLimit = keywordsCount >= maxKeywords;

  return (
    <Stack spacing="xs">
      <Group position="apart">
        <Text size="sm" weight={500} color="dimmed" opacity={0.7}>
          Keywords
        </Text>
        <Text size="xs" color="dimmed" opacity={0.5}>
          {formatUsage(keywordsCount, maxKeywords)}
        </Text>
      </Group>

      {keywords.length > 0 && (
        <Accordion
          variant="separated"
          chevronPosition="left"
          value={expandedKeywordValue}
          onChange={(val) => {
            setIsAdding(false);
            setExpandedKeywordValue(val);
          }}
          chevron={<IconChevronDown size={14} />}
          styles={(t) => ({
            item: {
              border: `1px solid ${t.colors.gray[9]}`,
              borderRadius: t.radius.lg,
              overflow: 'hidden',
              backgroundColor: 'transparent',
              transition: 'border-color 0.2s',
              '& + &': { marginTop: 0 },
              '&:hover': { borderColor: t.colors.dark[4] },
              '&[data-active]': { backgroundColor: 'transparent', borderColor: t.colors.gray[9] },
            },
            control: {
              paddingLeft: t.spacing.sm,
              paddingRight: t.spacing.sm,
              '&:hover': { backgroundColor: 'transparent' },
            },
            label: {
              paddingTop: 10,
              paddingBottom: 10,
            },
            chevron: {
              opacity: 0.4,
              transform: 'rotate(-90deg)',
              '&[data-rotate]': { transform: 'rotate(0deg)' },
            },
            content: {
              paddingTop: t.spacing.sm,
              paddingLeft: t.spacing.sm,
              paddingRight: t.spacing.sm,
              paddingBottom: t.spacing.sm,
            },
          })}
        >
          <AnimatePresence mode="popLayout">
            {keywords.map((keyword, index) => {
              const hasQuery = !!keyword.query.trim();
              const hasRatingFocus = !!keyword.ratingFocus.trim();
              const isConfigured = hasQuery || hasRatingFocus;

              return (
                <MotionBox
                  layout
                  key={keyword.value}
                  transition={{ duration: 0.2 }}
                  animate={{ opacity: 1, y: 0 }}
                  initial={{ opacity: 0, y: -10 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  sx={index > 0 ? { marginTop: 8 } : undefined}
                >
                  <Accordion.Item value={keyword.value}>
                    <Accordion.Control>
                      <Group position="apart" noWrap>
                        <Text size="sm" weight={500} truncate>
                          {keyword.value}
                        </Text>

                        <Group spacing={8} noWrap>
                          {isConfigured && (
                            <Box
                              sx={(t) => ({
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                flexShrink: 0,
                                background: t.colors.green[5],
                              })}
                            />
                          )}
                          <ActionIcon
                            size="xs"
                            onClick={(e: React.MouseEvent) => {
                              e.stopPropagation();
                              handleRemoveKeyword(index);
                            }}
                            sx={(t) => ({
                              opacity: 0.3,
                              '&:hover': { opacity: 1, color: t.colors.red[5] },
                            })}
                          >
                            <IconTrash size={13} />
                          </ActionIcon>
                        </Group>
                      </Group>
                    </Accordion.Control>

                    <Accordion.Panel>
                      <Stack spacing="lg">
                        <Box pos="relative">
                          <Textarea
                            minRows={3}
                            label="Search query"
                            placeholder={`Natural language query describing what to search for e.g. "${keyword.value} software tool" OR "looking for ${keyword.value} alternative"`}
                            value={keyword.query}
                            onChange={(e) =>
                              handleUpdateField(index, 'query', e.currentTarget.value)
                            }
                          />
                          <Box pos="absolute" top={0} right={0}>
                            <Tooltip
                              multiline
                              maw={200}
                              withinPortal
                              color="dark.7"
                              label="When provided, AI agents will search posts using this natural language query—no need for manual filters. Bluesky mentions are not supported."
                            >
                              <IconInfoCircle size={14} style={{ cursor: 'help' }} opacity={0.5} />
                            </Tooltip>
                          </Box>
                        </Box>

                        <Box pos="relative">
                          <Textarea
                            minRows={3}
                            label="Rating focus (optional)"
                            placeholder={`Which results matter most? e.g. "People comparing tools like ${keyword.value}" or "Questions asking for recommendations in this space"`}
                            value={keyword.ratingFocus}
                            onChange={(e) =>
                              handleUpdateField(index, 'ratingFocus', e.currentTarget.value)
                            }
                          />
                          <Box pos="absolute" top={0} right={0}>
                            <Tooltip
                              multiline
                              maw={200}
                              withinPortal
                              color="dark.7"
                              label="Our AI uses this to score mentions - medium, high, or low relevance"
                            >
                              <IconInfoCircle size={14} style={{ cursor: 'help' }} opacity={0.5} />
                            </Tooltip>
                          </Box>
                        </Box>
                      </Stack>
                    </Accordion.Panel>
                  </Accordion.Item>
                </MotionBox>
              );
            })}
          </AnimatePresence>
        </Accordion>
      )}

      {isAdding ? (
        <Box
          sx={(t) => ({
            overflow: 'hidden',
            borderRadius: t.radius.lg,
            border: `1px solid ${t.colors.gray[9]}`,
          })}
        >
          <Stack spacing="sm" p="sm">
            <MantineTextInput
              ref={newKeywordInputRef}
              size="sm"
              label="Keyword"
              placeholder="e.g. project management, CRM tool, design software"
              value={newKeywordValue}
              onChange={(e) => setNewKeywordValue(e.currentTarget.value)}
              styles={(t) => ({
                input: {
                  background: 'transparent',
                  border: `1px solid ${t.colors.gray[9]}`,
                },
                label: {
                  paddingBottom: '5px',
                  opacity: 0.7,
                },
              })}
            />

            <Textarea
              minRows={3}
              label="Search query"
              placeholder='What should we search for? e.g. "project management tool for teams" OR "looking for a CRM alternative" — this is sent directly to search engines'
              value={newQuery}
              onChange={(e) => setNewQuery(e.currentTarget.value)}
            />

            <Textarea
              minRows={3}
              label="Rating focus"
              placeholder='Which results matter most? e.g. "People comparing tools in this space" or "Questions asking for recommendations" — our AI uses this to score mentions'
              value={newRatingFocus}
              onChange={(e) => setNewRatingFocus(e.currentTarget.value)}
            />

            <Group position="apart" spacing="xs" mt="xl">
              <UnstyledButton
                onClick={resetNewForm}
                sx={(t) => ({
                  display: 'flex',
                  opacity: 0.7,
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: t.fontSizes.sm,
                  color: t.colors.dark[2],
                  transition: 'opacity 0.15s',
                  '&:hover': { opacity: 1, background: 'none' },
                })}
              >
                Cancel
              </UnstyledButton>

              <Button
                px={40}
                color="dark"
                onClick={handleConfirmAdd}
                disabled={!newKeywordValue.trim()}
                sx={(t) => ({
                  fontSize: t.fontSizes.sm,
                  borderRadius: t.radius.lg,
                  transition: 'opacity 0.15s',
                  opacity: newKeywordValue.trim() ? 1 : 0.4,
                })}
              >
                Add keyword
              </Button>
            </Group>
          </Stack>
        </Box>
      ) : (
        !isAtLimit && (
          <UnstyledButton
            onClick={handleStartAdding}
            sx={(t) => ({
              borderRadius: t.radius.lg,
              transition: 'border-color 0.2s',
              border: `1px dashed ${t.colors.gray[9]}`,
              padding: `${t.spacing.xs} ${t.spacing.sm}`,
              '&:hover': { borderColor: t.colors.dark[4] },
            })}
          >
            <Group spacing={6}>
              <IconPlus size={14} style={{ opacity: 0.5 }} />
              <Text size="sm" color="dimmed" opacity={0.7}>
                Add keyword
              </Text>
            </Group>
          </UnstyledButton>
        )
      )}

      {isAtLimit && !isAdding && (
        <Text size="xs" color="dimmed" ta="center" opacity={0.5}>
          Maximum of {maxKeywords} keywords reached
        </Text>
      )}

      {error && (
        <Text size="xs" color="red">
          {error}
        </Text>
      )}
    </Stack>
  );
};
