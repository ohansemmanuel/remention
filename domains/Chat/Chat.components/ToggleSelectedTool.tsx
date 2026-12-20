import { useHover } from '@mantine/hooks';
import React, { PropsWithChildren } from 'react';
import { CloseButton, DefaultMantineColor } from '@mantine/core';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

type ToggleSelectedToolProps = {
  onRemove: () => void;
  label: string;
  color?: DefaultMantineColor;
  icon?: React.ReactNode;
};

export const ToggleSelectedTool = ({
  icon,
  label,
  onRemove,
  color,
}: PropsWithChildren<ToggleSelectedToolProps>) => {
  const { hovered, ref } = useHover<HTMLButtonElement>();

  return (
    <TranslucentButton
      compact
      ref={ref}
      color={color}
      onClick={onRemove}
      leftIcon={hovered ? <CloseButton aria-label="Remove tool" size={20} color={color} /> : icon}
    >
      {label}
    </TranslucentButton>
  );
};
