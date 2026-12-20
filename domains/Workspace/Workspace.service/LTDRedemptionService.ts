import { Logger } from 'tslog';
import { firestore } from 'firebase-admin';
import { assertNever } from '@app/utils/assertNever';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import {
  LTDTier,
  LTDRedemptionCode,
  LTDRedemptionCodeStatus,
  UseRedemptionCodeResponse,
  ValidateRedemptionCodeResponse,
} from '../Workspace.types/LTDRedemptionCode';

initializeFirebaseAdmin();

const log = new Logger({ name: 'LTDRedemptionService' });

type LTDRedemptionCodeDTO = {
  id: string;
  code: string;
  tier: LTDTier;
  status: LTDRedemptionCodeStatus;
  createdAt: string;

  usedAt?: string;
  usedBy?: string;
  expiresAt?: string;
  partner: string;
};

export class LTDRedemptionService {
  private static db = firestore();
  private static collection = this.db.collection('ltd_redemption_codes');

  /**
   * Maps DTO to domain object
   */
  private static mapDTOToRedemptionCode(dto: LTDRedemptionCodeDTO): LTDRedemptionCode {
    return {
      id: dto.id,
      code: dto.code,
      tier: dto.tier,
      status: dto.status,
      createdAt: dto.createdAt,
      usedAt: dto.usedAt,
      usedBy: dto.usedBy,
      expiresAt: dto.expiresAt,
      partner: dto.partner,
    };
  }

  /**
   * Validates a redemption code
   */
  public static async validateRedemptionCode(
    code: string
  ): Promise<ValidateRedemptionCodeResponse> {
    try {
      const snapshot = await this.collection.where('code', '==', code).limit(1).get();

      if (snapshot.empty) {
        return {
          type: 'not_found',
          message: 'Invalid redemption code',
        };
      }

      const doc = snapshot.docs[0];

      const redemptionCode = this.mapDTOToRedemptionCode(doc.data() as LTDRedemptionCodeDTO);

      switch (redemptionCode.status) {
        case 'used':
          return { type: 'used', message: 'Redemption code has already been used' };

        case 'expired':
          return { type: 'expired', message: 'Redemption code has expired' };

        case 'active':
          // Check if code has an expiry date and is past it
          if (redemptionCode.expiresAt && new Date(redemptionCode.expiresAt) < new Date()) {
            // Mark as expired
            await this.collection.doc(redemptionCode.id).update({ status: 'expired' });

            return { type: 'expired', message: 'Redemption code has expired' };
          }

          return { type: 'valid', redemptionCode };

        default:
          return assertNever(redemptionCode.status);
      }
    } catch (error) {
      log.error('Error validating redemption code', { error, code });

      return { type: 'error', message: 'Failed to validate redemption code' };
    }
  }

  /**
   * Uses a redemption code (marks it as used)
   */
  public static async useRedemptionCode(
    code: string,
    userEmail: string
  ): Promise<UseRedemptionCodeResponse> {
    try {
      const validationResult = await this.validateRedemptionCode(code);

      switch (validationResult.type) {
        case 'used':
        case 'error':
        case 'expired':
        case 'not_found':
          return { type: 'error', message: validationResult.message };

        case 'valid': {
          const redemptionCode = validationResult.redemptionCode;

          // Mark as used
          const updatedCode: LTDRedemptionCode = {
            ...redemptionCode,
            status: 'used',
            usedBy: userEmail,
            usedAt: new Date().toISOString(),
          };

          await this.collection.doc(redemptionCode.id).update({
            status: 'used',
            usedAt: updatedCode.usedAt,
            usedBy: updatedCode.usedBy,
          });

          log.info('Redemption code used successfully', {
            code,
            userEmail,
            tier: redemptionCode.tier,
          });

          return { type: 'success', redemptionCode: updatedCode };
        }

        default:
          return assertNever(validationResult);
      }
    } catch (error) {
      log.error('Error using redemption code', { error, code, userEmail });
      return { type: 'error', message: 'Failed to use redemption code' };
    }
  }
}
