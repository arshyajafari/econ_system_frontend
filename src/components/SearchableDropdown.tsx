import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, ReactNode, RefObject } from "react";

type SearchableDropdownProps = {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  children: ReactNode;
  id?: string;
  role?: string;
  className: string;
};

type DropdownPosition = Pick<CSSProperties, "top" | "bottom" | "left" | "width" | "maxHeight">;

export function SearchableDropdown({
  anchorRef,
  open,
  children,
  id,
  role = "listbox",
  className,
}: SearchableDropdownProps) {
  const [position, setPosition] = useState<DropdownPosition | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const gap = 8;
      const horizontalPadding = 8;
      const width = Math.min(rect.width, viewportWidth - horizontalPadding * 2);
      const left = Math.max(
        horizontalPadding,
        Math.min(rect.left, viewportWidth - width - horizontalPadding),
      );
      const spaceBelow = Math.max(0, viewportHeight - rect.bottom - gap);
      const spaceAbove = Math.max(0, rect.top - gap);
      const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
      const availableHeight = openAbove ? spaceAbove : spaceBelow;

      setPosition({
        ...(openAbove
          ? { bottom: viewportHeight - rect.top + gap }
          : { top: rect.bottom + gap }),
        left,
        width,
        maxHeight: Math.max(80, Math.min(320, availableHeight)),
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [anchorRef, open]);

  if (!open || !position || typeof document === "undefined") return null;

  return createPortal(
    <div
      id={id}
      role={role}
      className={className}
      style={{ position: "fixed", zIndex: 10000, ...position }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {children}
    </div>,
    document.body,
  );
}
