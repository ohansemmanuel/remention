import ReactMarkdown from 'react-markdown';
import { Box, Code, Text, TypographyStylesProvider } from '@mantine/core';

export const AIChatMarkdown = ({ children }: { children: string }) => (
  <Box
    sx={{
      width: '100%',
      maxWidth: '100%',
      overflow: 'hidden',
    }}
  >
    <TypographyStylesProvider>
      <ReactMarkdown
        components={{
          p: ({ children }) => (
            <Text
              py={6}
              sx={{
                lineHeight: '1.5',
                fontSize: '0.95rem',
              }}
            >
              {children}
            </Text>
          ),
          code: ({ inline, children, ...props }) => {
            if (inline) {
              return (
                <Code
                  sx={{
                    fontSize: '0.9rem',
                    wordBreak: 'break-word',
                  }}
                  {...props}
                >
                  {children}
                </Code>
              );
            }

            return (
              <Code
                block
                sx={{
                  width: '100%',
                  maxWidth: '100%',
                  fontSize: '0.85rem',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflowWrap: 'break-word',
                }}
                {...props}
              >
                {children}
              </Code>
            );
          },
          pre: ({ children }) => (
            <Box
              sx={{
                width: '100%',
                maxWidth: '100%',
                overflow: 'hidden',
              }}
            >
              {children}
            </Box>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </TypographyStylesProvider>
  </Box>
);
