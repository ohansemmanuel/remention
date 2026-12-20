export type LTDTier = 'tier-1' | 'tier-2' | 'tier-3' | 'tier-4' | 'tier-5';

export type LTDRedemptionCodeStatus = 'active' | 'used' | 'expired';

export type LTDRedemptionCode = {
  id: string;
  code: string;
  tier: LTDTier;
  status: LTDRedemptionCodeStatus;
  createdAt: string;
  usedAt?: string;
  usedBy?: string; // user email
  expiresAt?: string;
  partner: string; // e.g., 'rockethub'
};

export type ValidateRedemptionCodeResponse =
  | {
      type: 'valid';
      redemptionCode: LTDRedemptionCode;
    }
  | {
      type: 'not_found' | 'used' | 'expired' | 'error';
      message: string;
    };

export type UseRedemptionCodeRequest = {
  code: string;
  userEmail: string;
};

export type UseRedemptionCodeResponse =
  | {
      type: 'success';
      redemptionCode: LTDRedemptionCode;
    }
  | {
      type: 'error';
      message: string;
    };
