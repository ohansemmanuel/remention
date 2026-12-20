import {
  Box,
  rem,
  Text,
  Group,
  Burger,
  Center,
  Stack,
  Drawer,
  Button,
  Divider,
  Collapse,
  Container,
  ThemeIcon,
  SimpleGrid,
  ScrollArea,
  HoverCard,
  UnstyledButton,
  useMantineTheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconChevronDown,
  IconStereoGlasses,
  IconFriends,
  IconSocial,
  IconTags,
  IconBuildingWarehouse,
  IconBrandWechat,
} from '@tabler/icons-react';
import { ROUTES } from '@app/constants/routes';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { UserCheck } from 'tabler-icons-react';
import { Logo } from '@app/ui-lib/components/Layout';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { useRouter } from 'next/router';
import { isUserLoggedIn } from '@app/domains/User/User.hooks/isUserLoggedIn';

const FEATURES_DATA = [
  {
    icon: IconSocial,
    title: '10X your Product Reach',
    description:
      'The only platform that captures and tracks conversations across X, Facebook, Reddit, Threads, Bluesky, and more',
  },
  {
    icon: IconFriends,
    title: 'Bring your Team Onboard',
    description:
      'Invite your team to collaborate seamlessly on projects with ease. Share insights and work together to maximize engagement',
  },
  {
    icon: IconBuildingWarehouse,
    title: 'Scalable Workspaces',
    description:
      'Manage multiple projects within a single platform for efficient brand engagement and seamless project organization',
  },
  {
    icon: IconStereoGlasses,
    title: 'AI-Powered Insights',
    description:
      'Identify the most relevant conversations where your brand can engage authentically.',
  },
  {
    icon: IconBrandWechat,
    title: 'Authentic Reply Generation',
    description:
      'Let AI craft meaningful replies that genuinely help the conversation but also intuitively promote your product',
  },
  {
    icon: IconTags,
    title: 'Custom Keyword Tracking',
    description:
      'Choose the keywords that matter most to your brand for precise monitoring. Track competitors, relevant topics, and more',
  },
];

const HeaderLink = ({
  children,
  onClick,
  href = '#',
  isActive = false,
}: {
  children: React.ReactNode;
  href?: string;
  isActive?: boolean;
  onClick?: () => void;
}) => (
  <Text
    px="md"
    size="sm"
    href={href}
    component="a"
    sx={(t) => ({
      display: 'flex',
      alignItems: 'center',
      textDecoration: 'none',
      height: '100%',
      [t.fn.smallerThan('sm')]: {
        height: rem(42),
        width: '100%',
      },
      ':hover': {
        backgroundColor: t.colors.dark[7],
      },
      ...(isActive
        ? { color: t.primaryColor, fontWeight: 700 }
        : { color: 'dimmed', fontWeight: 500 }),
    })}
    {...(onClick ? { onClick } : {})}
  >
    {children}
  </Text>
);

export const Header = () => {
  const router = useRouter();
  const theme = useMantineTheme();
  const isLoggedIn = isUserLoggedIn();

  const { pathname } = router;

  const [linksOpened, { toggle: toggleLinks }] = useDisclosure(false);
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] = useDisclosure(false);

  const links = FEATURES_DATA.map((item) => (
    <UnstyledButton
      key={item.title}
      aria-label={item.title}
      sx={{
        width: '100%',
        borderRadius: theme.radius.md,
        padding: `${theme.spacing.xs} ${theme.spacing.md}`,
        cursor: 'text',
      }}
    >
      <Group
        align="flex-start"
        sx={{
          flexWrap: 'nowrap',
        }}
      >
        <ThemeIcon size={34} variant="default" radius="md">
          <item.icon style={{ width: rem(22), height: rem(22) }} color={theme.primaryColor} />
        </ThemeIcon>

        <div>
          <Text size="sm" fw={500} mb={2}>
            {item.title}
          </Text>
          <Text size="xs" c="dimmed">
            {item.description}
          </Text>
        </div>
      </Group>
    </UnstyledButton>
  ));

  return (
    <>
      <Box
        component="header"
        sx={{
          top: 0,
          border: 0,
          zIndex: 2,
          height: rem(60),
          position: 'sticky',
          paddingLeft: theme.spacing.md,
          paddingRight: theme.spacing.md,
          background: theme.colors.dark[9],

          [theme.fn.smallerThan('sm')]: {
            paddingLeft: theme.spacing.xs,
            paddingRight: theme.spacing.xs,
          },
        }}
      >
        <Container size="xl" h="100%">
          <Group
            h="100%"
            sx={{
              justifyContent: 'space-between',
            }}
          >
            <Box
              href={pathname === '/home' ? '#' : '/'}
              component="a"
              sx={{
                width: '130px',
                minWidth: '100px',
                maxHeight: '100%',
              }}
              aria-label="Go to homepage"
            >
              <Logo />
            </Box>

            <Group
              h="100%"
              sx={{
                display: 'none',
                [theme.fn.largerThan('md')]: {
                  display: 'flex',
                },
              }}
            >
              <HeaderLink href="/" isActive={pathname === '/home'}>
                Home
              </HeaderLink>

              <HoverCard width={600} position="bottom" radius="md" shadow="md" withinPortal>
                <HeaderLink>
                  <HoverCard.Target>
                    <Center inline>
                      <Box component="span" mr={5}>
                        Features
                      </Box>
                      <IconChevronDown
                        style={{ width: rem(16), height: rem(16) }}
                        color={theme.colors.gray[6]}
                      />
                    </Center>
                  </HoverCard.Target>
                </HeaderLink>

                <HoverCard.Dropdown
                  style={{ overflow: 'hidden', background: theme.colors.dark[7] }}
                >
                  <Group
                    px="md"
                    sx={{
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text fw={500}>Features beloved by Brands and Marketers</Text>
                  </Group>

                  <Divider my="sm" />

                  <SimpleGrid cols={2} spacing={0}>
                    {links}
                  </SimpleGrid>

                  <Box
                    mt="sm"
                    p="md"
                    pb="xl"
                    m={`-${theme.spacing.md}`}
                    sx={{
                      backgroundColor: theme.colors.dark[8],
                      borderBottom: `1px solid ${theme.colors.dark[8]}`,
                    }}
                  >
                    <Group
                      sx={{
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <Text fw={500} fz="sm">
                          Get started for free
                        </Text>
                        <Text size="xs" c="dimmed">
                          Monitor social conversations and engage with your audience
                        </Text>
                      </div>

                      <TranslucentButton
                        component="a"
                        variant="default"
                        href={ROUTES.signup}
                        leftIcon={<UserCheck size={16} />}
                        color={theme.primaryColor}
                        aria-label="Create a free account"
                      >
                        Create free account
                      </TranslucentButton>
                    </Group>
                  </Box>
                </HoverCard.Dropdown>
              </HoverCard>

              {isBillingEnabled() && (
                <HeaderLink href="/pricing" isActive={pathname === '/pricing'}>
                  Pricing
                </HeaderLink>
              )}
            </Group>

            <Group
              sx={{
                display: 'none',
                [theme.fn.largerThan('md')]: {
                  display: 'flex',
                },
              }}
            >
              {(() => {
                if (isLoggedIn) {
                  return (
                    <TranslucentButton
                      color={theme.primaryColor}
                      component="a"
                      href="/overview"
                      aria-label="Go to dashboard"
                    >
                      Dashboard
                    </TranslucentButton>
                  );
                }
                return (
                  <>
                    <Button
                      variant="default"
                      component="a"
                      href={ROUTES.login}
                      aria-label="Log in to your account"
                    >
                      Log in
                    </Button>

                    <TranslucentButton
                      color={theme.primaryColor}
                      component="a"
                      href={ROUTES.signup}
                      leftIcon={<UserCheck size={16} />}
                      aria-label="Create a free account"
                    >
                      Create free account
                    </TranslucentButton>
                  </>
                );
              })()}
            </Group>

            <Burger
              opened={drawerOpened}
              onClick={toggleDrawer}
              color={theme.colors.gray[5]}
              display={{ md: 'none', xs: 'block' }}
              aria-label="Toggle navigation menu"
            />
          </Group>
        </Container>
      </Box>

      <Drawer
        size="100%"
        padding="md"
        zIndex={1000000}
        title="Menu"
        opened={drawerOpened}
        onClose={closeDrawer}
        display={{ sm: 'block', md: 'none' }}
      >
        <ScrollArea h={`calc(100vh - ${rem(80)})`} mx={`-${theme.spacing.md}`}>
          <Divider my="sm" />

          <HeaderLink href="/">Home</HeaderLink>

          <HeaderLink onClick={toggleLinks}>
            <Center inline>
              <Box component="span" mr={5}>
                Features
              </Box>

              <IconChevronDown
                color={theme.colors.gray[6]}
                style={{ width: rem(16), height: rem(16) }}
              />
            </Center>
          </HeaderLink>

          <Collapse in={linksOpened}>{links}</Collapse>

          {isBillingEnabled() && <HeaderLink href="/pricing">Pricing</HeaderLink>}

          <Divider my="sm" />

          <Stack align="center" pb="xl" px="md" mt="xl">
            {(() => {
              if (isLoggedIn) {
                return (
                  <TranslucentButton
                    fullWidth
                    color={theme.primaryColor}
                    component="a"
                    href="/overview"
                    aria-label="Go to dashboard"
                  >
                    Dashboard
                  </TranslucentButton>
                );
              }
              return (
                <>
                  <Button
                    variant="default"
                    component="a"
                    href={ROUTES.login}
                    fullWidth
                    aria-label="Log in to your account"
                  >
                    Log in
                  </Button>

                  <TranslucentButton
                    fullWidth
                    color={theme.primaryColor}
                    component="a"
                    href={ROUTES.signup}
                    leftIcon={<UserCheck size={16} />}
                    aria-label="Create a free account"
                  >
                    Create free account
                  </TranslucentButton>
                </>
              );
            })()}
          </Stack>
        </ScrollArea>
      </Drawer>
    </>
  );
};
