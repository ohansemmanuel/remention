import { useRouter } from 'next/router';

export const isDoNotExposeToClientPath = (path: string) => {
  return path.includes('_DO_NOT_EXPOSE_TO_CLIENT__');
};

export const useIsDoNotExposeToClientPath = () => {
  const router = useRouter();
  return isDoNotExposeToClientPath(router.pathname);
};
