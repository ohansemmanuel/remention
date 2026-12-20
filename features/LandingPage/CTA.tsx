import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Stack, Text, rem, useMantineTheme } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { hasCookieYesAdvertisementConsent } from '@app/utils/cookieYesConsent';

export const CTA = ({
  fullWidth = true,
  ctaText = 'Find Your Next Mention Opportunity',
}: {
  fullWidth?: boolean;
  ctaText?: string;
}) => {
  const theme = useMantineTheme();

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      style={{
        paddingLeft: rem(10),
        paddingRight: rem(10),
        maxWidth: '100%',
        width: fullWidth ? '100%' : 'fit-content',
        overflow: 'hidden',
      }}
      whileInView={{
        opacity: 1,
        y: 0,
      }}
    >
      <Stack align="center" spacing={3}>
        <Link passHref href={ROUTES.signup}>
          <MotionUnstyledButton
            aria-label={ctaText}
            py="md"
            px="xl"
            sx={(t) => ({
              width: '100%',
              color: t.white,
              fontSize: rem(18),
              fontWeight: 700,
              textAlign: 'center',
              borderRadius: theme.radius.lg,
              backgroundColor: '#D10A4F',
            })}
            whileHover={{
              scale: 0.95,
            }}
            whileTap={{
              y: 5,
            }}
            onClick={() => {
              if (hasCookieYesAdvertisementConsent()) {
                try {
                  fbq?.('track', 'StartTrial');
                } catch (error) {}
              }
            }}
          >
            <Text component="span" display="block">
              {ctaText}
            </Text>
          </MotionUnstyledButton>
        </Link>
        <Text component="span" display="block" mt={3} size="xs" opacity={0.5}>
          No Credit Card Required
        </Text>
      </Stack>
    </motion.div>
  );
};
