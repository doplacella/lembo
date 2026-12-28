import React from "react";
import { FileToolId } from "../../../types/plugins";

export const ToolGlyph: React.FC<{ tool: FileToolId; className?: string }> = ({
  tool,
  className = "h-7 w-7",
}) => {
  switch (tool) {
    case "resize":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 15l-5-5L5 21M14 4h6v6M20 4l-5 5" />
        </svg>
      );
    case "convert":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h11l-3-3M17 17H6l3 3M20 11a8 8 0 0 1-3 6M4 13a8 8 0 0 1 3-6" />
        </svg>
      );
    case "img2pdf":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M8 16l2.5-3 2 2.5 2-2L17 16" />
        </svg>
      );
    case "rename":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h10M4 12h6M4 17h4M15 11l4.5-4.5a2 2 0 0 1 2.8 2.8L17.8 13.8 14 15l1-4z" />
        </svg>
      );
    case "pdf":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M9 13h6M9 17h4" />
        </svg>
      );
    case "archive":
      return (
        <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="4" rx="1.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 12h4" />
        </svg>
      );
  }
};
