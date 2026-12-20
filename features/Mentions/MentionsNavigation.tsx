import { titleCase } from 'title-case';
import { Box, Stack, HoverCard, Text, MediaQuery } from '@mantine/core';

type Props = {
  keywords: string[];
  activeKeyword: string | null;
  onKeywordClick: (keyword: string) => void;
};

export const MentionsNavigation = ({ keywords, activeKeyword, onKeywordClick }: Props) => {
  return (
    <MediaQuery smallerThan="sm" styles={{ display: 'none' }}>
      <HoverCard width={200} position="left" withArrow>
        <HoverCard.Target>
          <Stack
            py="md"
            spacing={10}
            role="navigation"
            aria-label="Mentions navigation"
            sx={() => ({
              top: '50%',
              right: 50,
              zIndex: 100,
              position: 'fixed',
              transform: 'translateY(-50%)',
            })}
          >
            {keywords.map((keyword, index) => (
              <Box
                tabIndex={0}
                key={`keyword-${index}`}
                onClick={() => onKeywordClick(keyword)}
                aria-label={`Jump to ${keyword} section`}
                aria-current={activeKeyword === keyword ? 'true' : undefined}
                sx={(theme) => ({
                  width: 24,
                  height: 4,
                  cursor: 'pointer',
                  transition: 'all 200ms ease',
                  borderRadius: theme.radius.sm,
                  backgroundColor: activeKeyword === keyword ? theme.white : theme.colors.gray[7],
                  border: 'none',
                  padding: 0,
                  '&:hover': {
                    backgroundColor: theme.colors.gray[5],
                  },
                  '&:focus': {
                    outline: `2px solid ${theme.colors.pink[5]}`,
                    outlineOffset: 2,
                  },
                })}
              />
            ))}
          </Stack>
        </HoverCard.Target>

        <HoverCard.Dropdown
          aria-label="Mentions navigation details"
          p="sm"
          sx={(theme) => ({
            border: 0,
            minWidth: 150,
            boxShadow: theme.shadows.xl,
            backgroundColor: theme.colors.dark[7],
          })}
        >
          <Stack spacing="xs">
            {keywords.map((keyword) => (
              <Text
                py={1}
                px="md"
                size="sm"
                role="button"
                key={keyword}
                onClick={() => onKeywordClick(keyword)}
                aria-current={activeKeyword === keyword ? 'true' : undefined}
                sx={(theme) => ({
                  '&:hover': {
                    color: theme.white,
                    backgroundColor: theme.colors.dark[5],
                  },
                  '&:focus': {
                    outline: `2px solid ${theme.colors.pink[5]}`,
                    outlineOffset: 2,
                  },
                  width: '100%',
                  cursor: 'pointer',
                  fontWeight: 500,
                  textAlign: 'left',
                  borderRadius: theme.radius.md,
                  color: activeKeyword === keyword ? theme.white : theme.colors.gray[5],
                  backgroundColor: activeKeyword === keyword ? theme.colors.dark[4] : 'transparent',
                })}
              >
                {titleCase(keyword)}
              </Text>
            ))}
          </Stack>
        </HoverCard.Dropdown>
      </HoverCard>
    </MediaQuery>
  );
};
