import { useEffect, useState } from 'react';
import { Avatar, AvatarProps } from '@mantine/core';

import { getSHA256Hash } from '@app/utils/getSHA256Hash';

export const EmailAvatar = ({
  email,
  label,
  size = 40,
  withDefaultImage = false,
  ...restProps
}: {
  email: string;
  label: string;
  size?: number;
  withDefaultImage?: boolean;
} & AvatarProps) => {
  const [emailHash, setEmailHash] = useState<string | null>(null);

  useEffect(() => {
    getSHA256Hash(email).then((hash) => {
      setEmailHash(hash);
    });
  }, []);

  const options = `seed=${emailHash}`;
  const defaultImage = encodeURIComponent(
    `https://api.dicebear.com/9.x/avataaars-neutral/png/${encodeURIComponent(options)}`
  );

  return (
    <Avatar
      size={size}
      radius="50%"
      src={
        emailHash
          ? `https://gravatar.com/avatar/${emailHash}?d=${withDefaultImage ? defaultImage : '404'}`
          : undefined
      }
      {...restProps}
    >
      {label === email ? `${email[0]}` : label}
    </Avatar>
  );
};
