import { MultiSelect as BaseMultiSelect, MultiSelectProps, rem } from '@mantine/core';

export const MultiSelect = (props: MultiSelectProps) => (
  <BaseMultiSelect
    {...props}
    transitionProps={{ duration: 150, transition: 'pop-top-left', timingFunction: 'ease' }}
    styles={(t) => ({
      input: {
        background: 'transparent',
        border: `1px solid ${t.colors.gray[9]}`,
      },
      label: {
        paddingBottom: '5px',
        opacity: 0.7,
      },
      dropdown: {
        paddingTop: `${rem(10)} !important`,
        paddingLeft: `${rem(5)} !important`,
        paddingRight: `${rem(5)} !important`,
        border: `1px solid ${t.colors.gray[9]}`,
        backgroundColor: t.colors.dark[9],
      },
      item: {
        fontSize: '0.8rem',
        marginBottom: rem(6),
        paddingBottom: rem(6),
        paddingTop: rem(6),
        ':hover': {
          color: 'white',
        },
      },
      value: {
        backgroundColor: t.colors.pink[9],
        fontWeight: 'bold',
        borderRadius: t.radius.lg,
      },
    })}
  />
);
