import React from 'react';
import { Box, Sx, Table, TableProps } from '@mantine/core';

export const ResponsiveTable = (
  props: TableProps & React.RefAttributes<HTMLTableElement> & { scrollAreaStyles?: Sx }
) => (
  <Box
    pb="xl"
    sx={{
      overflowX: 'auto',
    }}
  >
    <Table {...props} />
  </Box>
);
