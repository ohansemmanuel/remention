import { Checkbox, MultiSelect, rem, SelectItemProps } from '@mantine/core';
import { forwardRef } from 'react';
import { titleCase } from 'title-case';

export type Option<T> = { value: T; label: string };

type Props<T> = {
  data: Option<T>[];
  selectedValues: T[];
  setSelectedValues: (values: T[]) => void;
  placeholder?: string;
};

export const MultiSelector = <T extends string | number>({
  data,
  selectedValues,
  setSelectedValues,
  placeholder,
}: Props<T>) => {
  const MultiSelectCheckboxItem = forwardRef<HTMLInputElement, SelectItemProps>(
    ({ label, value: itemValue, ...others }, ref) => {
      if (!itemValue) return null;

      return (
        <Checkbox
          ref={ref}
          {...others}
          p="xs"
          size="sm"
          radius="sm"
          role="option"
          label={titleCase(label?.toString() || '')}
          checked={selectedValues.includes(itemValue as T)}
          onChange={(event) => {
            const isChecked = event.currentTarget.checked;
            const valueWithoutItem = selectedValues.filter((v) => v !== (itemValue as T));

            setSelectedValues(isChecked ? [...valueWithoutItem, itemValue as T] : valueWithoutItem);
          }}
          styles={(t) => ({
            root: {
              border: 0,
            },
          })}
        />
      );
    }
  );

  return (
    <MultiSelect
      data={data.map((item) => ({ ...item, value: String(item.value) }))}
      value={selectedValues.map(String)}
      onChange={(values: string[]) => {
        setSelectedValues(values.map((v) => (typeof v === 'number' ? Number(v) : v) as T));
      }}
      searchable
      clearable
      filter={() => true}
      placeholder={placeholder}
      itemComponent={MultiSelectCheckboxItem}
      styles={(t) => ({
        input: {
          background: 'transparent',
          border: `1px solid ${t.colors.gray[9]}`,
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
          border: 0,
          backgroundColor: t.colors.dark[9],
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
        },
      })}
    />
  );
};
