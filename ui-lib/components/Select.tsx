import { Select as BaseSelect, SelectProps, rem, CSSObject } from '@mantine/core';

export const Select = ({
  transparent = true,
  inputStyles = {},
  itemStyles = {},
  dropdownStyles = {},
  maxDropdownHeight = 400,
  ...restProps
}: SelectProps & {
  transparent?: boolean;
  inputStyles?: CSSObject;
  itemStyles?: CSSObject;
  dropdownStyles?: CSSObject;
  maxDropdownHeight?: number;
}) => (
  <BaseSelect
    maxDropdownHeight={maxDropdownHeight}
    {...restProps}
    styles={(t) => ({
      input: {
        ...(transparent && {
          background: 'transparent',
        }),
        paddingRight: '1rem',
        border: `1px solid ${t.colors.gray[9]}`,
        ...inputStyles,
      },
      label: {
        opacity: 0.7,
        paddingBottom: '5px',
        fontSize: '0.75rem',
      },
      dropdown: {
        paddingTop: `${rem(10)} !important`,
        paddingLeft: `${rem(5)} !important`,
        paddingRight: `${rem(5)} !important`,
        border: `1px solid ${t.colors.gray[9]}`,
        backgroundColor: t.colors.dark[9],
        ...dropdownStyles,
      },
      rightSection: {
        width: '1.2rem',
      },
      item: {
        fontSize: '0.8rem',
        marginBottom: rem(6),
        paddingBottom: rem(6),
        paddingTop: rem(6),
        ':hover': {
          color: 'white',
          backgroundColor: t.colors.dark[6],
        },
        ...itemStyles,
      },
    })}
  />
);
