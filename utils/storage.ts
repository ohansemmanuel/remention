import { AwsClient } from 'aws4fetch';
import { R2_URL, STORAGE_BUCKETS } from '@app/constants/storage';
import { fetchWithTimeout } from './fetchWithTimeout';

interface imageOptions {
  contentType?: string;
  width?: number;
  height?: number;
}

/**
 * Edge-compatible storage client for uploading images to R2.
 */
class StorageClient {
  private client: AwsClient;

  constructor() {
    this.client = new AwsClient({
      accessKeyId: process.env.STORAGE_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY || '',
      service: 's3',
      region: 'auto',
    });
  }

  async upload(key: string, body: Blob | Buffer | string, opts?: imageOptions) {
    let uploadBody: Blob | Buffer;

    /**
     * Check if key is a valid storage bucket
     */
    if (!Object.values(STORAGE_BUCKETS).some((bucket) => key.startsWith(bucket))) {
      throw new Error('Invalid storage bucket');
    }

    if (typeof body === 'string') {
      if (this.isBase64(body)) {
        uploadBody = this.base64ToArrayBuffer(body, opts);
      } else if (this.isUrl(body)) {
        uploadBody = await this.urlToBlob(body, opts);
      } else {
        throw new Error('Invalid input: Not a base64 string or a valid URL');
      }
    } else {
      uploadBody = body;
    }

    const headers: Record<string, string> = {};

    if (uploadBody instanceof Blob) {
      headers['Content-Length'] = uploadBody.size.toString();
    } else if (Buffer.isBuffer(uploadBody)) {
      headers['Content-Length'] = uploadBody.length.toString();
    }

    if (opts?.contentType) headers['Content-Type'] = opts.contentType;

    try {
      const url = new URL(`${process.env.STORAGE_ENDPOINT}/${key}`);

      const res = await this.client.fetch(url, {
        method: 'PUT',
        headers,
        body: uploadBody,
      });

      if (!res.ok) {
        throw new Error(`Storage upload failed with status ${res.status}: ${res.statusText}`);
      }

      return {
        key,
        url: `${R2_URL}/${key}`,
      };
    } catch (error) {
      throw new Error(
        `Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async fetch(key: string) {
    return this.client.fetch(`${process.env.STORAGE_ENDPOINT}/${key}`);
  }

  async delete(key: string) {
    await this.client.fetch(`${process.env.STORAGE_ENDPOINT}/${key}`, {
      method: 'DELETE',
    });

    return { success: true, key };
  }

  async getSignedUrl(key: string) {
    const url = new URL(`${process.env.STORAGE_ENDPOINT}/${key}`);

    // 10 minutes expiration
    url.searchParams.set('X-Amz-Expires', '600');

    const signed = await this.client.sign(url, {
      method: 'PUT',
      aws: {
        signQuery: true,
        allHeaders: true,
      },
    });

    return signed.url;
  }

  private base64ToArrayBuffer(base64: string, opts?: imageOptions) {
    const base64Data = base64.replace(/^data:.+;base64,/, '');
    const paddedBase64Data = base64Data.padEnd(
      base64Data.length + ((4 - (base64Data.length % 4)) % 4),
      '='
    );

    const binaryString = atob(paddedBase64Data);
    const byteArray = new Uint8Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
      byteArray[i] = binaryString.charCodeAt(i);
    }

    const blobProps: BlobPropertyBag = {};
    if (opts?.contentType) blobProps['type'] = opts.contentType;
    return new Blob([byteArray], blobProps);
  }

  private isBase64(str: string): boolean {
    const regex = /^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,([^\s]*)$/;
    return regex.test(str);
  }

  private isUrl(str: string): boolean {
    try {
      new URL(str);
      return true;
    } catch (_) {
      return false;
    }
  }

  private async urlToBlob(url: string, opts?: imageOptions): Promise<Blob> {
    let response: Response;

    if (opts?.height || opts?.width) {
      try {
        const proxyUrl = new URL('https://wsrv.nl');
        proxyUrl.searchParams.set('url', url);
        if (opts.width) proxyUrl.searchParams.set('w', opts.width.toString());
        if (opts.height) proxyUrl.searchParams.set('h', opts.height.toString());
        proxyUrl.searchParams.set('fit', 'cover');
        response = await fetchWithTimeout(proxyUrl.toString());
      } catch (error) {
        response = await fetch(url);
      }
    } else {
      response = await fetch(url);
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch URL: ${response.statusText}`);
    }

    const blob = await response.blob();

    if (opts?.contentType) {
      return new Blob([blob], { type: opts.contentType });
    }
    return blob;
  }
}

export const storage = new StorageClient();

export const isStored = (url: string) => {
  if (!R2_URL) {
    throw new Error('Storage URL not set');
  }
  return url.startsWith(R2_URL);
};
