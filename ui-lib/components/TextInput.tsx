import {
  Center,
  Avatar,
  CSSObject,
  TextInputProps,
  TextInput as BaseTextInput,
} from '@mantine/core';
import { IconLink } from '@tabler/icons-react';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';

import { FadeIn } from './FadeIn';
import { getDomainWithoutWWW, isValidUrl } from '../utils/getDomainWithoutWWW';

export const TextInput = ({
  inputProps,
  focusOutlineColor,
  transparent = true,
  withUrlIcon = false,
  ...restProps
}: TextInputProps & {
  inputProps?: CSSObject;
  transparent?: boolean;
  focusOutlineColor?: string;
  withUrlIcon?: boolean;
}) => (
  <BaseTextInput
    {...restProps}
    styles={(t) => ({
      input: {
        ...(transparent && {
          background: 'transparent',
        }),
        border: `1px solid ${t.colors.gray[9]}`,
        ...(focusOutlineColor && {
          '&:focus': {
            borderColor: `${focusOutlineColor}`,
          },
          '&:focus-within': {
            borderColor: `${focusOutlineColor}`,
          },
        }),
        ...inputProps,
      },
      label: {
        paddingBottom: '5px',
        opacity: 0.7,
      },
    })}
    {...(withUrlIcon && {
      icon: (
        <FadeIn key={restProps.value?.toString()}>
          {restProps.value && isValidUrl(restProps.value?.toString()).valid ? (
            <Avatar
              size={20}
              radius="50%"
              src={`${GOOGLE_FAVICON_URL}${getDomainWithoutWWW(restProps.value?.toString())}`}
            />
          ) : (
            <Center>
              <IconLink size={20} color="gray" />
            </Center>
          )}
        </FadeIn>
      ),
    })}
  />
);
