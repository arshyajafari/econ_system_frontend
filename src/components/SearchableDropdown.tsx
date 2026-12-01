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
      if (!anchor || !anchor.isConnected) return;

      const rect = anchor.getBoundingClientRect();
      const visualViewport = window.visualViewport;
      const viewportLeft = visualViewport?.offsetLeft ?? 0;
      const viewportTop = visualViewport?.offsetTop ?? 0;
      const viewportWidth = visualViewport?.width ?? document.documentElement.clientWidth;
      const viewportHeight = visualViewport?.height ?? window.innerHeight;
      const viewportRight = viewportLeft + viewportWidth;
      const viewportBottom = viewportTop + viewportHeight;
      const gap = 8;
      const horizontalPadding = 8;

      const width = Math.max(
        0,
        Math.min(rect.width, viewportWidth - horizontalPadding * 2),
      );
      const left = Math.max(
        viewportLeft + horizontalPadding,
        Math.min(rect.left, viewportRight - width - horizontalPadding),
      );
      const spaceBelow = Math.max(0, viewportBottom - rect.bottom - gap);
      const spaceAbove = Math.max(0, rect.top - viewportTop - gap);
      const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
      const availableHeight = openAbove ? spaceAbove : spaceBelow;

      // CSS fixed coordinates are relative to the layout viewport, while the
      // visible viewport can move/resize independently on mobile keyboards.
      setPosition({
        ...(openAbove
          ? { bottom: window.innerHeight - rect.top + gap }
          : { top: rect.bottom + gap }),
        left,
        width,
        maxHeight: Math.min(320, availableHeight),
      });
    };

    updatePosition();

    const anchor = anchorRef.current;
    const resizeObserver = typeof ResizeObserver !== "undefined" && anchor
      ? new ResizeObserver(updatePosition)
      : null;

    if (anchor) resizeObserver?.observe(anchor);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);

    return () => {
      resizeObserver?.disconnect();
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
