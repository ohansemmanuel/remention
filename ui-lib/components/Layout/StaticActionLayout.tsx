import {
  Box,
  Text,
  Group,
  Image,
  Anchor,
  Header,
  AppShell,
  Container,
  useMantineTheme,
  MantineSize,
} from '@mantine/core';
import { PropsWithChildren } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';

import { Logo } from './Logo';
import { MotionBox } from '../MotionBox';

const EmptyNav = () => null;

export const StaticActionLayout = ({
  withLogo = true,
  withPoweredBy = true,
  children,
  partner,
  styles = {},
}: PropsWithChildren<{
  withLogo?: boolean;
  withPoweredBy?: boolean;
  partner?: {
    name: string;
    logo: string;
    primaryColor: string;
    calloutText: string;
  };
  styles?: {
    innerContainerSize?: MantineSize;
    outerContainerMaxWidth?: string;
    outerContainerWidth?: string;
  };
}>) => {
  const theme = useMantineTheme();
  const isMobile = useMediaQuery(`(max-width: ${theme.breakpoints.md})`);

  return (
    <AppShell
      styles={{
        root: {
          background: theme.colors.dark[8],
        },
        main: {
          paddingTop: 'calc(var(--mantine-header-height, 0px) + 0rem)',
        },
      }}
      navbarOffsetBreakpoint="lg"
      asideOffsetBreakpoint="lg"
      fixed
      navbar={<EmptyNav />}
      header={
        <Header
          height={60}
          p="md"
          sx={{
            border: 0,
            background: theme.colors.dark[8],
          }}
        >
          {withLogo && (
            <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
              <Group
                sx={{
                  width: '100%',
                }}
              >
                <Group
                  align="center"
                  sx={{
                    flex: '1 1 0',
                  }}
                >
                  <Box
                    pt="sm"
                    sx={{
                      width: '110px',
                    }}
                  >
                    {/* use standard link and not Next's <Link> */}
                    {/* eslint-disable-next-line */}
                    <a href="/">
                      <Logo />
                    </a>
                  </Box>

                  {partner && (
                    <>
                      <IconPlus size={16} />
                      <Image src={partner.logo} width={150} />
                    </>
                  )}
                </Group>
              </Group>
            </div>
          )}
        </Header>
      }
    >
      <MotionBox
        mt="xl"
        sx={{
          position: 'relative',
          minHeight: '80vh',
          marginLeft: 'auto',
          marginRight: 'auto',
          padding: theme.spacing.xl,
          boxShadow: theme.shadows.lg,
          borderRadius: theme.radius.lg,
          background: theme.colors.dark[9],
          maxWidth: styles?.outerContainerMaxWidth || '800px',
          width: isMobile ? '90vw' : styles?.outerContainerWidth || '40vw',
        }}
        animate={{ y: 0, opacity: 1 }}
        initial={{ y: 40, opacity: 0 }}
      >
        {partner && (
          <Box
            sx={(t) => ({
              top: 0,
              left: 0,
              right: 0,
              fontWeight: 500,
              position: 'absolute',
              textAlign: 'center',
              color: t.colors.white,
              fontSize: t.fontSizes.sm,
              background: partner.primaryColor,
              borderTopLeftRadius: t.radius.lg,
              borderTopRightRadius: t.radius.lg,
            })}
          >
            {partner.calloutText}
          </Box>
        )}

        <Container size={styles?.innerContainerSize || 'xs'} p="lg" h="90%">
          {children}
        </Container>

        {withPoweredBy && (
          <Anchor
            href="/"
            target="_blank"
            sx={{
              cursor: 'pointer',
              ':hover': {
                textDecoration: 'none',
              },
              textDecoration: 'none',
            }}
          >
            <Group
              mt="sm"
              spacing={0}
              position="center"
              sx={{
                ':hover': {
                  opacity: 0.9,
                  filter: 'grayscale(0)',
                },
                opacity: 0.3,
                color: 'white',
                filter: 'grayscale(100%)',
              }}
            >
              <Text size="sm">Powered by</Text>

              <Image src="/images/brand/text_logo_white_bg_2x.png" width={100} ml="5px" mt="3px" />
            </Group>
          </Anchor>
        )}
      </MotionBox>
    </AppShell>
  );
};
