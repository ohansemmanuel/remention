import { Text, CSSObject, MantineTheme } from '@mantine/core';
import { motion } from 'framer-motion';

export const TypewriterEffect = ({
  text,
  sx,
}: {
  sx?: CSSObject | ((theme: MantineTheme) => CSSObject);
  text: string;
}) => (
  <motion.div
    key={text}
    initial={{ width: 0 }}
    animate={{ width: '100%' }}
    transition={{ duration: 2, ease: 'linear' }}
  >
    <Text
      sx={(theme) => ({
        fontWeight: 500,
        color: theme.colors.blue[4],
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        ...(typeof sx === 'function' ? sx(theme) : sx),
      })}
    >
      {text.split('').map((char, index) => (
        <motion.span
          key={index}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: index * 0.05 }}
        >
          {char}
        </motion.span>
      ))}
    </Text>
  </motion.div>
);
