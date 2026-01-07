"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";

type Props = {
  checked: boolean;
  onChange: () => void;
  indeterminate?: boolean;
};

export default function AnimatedCheckbox({
  checked,
  onChange,
  indeterminate,
}: Props) {
  return (
    <div className="p-2 aspect-square rounded-full hover:bg-gray-200">
      <button
        onClick={onChange}
        className="relative h-5 w-5 rounded-md border border-input-border bg-white flex items-center justify-center"
      >
        {(checked || indeterminate) && (
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-black rounded-md flex items-center justify-center"
          >
            {indeterminate ? (
              <div className="h-0.5 w-3 bg-white rounded-full" />
            ) : (
              <Check className="h-3 w-3 text-white" strokeWidth={3} />
            )}
          </motion.div>
        )}
      </button>
    </div>
  );
}
