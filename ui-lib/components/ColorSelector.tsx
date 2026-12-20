import {
  Box,
  Flex,
  rem,
  Stack,
  Button,
  Center,
  Popover,
  TextInput,
  ColorPicker as MantineColorPicker,
} from '@mantine/core';
import React, { useState } from 'react';
import { Pencil, ChevronDown } from 'tabler-icons-react';

import { assertNever } from '@app/utils/assertNever';

type ColorSelectorProps = {
  onValueChange: (newValue: string) => void;
  value: string;
  swatches?: string[];
  minimal?: boolean;
  variant: 'bare' | 'popup';
};

const DEFAULT_SWATCHES = [
  '#FFFFFF',
  '#000000',
  '#25262b',
  '#1A1B1E',
  '#868e96',
  '#fa5252',
  '#e64980',
  '#be4bdb',
  '#7950f2',
  '#4c6ef5',
  '#228be6',
  '#15aabf',
  '#12b886',
  '#40c057',
  '#82c91e',
  '#fab005',
  '#fd7e14',
];

const BareColorSelector = ({
  onValueChange,
  value,
  minimal,
  swatches = DEFAULT_SWATCHES,
}: Omit<ColorSelectorProps, 'variant'>) => {
  const [withPicker, setWithPicker] = useState(!minimal);

  return (
    <Stack
      align="center"
      spacing={rem(6)}
      sx={{
        width: '99%',
        maxWidth: '100%',
      }}
    >
      <MantineColorPicker
        format="hex"
        value={value}
        onChange={(newColor: string) => onValueChange(newColor)}
        swatches={swatches}
        sx={{
          width: '100%',
        }}
        withPicker={withPicker}
        styles={{
          swatch: {
            borderRadius: '50%',
          },
        }}
      />

      {minimal && (
        <Button
          size="xs"
          ml="auto"
          variant="subtle"
          color="dark"
          onClick={() => {
            setWithPicker((prev) => !prev);
          }}
        >
          {withPicker ? 'Hide picker' : 'Show picker'}
        </Button>
      )}

      <TextInput
        value={value}
        icon={
          <Box
            w={15}
            h={15}
            bg={value}
            sx={{
              borderRadius: '50%',
            }}
          />
        }
        sx={{
          width: '100%',
        }}
        onChange={(e) => onValueChange(e.target.value)}
        rightSection={<Pencil size={12} />}
      />
    </Stack>
  );
};

const ColorIndicator = (props: { value: string }) => (
  <Flex
    sx={(t) => ({
      borderRadius: t.radius.md,
      backgroundColor: t.colors.dark[6],
      cursor: 'pointer',
    })}
  >
    <Box
      w={30}
      h={25}
      sx={(t) => ({
        background: props.value,
        borderTopLeftRadius: t.radius.md,
        borderBottomLeftRadius: t.radius.md,
        border: `1px solid ${t.colors.dark[4]}`,
      })}
    />
    <Center
      sx={(t) => ({
        borderTopRightRadius: t.radius.md,
        borderBottomRightRadius: t.radius.md,
        border: '1px solid transparent',
      })}
      px="1px"
    >
      <ChevronDown size="1rem" opacity="0.5" />
    </Center>
  </Flex>
);

export const ColorSelector = (props: ColorSelectorProps) => {
  switch (props.variant) {
    case 'bare':
      return <BareColorSelector {...props} />;

    case 'popup':
      return (
        <Popover width={200} position="bottom" withArrow shadow="md" closeOnClickOutside>
          <Popover.Target>
            <Box>
              <ColorIndicator value={props.value} />
            </Box>
          </Popover.Target>
          <Popover.Dropdown
            sx={(t) => ({
              boxShadow: t.shadows.lg,
              borderRadius: t.radius.lg,
              backgroundColor: t.colors.dark[9],
              border: `2px solid ${t.colors.dark[7]}`,
            })}
          >
            <BareColorSelector {...props} />
          </Popover.Dropdown>
        </Popover>
      );

    default:
      return assertNever(props.variant);
  }
};

ColorSelector.Indicator = ColorIndicator;
