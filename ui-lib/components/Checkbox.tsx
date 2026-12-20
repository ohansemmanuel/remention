import { Checkbox as BaseCheckbox, CheckboxProps } from '@mantine/core';

export const Checkbox = ({ ...restProps }: CheckboxProps) => {
  return (
    <BaseCheckbox
      sx={(t) => ({
        cursor: 'pointer',
        padding: t.spacing.xs,
        borderRadius: t.radius.sm,
        '&:hover': {
          borderRadius: t.radius.lg,
          backgroundColor: t.colors.dark[5],
        },
      })}
      classNames={{
        root: 'nowheel nodrag',
        input: 'nowheel nodrag',
      }}
      styles={(t) => ({
        labelWrapper: {
          width: '100%',
        },
        label: {
          cursor: 'pointer',
          width: '100%',
        },
      })}
      {...restProps}
    />
  );
};
