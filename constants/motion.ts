import { Variants } from 'framer-motion';

const parent: Variants = {
  visible: {
    opacity: 1,
    transition: {
      when: 'beforeChildren',
      staggerChildren: 0.1,
    },
  },
  hidden: { opacity: 0 },
};

const child: Variants = {
  visible: {
    opacity: 1,
    y: 0,
  },
  hidden: { opacity: 0, y: -10 },
  exit: { opacity: 0, y: 10 },
};

export const LIST_VARIANT = {
  parent,
  child,
};

const shadowParent: Variants = {
  visible: {
    opacity: 1,
    filter: 'blur(0px)',
    transition: {
      when: 'beforeChildren',
      staggerChildren: 0.3,
    },
  },
  hidden: { opacity: 0, filter: 'blur(0px)' },
};

const shadowChild: Variants = {
  visible: {
    filter: 'blur(0px)',
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
  hidden: { opacity: 0, y: -10, filter: 'blur(30px)' },
};

export const SHADOW_LIST_VARIANT = {
  parent: shadowParent,
  child: shadowChild,
};
