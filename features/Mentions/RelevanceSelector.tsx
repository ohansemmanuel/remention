import { forwardRef } from 'react';
import { Box, Group, Text } from '@mantine/core';
import { Select } from '@app/ui-lib/components/Select';
import { Clock, SortAscending } from 'tabler-icons-react';

type Props = {
  relevance: 'most relevant' | 'latest';
  setRelevance: (relevance: 'most relevant' | 'latest') => void;
};

export const RelevanceSelector = ({ relevance, setRelevance }: Props) => {
  const SelectItem = forwardRef<
    HTMLDivElement,
    { label: 'Most Relevant' | 'Latest'; value: 'most relevant' | 'latest' }
  >(({ label, value }, ref) => (
    <Box ref={ref} onClick={() => setRelevance(value)} sx={{ cursor: 'pointer' }}>
      <Group
        noWrap
        p="xs"
        sx={(t) => ({
          cursor: 'pointer',
          borderRadius: t.radius.lg,
          ':hover': {
            color: 'white',
            backgroundColor: t.colors.dark[6],
          },
        })}
      >
        {value === 'most relevant' ? <SortAscending size={16} /> : <Clock size={16} />}

        <div>
          <Text size="sm" color={relevance === value ? 'white' : 'inherit'}>
            {label}
          </Text>
        </div>
      </Group>
    </Box>
  ));

  return (
    <Select
      value={relevance}
      data={[
        { value: 'latest', label: 'Latest' },
        { value: 'most relevant', label: 'Most Relevant' },
      ]}
      itemComponent={SelectItem}
    />
  );
};
