export const LTD_PARTNERS = {
  ROCKETHUB: 'rockethub',
} as const;

export type LTDPartner = (typeof LTD_PARTNERS)[keyof typeof LTD_PARTNERS];
