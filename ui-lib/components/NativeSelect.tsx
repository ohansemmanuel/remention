import { NativeSelect as BaseSelect, NativeSelectProps, rem } from '@mantine/core';

export const NativeSelect = (props: NativeSelectProps) => (
  <BaseSelect
    {...props}
    styles={(t) => ({
      input: {
        background: 'transparent',
        border: `1px solid ${t.colors.gray[9]}`,
      },
      label: {
        paddingBottom: '5px',
        opacity: 0.9,
        fontSize: '0.75rem',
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
    })}
  />
);
