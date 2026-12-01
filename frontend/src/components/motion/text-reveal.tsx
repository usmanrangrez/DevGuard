import { motion, useReducedMotion } from "motion/react"

/**
 * Word-by-word blur-in, in the spirit of motion-primitives' TextEffect.
 * Screen readers get the full sentence once; the animated words are hidden from them.
 */
export function TextReveal({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  const words = text.split(" ")

  if (reduce) return <span className={className}>{text}</span>

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <motion.span
            key={`${word}-${index}`}
            className="inline-block whitespace-pre"
            initial={{ opacity: 0, filter: "blur(8px)", y: 6 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: delay + index * 0.06 }}
          >
            {index < words.length - 1 ? `${word} ` : word}
          </motion.span>
        ))}
      </span>
    </span>
  )
}
