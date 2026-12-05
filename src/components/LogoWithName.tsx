import React from "react";

const LogoWithName = ({
  className = "",
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
}) => {
  const sizeMap = {
    sm: "w-10 h-10",
    md: "w-14 h-14",
    lg: "w-20 h-20 sm:w-24 sm:h-24",
  };
  return (
    <div
      className={`flex select-none flex-col items-center justify-center gap-0 ${className}`}
      data-testid="logo-with-name"
    >
      <img
        src="/icons/artswarit-logo-96.png"
        alt=""
        aria-hidden="true"
        decoding="async"
        className={`object-contain ${sizeMap[size]}`}
      />
      <span className="font-semibold text-base sm:text-lg text-primary tracking-tight font-heading leading-none -mt-3.5 sm:-mt-4">
        Artswarit
      </span>
    </div>
  );
};

export default LogoWithName;
