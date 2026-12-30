import React from "react";
import type { WeatherCondition } from "../../../types/plugins";

export const WeatherIcon: React.FC<{
  condition: WeatherCondition;
  isDay: boolean;
  className?: string;
}> = ({ condition, isDay, className = "h-4 w-4" }) => {
  switch (condition) {
    case "clear":
      return isDay ? (
        <svg
          className={`${className} text-amber-400`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="5" />
          <path
            d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg
          className={`${className} text-indigo-300`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      );
    case "partly-cloudy":
      return (
        <svg
          className={`${className} text-amber-300`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <circle cx="9" cy="9" r="4" />
          <path
            className="text-zinc-300 dark:text-zinc-200"
            d="M17.5 19H9a5 5 0 1 1 .9-9.9A6 6 0 0 1 21 12a4.5 4.5 0 0 1-3.5 7z"
          />
        </svg>
      );
    case "rain":
      return (
        <svg
          className={`${className} text-sky-400`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            d="M17.5 15H9a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 20.5 9a4 4 0 0 1-3 6z"
          />
          <path strokeLinecap="round" d="M9 18l-1 3m4-3-1 3m4-3-1 3" />
        </svg>
      );
    case "snow":
      return (
        <svg
          className={`${className} text-cyan-200`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            d="M12 2v20M2 12h20m-2.93-7.07L4.93 19.07m0-14.14 14.14 14.14"
          />
        </svg>
      );
    case "storm":
      return (
        <svg
          className={`${className} text-yellow-400`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
        </svg>
      );
    case "fog":
    case "cloudy":
    default:
      return (
        <svg
          className={`${className} text-zinc-400 dark:text-zinc-300`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M17.5 19H7a5 5 0 0 1-.5-9.97A6.5 6.5 0 0 1 19 10.5a4.5 4.5 0 0 1-1.5 8.5z" />
        </svg>
      );
  }
};
