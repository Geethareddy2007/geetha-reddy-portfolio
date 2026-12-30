import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type FadeDirection = 'bottom' | 'left' | 'right' | 'top' | 'none';

interface ScrollFadeProps {
  children: React.ReactNode;
  direction?: FadeDirection;
  duration?: number;
  delay?: number;
  className?: string;
}

/**
 * Native React 19 / Framer Motion equivalent of react-reveal/Fade
 * used in the original portfolio (Skills, Proficiency, Education, EducationCard, Projects).
 */
export const ScrollFade: React.FC<ScrollFadeProps> = ({
  children,
  direction = 'bottom',
  duration = 0.85,
  delay = 0,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const offset =
    direction === 'bottom'
      ? { y: 34, x: 0 }
      : direction === 'top'
        ? { y: -34, x: 0 }
        : direction === 'left'
          ? { x: -40, y: 0 }
          : direction === 'right'
            ? { x: 40, y: 0 }
            : { x: 0, y: 0 };

  return (
    <motion.div
      initial={{ opacity: 0, ...offset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
