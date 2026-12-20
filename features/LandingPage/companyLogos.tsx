import { supportedPlatforms } from '@app/constants/supportedPlatforms';
import { Box, Container, Tooltip } from '@mantine/core';
import Image from 'next/image';
import { motion } from 'framer-motion';
import React from 'react';

export default function CompanyLogos() {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 'clamp(1rem, 2vw, 2rem)',
        justifyContent: 'center',
      }}
    >
      {supportedPlatforms.map((platform, index) => (
        <motion.div
          key={platform.name}
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: 1, y: [-5, 5, -5] }}
          transition={{
            y: {
              duration: 2,
              ease: 'easeInOut',
              repeat: Infinity,
              delay: index * 0.2,
            },
            opacity: {
              duration: 0.5,
            },
          }}
        >
          <Tooltip label={platform.name} position="bottom" mt="xs">
            <Box
              sx={(theme) => ({
                padding: 'clamp(0.5rem, 1vw, 1rem)',
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.05)',
                backdropFilter: 'blur(4px)',
                width: '40px',
                height: '40px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                '&:hover': {
                  transform: 'scale(1.05)',
                  transition: 'transform 0.2s ease',
                },
                [`@media (max-width: ${theme.breakpoints.sm}px)`]: {
                  padding: '0.5rem',
                },
              })}
            >
              <Image
                src={platform.logo}
                alt={platform.name}
                width={40}
                height={40}
                style={{
                  width: 'auto',
                  height: 'auto',
                  maxWidth: 'clamp(30px, 8vw, 40px)',
                }}
              />
            </Box>
          </Tooltip>
        </motion.div>
      ))}
    </div>
  );
}
