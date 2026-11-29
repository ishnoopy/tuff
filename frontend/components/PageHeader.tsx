"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import type React from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, action, className }: PageHeaderProps) {
  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={cn("flex items-start justify-between gap-3 mb-6", className)}
    >
      <div className="min-w-0 space-y-1">
        <motion.h1
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="text-4xl font-black leading-none tracking-normal text-foreground font-serif break-words text-balance"
        >
          {title}
        </motion.h1>
        {subtitle && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, delay: 0.06 }}
            className="max-w-[34rem] text-sm font-medium leading-snug text-muted-foreground"
          >
            {subtitle}
          </motion.p>
        )}
      </div>
      {action && (
        <motion.div
          className="shrink-0"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.16, delay: 0.06 }}
        >
          {action}
        </motion.div>
      )}
    </motion.header>
  );
}
