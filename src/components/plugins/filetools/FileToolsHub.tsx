import React from "react";
import { FileToolId } from "../../../types/plugins";
import { ToolGlyph } from "./ToolGlyph";
import { useI18n } from "../../../i18n";
import { TOOL_CARDS } from "./fileToolsHelpers";

interface FileToolsHubProps {
  isDragOver: boolean;
  onSelectTool: (tool: FileToolId) => void;
}

export const FileToolsHub: React.FC<FileToolsHubProps> = ({
  isDragOver,
  onSelectTool,
}) => {
  const { t } = useI18n();
  return (
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex flex-col px-0.5 transition-colors ${
          isDragOver ? "rounded-xl wdi-accent-soft wdi-accent-ring-2 p-2" : ""
        }`}
      >
        {isDragOver && (
          <div className="mb-2 flex items-center justify-center rounded-lg wdi-accent-soft py-1 text-[10px] font-bold wdi-accent-text">
            {t("filetools.dropFilesHere")}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {TOOL_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectTool(card.id)}
              className={`group flex min-h-24 flex-col items-center justify-center rounded-xl p-2.5 text-center transition cursor-pointer ${card.toneClass}`}
            >
              <div
                className={`mb-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs transition-transform group-hover:scale-105 ${card.badgeClass}`}
              >
                <ToolGlyph tool={card.id} className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold leading-tight">
                  {t(`filetools.tool.${card.id}.title`)}
                </div>
                <div className="mt-0.5 text-[10px] leading-tight opacity-75">
                  {t(`filetools.tool.${card.id}.subtitle`)}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
};
