import React from 'react';
import { Alignment, Fit, Layout, useRive } from '@rive-app/react-canvas';

import { ASSETS_BASE_URL } from '@app/constants/app';

type Props = {
  animation:
    | 'tag'
    | 'mail'
    | 'stack'
    | 'plug'
    | 'forms'
    | 'lock_open'
    | 'broadcast'
    | 'newsletter'
    | 'list_search'
    | 'list_details'
    | 'subscribers';
};

export const RiveEmptyState = ({ animation }: Props) => {
  const { RiveComponent } = useRive({
    src: `${ASSETS_BASE_URL}/animations/${animation}.riv`,
    stateMachines: animation,
    autoplay: true,
    layout: new Layout({
      fit: Fit.Cover,
      alignment: Alignment.Center,
    }),
  });

  return <RiveComponent />;
};
