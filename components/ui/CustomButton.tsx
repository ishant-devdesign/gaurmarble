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
        transition-colors duration-300
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${className}
      `}
    >
      <div className="flex items-center justify-center px-6 py-4 gap-6">
        {/* LEFT ARROW */}
        <span
          className="
            overflow-hidden
            inline-flex
            justify-end
            transition-[width] duration-300
            w-10
            md:w-20
            group-hover:w-0
          "
        >
          <div>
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
          </div>
        </span>

        {/* TEXT */}
        <span
          className="
            whitespace-nowrap
            text-xl md:text-2xl
            transition-colors duration-300
            group-hover:text-white
            
          "
        >
          {children}
        </span>

        {/* RIGHT ARROW */}
        <span
          className="
  overflow-hidden
  inline-flex
  transition-[width] duration-300
  justify-end
  w-0
  group-hover:w-10
  md:group-hover:w-20
  text-white
"
        >
          <div>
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
          </div>
        </span>
      </div>
    </button>
  );
}
