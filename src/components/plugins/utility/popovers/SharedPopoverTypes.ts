export interface SharedPopoverBaseProps {
  anchorRect?: DOMRect | null;
  panelRect?: DOMRect | null;
  onOpenFullSettings?: () => void;
  onClose: () => void;
}
