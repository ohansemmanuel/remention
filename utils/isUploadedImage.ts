import { isDataImageURI } from './isDataImageURI';

export function isUploadedImage(src: string) {
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  return storageBucket ? src.includes(storageBucket) : !isDataImageURI(src);
}
