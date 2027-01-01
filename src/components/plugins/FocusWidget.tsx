import React from "react";
import type { PanelLayoutsState } from "../../utils/panelLayoutCore";
import {
  ModularPanelGrid,
  type ModularWidgetsBundle,
} from "./modular/ModularPanelGrid";

export interface FocusExpandedCardProps extends ModularWidgetsBundle {
  layoutsState?: PanelLayoutsState;
  onChangeLayoutsState?: (next: PanelLayoutsState) => void;
  onResetFocusLayout?: () => void;
  onSwitchToPanel?: (panelId: string) => void;
  onDragHoverBarPanel?: (panelId: string | null) => void;
  onWidgetSettingsOpenChange?: (open: boolean) => void;
  forceClosePopoverSeq?: number;
  editMode?: boolean;
  onEditModeChange?: (next: boolean) => void;
  snapSoundEnabled?: boolean;
  onToggleSnapSound?: () => void;
  onPlaySnapTick?: () => void;
}

export const FocusExpandedCard: React.FC<FocusExpandedCardProps> = ({
  layoutsState,
  onChangeLayoutsState,
  onResetFocusLayout,
  onSwitchToPanel,
  onDragHoverBarPanel,
  onWidgetSettingsOpenChange,
  forceClosePopoverSeq,
  editMode,
  onEditModeChange,
  snapSoundEnabled,
  onToggleSnapSound,
  onPlaySnapTick,
  ...widgets
}) => {
  return (
    <ModularPanelGrid
      panelId="focus"
      widgets={widgets}
      layoutsState={layoutsState}
      onChangeLayoutsState={onChangeLayoutsState}
      onResetCurrentPanel={onResetFocusLayout}
      onSwitchToPanel={onSwitchToPanel}
      onDragHoverBarPanel={onDragHoverBarPanel}
      onWidgetSettingsOpenChange={onWidgetSettingsOpenChange}
      forceClosePopoverSeq={forceClosePopoverSeq}
      editMode={editMode}
      onEditModeChange={onEditModeChange}
      snapSoundEnabled={snapSoundEnabled}
      onToggleSnapSound={onToggleSnapSound}
      onPlaySnapTick={onPlaySnapTick}
    />
  );
};
