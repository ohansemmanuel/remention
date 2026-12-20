import axios from 'axios';
import { Logger } from 'tslog';

import { storage } from '@app/utils/storage';
import { getAppUrl } from '@app/constants/app';
import { validateEnv } from '@app/utils/validateEnv';
import { STORAGE_BUCKETS } from '@app/constants/storage';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';

import { AutomationService } from '.';
import { AutomationId } from '../Automation.types/AutomationId';
import { getAutomationScreenshotToken } from '../Automation.utils/automationScreenshotToken';

const log = new Logger({ name: 'automation-preview-image' });

const PREVIEW_VIEWPORT = { width: 1200, height: 630 };

/**
 * Preview images are stored as `automation_preview_images/<automationId>_<timestamp>.png`.
 * A duplicated automation starts with its source's image, which it must never delete.
 */
const isOwnPreviewImageKey = (automationId: AutomationId, key: string) =>
  key.startsWith(`${STORAGE_BUCKETS.AUTOMATION_PREVIEW_IMAGES}/${automationId}`);

const getScreenshotPageUrl = (automationId: AutomationId) =>
  `${getAppUrl()}/automation/_DO_NOT_EXPOSE_TO_CLIENT__SCREENSHOT_VIEWS/${automationId}?token=${getAutomationScreenshotToken(
    automationId
  )}`;

/**
 * Screenshots a page with a Browserless-compatible `/screenshot` REST endpoint
 * (Browserless cloud or the self-hosted `ghcr.io/browserless/chromium` image).
 */
const takeScreenshot = async (url: string) => {
  const response = await axios.post<ArrayBuffer>(
    `${validateEnv('BROWSERLESS_URL').replace(/\/+$/, '')}/screenshot`,
    {
      url,
      viewport: PREVIEW_VIEWPORT,
      options: { type: 'png' },
      gotoOptions: { waitUntil: 'networkidle0', timeout: 60_000 },
    },
    {
      timeout: 120_000,
      responseType: 'arraybuffer',
      params: { token: validateEnv('BROWSERLESS_TOKEN') },
    }
  );

  return Buffer.from(response.data);
};

/**
 * Generates and deletes automation preview images (optional `automationPreviewImages` feature).
 * Runs in the `automation-preview-image` job, enqueued by `queueAutomationPreviewImage`.
 */
export class AutomationPreviewImageService {
  /**
   * Screenshots the automation, stores the image and saves it on the automation,
   * then deletes the image it replaces
   */
  public static async generate(automationId: AutomationId) {
    if (!isFeatureEnabled('automationPreviewImages')) {
      logFeatureDisabledOnce('automationPreviewImages');
      return { type: 'feature_disabled' } as const;
    }

    const automationResult = await AutomationService.getAutomationById(automationId);

    if (automationResult.type === 'automation_not_found') {
      return { type: 'automation_not_found' } as const;
    }

    const image = await takeScreenshot(getScreenshotPageUrl(automationId));

    const { key, url } = await storage.upload(
      `${STORAGE_BUCKETS.AUTOMATION_PREVIEW_IMAGES}/${automationId}_${Date.now()}.png`,
      image,
      { contentType: 'image/png' }
    );

    const saveResult = await AutomationService.setPreviewImage(automationId, { id: key, url });

    if (saveResult.type === 'automation_not_found') {
      // Deleted while the screenshot was taken
      await storage.delete(key);
      return { type: 'automation_not_found' } as const;
    }

    const previousKey = automationResult.data.metadata?.previewImages?.['1200x630']?.id;

    if (previousKey && previousKey !== key) {
      await this.delete(automationId, previousKey);
    }

    log.info('Automation preview image generated', { automationId, key });

    return { type: 'success', data: { key, url } } as const;
  }

  /**
   * Deletes a preview image of the automation. Keys of other automations are ignored.
   */
  public static async delete(automationId: AutomationId, key: string) {
    if (!isOwnPreviewImageKey(automationId, key)) {
      return { type: 'not_own_image' } as const;
    }

    await storage.delete(key);

    return { type: 'success' } as const;
  }
}
