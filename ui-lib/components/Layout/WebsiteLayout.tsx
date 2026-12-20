import { Box } from '@mantine/core';
import Footer from 'features/Navigation/Footer';
import { Header } from 'features/Navigation/Header';
import { PropsWithChildren } from 'react';

export default function WebsiteLayout({ children }: PropsWithChildren<{}>) {
  return (
    <Box
      sx={(t) => ({
        background: t.colors.dark[9],
      })}
    >
      <Header />
      {children}
      <Footer />
    </Box>
  );
}
