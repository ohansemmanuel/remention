import { platforms } from '@app/domains/Mention/Mention.constants/platforms';

export type Tab = (typeof platforms)[number];

export type Msg = {
  type: 'mentions_brand_tab_clicked';
  brand: Tab['type'];
};
