"use client";

type ArrowSwapButtonProps = {
  children: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
};

export default function CustomButton({
  children,
  onClick,
  disabled,
  className = "",
}: ArrowSwapButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        group relative max-w-fit w-full rounded-full
        cursor-pointer
        bg-input-background hover:bg-accent
        transition-all duration-200
        active:scale-[0.97] active:bg-accent
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${className}
      `}
    >
      <div className="flex items-center justify-center px-4 py-3 md:px-6 md:py-4 gap-6">
        {/* =====================
            LEFT ARROW (DESKTOP ONLY)
           ===================== */}
        <span
          className="
            hidden md:inline-flex
            overflow-hidden
            justify-end
            transition-[width] duration-300
            w-20
            group-hover:w-0
          "
        >
          <svg
            width="117"
            height="15"
            viewBox="0 0 117 15"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-20"
          >
            <path
              d="M117.707 8.07112C118.098 7.6806 118.098 7.04743 117.707 6.65691L111.343 0.292946C110.953 -0.0975785 110.319 -0.0975785 109.929 0.292946C109.538 0.68347 109.538 1.31664 109.929 1.70716L115.586 7.36401L109.929 13.0209C109.538 13.4114 109.538 14.0446 109.929 14.4351C110.319 14.8256 110.953 14.8256 111.343 14.4351L117.707 8.07112ZM0 7.36401V8.36401H117V7.36401V6.36401H0V7.36401Z"
              fill="black"
            />
          </svg>
        </span>

        {/* =====================
            TEXT
           ===================== */}
        <span
          className="
            whitespace-nowrap
            text-lg md:text-2xl
            transition-colors duration-300
            group-hover:text-white
          "
        >
          {children}
        </span>

        {/* =====================
            RIGHT ARROW (DESKTOP ONLY)
           ===================== */}
        <span
          className="
            hidden md:inline-flex
            overflow-hidden
            justify-end
            transition-[width] duration-300
            w-0
            group-hover:w-10
            group-hover:w-20
          "
        >
          <svg
            width="117"
            height="15"
            viewBox="0 0 117 15"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-20"
          >
            <path
              d="M117.707 8.07112C118.098 7.6806 118.098 7.04743 117.707 6.65691L111.343 0.292946C110.953 -0.0975785 110.319 -0.0975785 109.929 0.292946C109.538 0.68347 109.538 1.31664 109.929 1.70716L115.586 7.36401L109.929 13.0209C109.538 13.4114 109.538 14.0446 109.929 14.4351C110.319 14.8256 110.953 14.8256 111.343 14.4351L117.707 8.07112ZM0 7.36401V8.36401H117V7.36401V6.36401H0V7.36401Z"
              fill="white"
            />
          </svg>
        </span>
      </div>
    </button>
  );
}
