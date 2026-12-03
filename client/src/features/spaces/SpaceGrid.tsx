import type { Space, SpaceStatus } from "../../shared/types";
import { STATUS_LABELS } from "../../shared/ui";

const STATUS_CLASS: Record<SpaceStatus, { cell: string; badge: string }> = {
  AVAILABLE: { cell: "space--available", badge: "status--available" },
  OCCUPIED: { cell: "space--occupied", badge: "status--occupied" },
  CLOSED: { cell: "space--closed", badge: "status--closed" },
};

export interface SpaceGridProps {
  spaces: Space[];
  selectedSpaceId: string | null;
  onSelect: (space: Space) => void;
}

/**
 * CSS Grid of parking spaces. Every cell shows the space identifier plus a text status label
 * (colour is never the only signal). Only AVAILABLE spaces are selectable; OCCUPIED/CLOSED
 * cells are disabled and cannot be activated. Selected space is marked visibly
 * (`aria-pressed` + `aria-selected`).
 */
export function SpaceGrid({ spaces, selectedSpaceId, onSelect }: SpaceGridProps) {
  return (
    <div className="space-grid" role="group" aria-label="Parking spaces">
      {spaces.map((space) => {
        const available = space.status === "AVAILABLE";
        const selected = available && space.id === selectedSpaceId;
        const { cell, badge } = STATUS_CLASS[space.status];
        return (
          <button
            key={space.id}
            type="button"
            className={`space ${cell}${selected ? " space--selected" : ""}`}
            disabled={!available}
            aria-disabled={!available}
            aria-pressed={selected}
            onClick={() => {
              // Belt and braces: disabled buttons cannot fire click, and we re-check here.
              if (available) onSelect(space);
            }}
          >
            <span className="space__code">{space.spaceCode}</span>
            <span className={`status ${badge}`}>{STATUS_LABELS[space.status]}</span>
          </button>
        );
      })}
    </div>
  );
}
