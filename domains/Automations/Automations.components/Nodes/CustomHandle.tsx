import { CSSProperties } from 'react';
import { useHover } from '@mantine/hooks';
import { Handle, Position } from '@xyflow/react';
import { useMantineTheme } from '@mantine/core';

type HandlePositionStyles = {
  [key in Position]?: CSSProperties;
};

type CustomHandleProps = {
  id?: string;
  position: Position;
  parentHovered: boolean;
  style?: CSSProperties;
  type: 'source' | 'target';
};

const getPositionStyles = (position: Position): CSSProperties => {
  const positionStyles: HandlePositionStyles = {
    [Position.Left]: {
      top: '50%',
      transform: 'translateX(-50%)',
    },
    [Position.Right]: {
      top: '50%',
      transform: 'translateX(50%)',
    },
    [Position.Top]: {
      left: '50%',
      transform: 'translateY(-50%)',
    },
    [Position.Bottom]: {
      left: '50%',
      transform: 'translateY(50%)',
    },
  };

  return positionStyles[position] || {};
};

export const CustomHandle = ({
  id,
  type,
  position,
  parentHovered,
  style = {},
}: CustomHandleProps) => {
  const theme = useMantineTheme();
  const { hovered, ref } = useHover();

  const isVisible = parentHovered || hovered;

  const baseStyle: CSSProperties = {
    zIndex: 1,
    width: 20,
    height: 20,
    borderRadius: '50%',
    opacity: isVisible ? 1 : 0.01,
    background: theme.colors.dark[8],
    transition: 'opacity 0.2s ease-in-out',
    border: `2px solid ${theme.colors.gray[8]}`,
  };

  const positionStyle = getPositionStyles(position);

  return (
    <Handle
      ref={ref}
      id={id}
      type={type}
      position={position}
      style={{
        ...baseStyle,
        ...positionStyle,
        ...style,
      }}
    />
  );
};
