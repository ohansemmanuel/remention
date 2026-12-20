import React from 'react';
import { Box, BoxProps, Container, Flex, rem } from '@mantine/core';

type Props = {
  children: React.ReactNode;
  bgColor?: string;
  cornered?: boolean;
  mih?: string;
};

const Header = ({ children, cornered = true, bgColor = 'transparent', mih = '33vh' }: Props) => (
  <Box
    sx={{
      position: 'relative',
    }}
  >
    <Box
      sx={(t) => ({
        top: 0,
        left: 0,
        height: '100%',
        width: '100%',
        display: 'block',
        position: 'absolute',
        backgroundColor: bgColor,
        transition: 'background-color 0.3s ease-in-out',
        ...(cornered && {
          borderTopLeftRadius: t.radius.lg,
          borderTopRightRadius: t.radius.lg,
        }),
      })}
    />
    <Box
      sx={(t) => ({
        top: 0,
        left: 0,
        height: '100%',
        width: '100%',
        display: 'block',
        position: 'absolute',
        background:
          'linear-gradient(transparent 0,rgba(0,0,0,.5) 100%),url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIiB4PSIwIiB5PSIwIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxwYXRoIGQ9Ik0wIDBoMzAwdjMwMEgweiIgZmlsdGVyPSJ1cmwoI2EpIiBvcGFjaXR5PSIuMDUiLz48L3N2Zz4=")',
        borderTopLeftRadius: t.radius.lg,
        borderTopRightRadius: t.radius.lg,
      })}
    />
    <Container
      size="xl"
      py="xl"
      sx={(t) => ({
        padding: t.spacing.xl,
        [t.fn.smallerThan('sm')]: {
          paddingLeft: t.spacing.sm,
          paddingRight: t.spacing.sm,
        },
      })}
    >
      <Flex
        px="md"
        sx={(t) => ({
          height: '100%',
          minHeight: mih,
          position: 'relative',
          alignItems: 'center',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          paddingLeft: t.spacing.xl,
          paddingRight: t.spacing.xl,
          borderTopLeftRadius: t.radius.lg,
          borderTopRightRadius: t.radius.lg,
          [t.fn.smallerThan('md')]: {
            paddingLeft: 0,
            paddingRight: 0,
          },
        })}
      >
        {children}
      </Flex>
    </Container>
  </Box>
);

const Body = ({
  children,
  bgColor = 'transparent',
  ...props
}: Omit<Props, 'cornered'> & BoxProps) => (
  <Box
    sx={(t) => ({
      flexGrow: 1,
      position: 'relative',
      isolation: 'isolate',
      background: t.colors.dark[9],
    })}
    {...props}
  >
    <Container
      py="xl"
      size="xl"
      sx={(t) => ({
        padding: t.spacing.xl,
        [t.fn.smallerThan('sm')]: {
          padding: t.spacing.sm,
          paddingTop: t.spacing.xl,
        },
      })}
    >
      <Box
        sx={(t) => ({
          top: 0,
          left: 0,
          zIndex: -1,
          width: '100%',
          height: rem(300),
          position: 'absolute',
          backgroundColor: bgColor,
          transition: 'background-color 0.3s ease-in-out',
          backgroundImage: `linear-gradient(rgba(0,0,0,.6) 0,${t.colors.dark[9]} 100%),url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIiB4PSIwIiB5PSIwIj48ZmVUdXJidWxlbmNlIGJhc2VGcmVxdWVuY3k9Ii43NSIgc3RpdGNoVGlsZXM9InN0aXRjaCIgdHlwZT0iZnJhY3RhbE5vaXNlIi8+PGZlQ29sb3JNYXRyaXggdHlwZT0ic2F0dXJhdGUiIHZhbHVlcz0iMCIvPjwvZmlsdGVyPjxwYXRoIGQ9Ik0wIDBoMzAwdjMwMEgweiIgZmlsdGVyPSJ1cmwoI2EpIiBvcGFjaXR5PSIuMDUiLz48L3N2Zz4=")`,
        })}
      />

      <Box py="md">{children}</Box>
    </Container>
  </Box>
);

export const SubtleGradientContainer = () => null;

SubtleGradientContainer.Header = Header;
SubtleGradientContainer.Body = Body;
