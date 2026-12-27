import React from "react";

interface EtchedDividerProps {
  orientation?: "vertical" | "horizontal";
  className?: string;
}

export const EtchedDivider: React.FC<EtchedDividerProps> = ({
  orientation = "horizontal",
  className = "",
}) => {
  const baseClass =
    orientation === "vertical"
      ? "wdi-etched-divider-v"
      : "wdi-etched-divider-h";
  return (
    <div
      aria-hidden="true"
      className={`${baseClass}${className ? ` ${className}` : ""}`}
    />
  );
};
