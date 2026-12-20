import { Radio as BaseRadio, RadioProps } from '@mantine/core';

export const Radio = ({ ...restProps }: RadioProps) => {
  return (
    <BaseRadio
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
        label: 'nowheel nodrag',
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

Radio.Group = BaseRadio.Group;
