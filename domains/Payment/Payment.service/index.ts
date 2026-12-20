import { firestore } from 'firebase-admin';
import { createHmac, timingSafeEqual } from 'crypto';

import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { UserId } from '@app/domains/User/User.types/UserId';
import { redis, deleteKeysByPattern } from '@app/utils/redis';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';

import { LemonsqueezyInvoice, SubscriptionInvoiceDTO } from '../Payment.schema/lemonsqueezy';

initializeFirebaseAdmin();

export class PaymentService {
  private static db = firestore();
  public static paymentInvoicesCollectionRef = this.db.collection('payment_invoices');

  public static validateLemonsqueezyWebhookSecret({
    signature,
    rawBody,
  }: {
    signature?: string;
    rawBody: Uint8Array;
  }) {
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET ?? '';

    if (!secret) {
      return {
        type: 'no_secret_set',
      } as const;
    }

    if (!signature) {
      return {
        type: 'no_signature',
      } as const;
    }

    const hmac = createHmac('sha256', secret);
    const digest = new Uint8Array(hmac.update(rawBody).digest());
    const signatureBuffer = new Uint8Array(Buffer.from(signature || '', 'hex'));

    // timingSafeEqual throws on different lengths: treat that as a bad signature
    if (digest.length !== signatureBuffer.length || !timingSafeEqual(digest, signatureBuffer)) {
      return {
        type: 'invalid_signature',
      } as const;
    }

    return {
      type: 'valid',
    } as const;
  }

  public static saveSubscriptionInvoice = async ({
    uid,
    invoice,
  }: {
    uid: UserId;
    invoice: LemonsqueezyInvoice;
  }) => {
    const collection = this.paymentInvoicesCollectionRef;

    const dto: SubscriptionInvoiceDTO = {
      uid,
      invoice,
    };

    const result = await collection.add(dto);

    // Invalidate all cached invoice lists for this user (with and without limits)
    const cachePattern = `payment:invoices:${uid}*`;
    await deleteKeysByPattern(redis, cachePattern);

    return result;
  };

  public static getUserSubscriptionInvoices = async ({
    uid,
    limit,
  }: {
    uid: UserId;
    limit?: number;
  }): Promise<LemonsqueezyInvoice[]> => {
    // Self-hosted mode: no invoices (also avoids needing the Firestore index below)
    if (!isBillingEnabled()) {
      return [];
    }

    const cacheKey = redisKeys.payment.invoices(uid, limit);

    return wrapRedis(
      cacheKey,
      async () => {
        let query = this.paymentInvoicesCollectionRef
          .where('uid', '==', uid)
          .orderBy('invoice.attributes.created_at', 'desc') as FirebaseFirestore.Query;

        if (typeof limit === 'number' && limit > 0) {
          query = query.limit(limit);
        }

        const snapshot = await query.get();

        const allInvoices = snapshot.docs.map((doc) => {
          const dto = doc.data() as SubscriptionInvoiceDTO;

          return dto.invoice;
        });

        // Deduplicate invoices by ID, keeping only the latest by updated_at
        const invoiceMap = new Map<string, LemonsqueezyInvoice>();

        for (const invoice of allInvoices) {
          const existingInvoice = invoiceMap.get(invoice.id);

          if (!existingInvoice) {
            invoiceMap.set(invoice.id, invoice);
          } else {
            const existingUpdatedAt = new Date(existingInvoice.attributes.updated_at);
            const currentUpdatedAt = new Date(invoice.attributes.updated_at);

            if (currentUpdatedAt > existingUpdatedAt) {
              invoiceMap.set(invoice.id, invoice);
            }
          }
        }

        return Array.from(invoiceMap.values());
      },
      {
        expireIn: 60 * 30, // 30 minutes
        skipCacheIfEmpty: true,
      }
    );
  };
}
