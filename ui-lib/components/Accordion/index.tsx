import {
  Accordion as MantineAccordion,
  AccordionProps as MantineAccordionProps,
} from '@mantine/core';

export const Accordion = ({ children, ...props }: MantineAccordionProps) => {
  return (
    <MantineAccordion
      radius="lg"
      variant="separated"
      defaultValue="customization"
      styles={(t) => ({
        item: {
          border: 0,
          padding: 0,
          background: 'transparent',
        },
        label: {
          opacity: 0.6,
          fontSize: '0.95rem',
          position: 'relative',
          left: -4,
          flex: 'unset',
          ':hover': {
            opacity: 1,
          },
        },
        content: {
          opacity: 0.8,
        },
        control: {
          justifyContent: 'flex-end',
          padding: 0,
          paddingLeft: 4,
          ':hover': {
            background: 'transparent',
          },
          '&[data-active]': {
            paddingLeft: t.spacing.md,
          },
        },
        root: {
          border: 0,
        },
        chevron: {
          opacity: 0.6,
          marginLeft: '3px',
          transform: 'rotate(-90deg)',
          '&[data-rotate]': {
            transform: 'rotate(0deg)',
          },
          ':hover': {
            opacity: 1,
          },
        },
      })}
      {...props}
    >
      {children}
    </MantineAccordion>
  );
};

Accordion.Item = MantineAccordion.Item;
Accordion.Control = MantineAccordion.Control;
Accordion.Panel = MantineAccordion.Panel;
