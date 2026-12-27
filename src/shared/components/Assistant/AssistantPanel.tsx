import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SquarePen, X } from "lucide-react";

import { IconButton, ResizeHandle } from "@/shared/components/ui";
import { useResizable } from "@/shared/hooks/useResizable";

import styles from "./Assistant.module.css";
import { AssistantAvatar } from "./AssistantAvatar";
import {
  PANEL_DEFAULT,
  PANEL_MAX,
  PANEL_MIN,
  PANEL_STEP,
  clampPanelWidth,
  panelMax,
  readPanelWidth,
  savePanelWidth,
} from "./panelWidth";

/** CSS zoom of the shell around the panel: pointer positions are in screen px, widths in CSS px. */
function zoomOf(element: HTMLElement | null) {
  if (!element?.offsetWidth) return 1;
  return element.getBoundingClientRect().width / element.offsetWidth || 1;
}

interface AssistantPanelProps {
  title: string;
  busy: boolean;
  onClose: () => void;
  onNewChat: () => void;
  canStartNew: boolean;
  /** Extra buttons before "new chat". */
  actions?: ReactNode;
  /** Escape is left to something open on top of the panel. */
  ignoreEscape?: boolean;
  footer: ReactNode;
  children: ReactNode;
}

/**
 * Floating chat panel on the right. The page behind stays usable, so figures and answers can be read side by side.
 * Dragged by its left edge (width remembered); full screen on phones.
 */
export function AssistantPanel({
  title,
  busy,
  onClose,
  onNewChat,
  canStartNew,
  actions,
  ignoreEscape = false,
  footer,
  children,
}: AssistantPanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(() => readPanelWidth(window.localStorage, window.innerWidth));
  const [maxWidth, setMaxWidth] = useState(PANEL_MAX);

  useEffect(() => {
    const onResize = () => {
      const viewport = window.innerWidth / zoomOf(panelRef.current);
      setMaxWidth(panelMax(viewport));
      setWidth((value) => clampPanelWidth(value, viewport));
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (ignoreEscape) return;
    const onKey = (event: KeyboardEvent) => {
      // A native dialog on top of the page handles its own Escape.
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ignoreEscape, onClose]);

  const commitWidth = useCallback((value: number) => {
    setWidth(value);
    savePanelWidth(window.localStorage, value === PANEL_DEFAULT ? null : value);
  }, []);
  const resizable = useResizable({
    width,
    min: PANEL_MIN,
    max: maxWidth,
    defaultWidth: Math.min(PANEL_DEFAULT, maxWidth),
    onCommit: commitWidth,
    edge: "left",
    step: PANEL_STEP,
  });

  return (
    <aside
      ref={panelRef}
      className={styles.panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-dragging={resizable.dragging || undefined}
      style={{ ["--panel-w" as string]: `${resizable.width}px` }}
    >
      <ResizeHandle
        className={styles.resizeHandle}
        label="Kéo để đổi độ rộng khung trợ lý"
        value={resizable.width}
        min={PANEL_MIN}
        max={maxWidth}
        edge="left"
        dragging={resizable.dragging}
        {...resizable.handleProps}
      />
      <header className={styles.header}>
        <AssistantAvatar size="md" />
        <h2 id={titleId}>{title}</h2>
        {actions}
        <IconButton label="Cuộc trò chuyện mới" onClick={onNewChat} disabled={busy || !canStartNew}>
          <SquarePen size={17} />
        </IconButton>
        <IconButton label="Đóng trợ lý" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </header>
      <div className={styles.body}>{children}</div>
      <footer className={styles.footer}>{footer}</footer>
    </aside>
  );
}
