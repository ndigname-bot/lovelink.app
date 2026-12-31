"use client";

import { motion } from "framer-motion";

/**
 * App-wide seamless route transition (Home -> Dashboard -> My Gifts -> Inbox).
 */
export default function Template({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-full flex-1 flex flex-col"
    >
      {children}
    </motion.div>
  );
}
