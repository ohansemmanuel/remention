import { useState, useEffect, useRef } from 'react';

/**
 * Cycles through messages with a character-by-character typing effect.
 * Types out each message, pauses, then types the next one.
 */
export const useProgressiveText = (messages: string[], intervalMs = 2500) => {
  const [displayed, setDisplayed] = useState('');
  const messagesRef = useRef(messages);
  const msgIndex = useRef(0);
  const charIndex = useRef(0);
  const phase = useRef<'typing' | 'paused'>('typing');

  messagesRef.current = messages;

  useEffect(() => {
    if (messages.length === 0) return undefined;

    const TYPING_SPEED_MS = 30;
    const currentMsg = () => messagesRef.current[msgIndex.current] ?? '';

    const tick = () => {
      if (phase.current === 'typing') {
        const msg = currentMsg();
        if (charIndex.current < msg.length) {
          charIndex.current += 1;
          setDisplayed(msg.slice(0, charIndex.current));
        } else {
          phase.current = 'paused';
        }
      }
    };

    const typingTimer = setInterval(tick, TYPING_SPEED_MS);

    const advanceTimer = setInterval(() => {
      if (msgIndex.current < messagesRef.current.length - 1) {
        msgIndex.current += 1;
        charIndex.current = 0;
        phase.current = 'typing';
        setDisplayed('');
      }
    }, intervalMs);

    tick();

    return () => {
      clearInterval(typingTimer);
      clearInterval(advanceTimer);
    };
  }, [messages.length, intervalMs]);

  return displayed;
};
