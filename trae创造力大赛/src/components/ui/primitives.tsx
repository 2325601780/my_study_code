import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { ClaimStatus } from "@/domain/types";
import ui from "./ui.module.css";

const STATUS: Record<
  ClaimStatus,
  { label: string; icon: string; className: string; sealClassName: string }
> = {
  confirmed: {
    label: "已确认",
    icon: "✓",
    className: ui.stOk,
    sealClassName: ""
  },
  pending: {
    label: "待确认",
    icon: "○",
    className: ui.stPending,
    sealClassName: ui.sealPending
  },
  "missing-auth": {
    label: "缺授权",
    icon: "⊘",
    className: ui.stWarn,
    sealClassName: ui.sealWarn
  },
  "need-evidence": {
    label: "待补证",
    icon: "◌",
    className: ui.stWarn,
    sealClassName: ui.sealWarn
  },
  "high-risk": {
    label: "高风险",
    icon: "▲",
    className: ui.stRisk,
    sealClassName: ui.sealRisk
  },
  excluded: {
    label: "已排除",
    icon: "×",
    className: ui.stMuted,
    sealClassName: ""
  }
};

export function StatusTag({ status }: { status: ClaimStatus }) {
  const meta = STATUS[status];
  return (
    <span className={`${ui.tag} ${meta.className}`}>
      <span aria-hidden="true">{meta.icon}</span>
      {meta.label}
    </span>
  );
}

export function Seal({ status, animate }: { status: ClaimStatus; animate?: boolean }) {
  const meta = STATUS[status];
  return (
    <span
      className={`${ui.seal} ${meta.sealClassName} ${animate ? ui.sealIn : ""}`}
    >
      {meta.icon} {meta.label}
    </span>
  );
}

export function Notice({
  tone = "warning",
  className = "",
  children
}: {
  tone?: "warning" | "risk" | "ok" | "ai";
  className?: string;
  children: ReactNode;
}) {
  const toneClass = {
    warning: "",
    risk: ui.noticeRisk,
    ok: ui.noticeOk,
    ai: ui.noticeAi
  }[tone];

  return (
    <p className={`${ui.notice} ${toneClass} ${className}`.trim()} role="status">
      {children}
    </p>
  );
}

export function useToast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = setTimeout(() => setMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [message]);

  return { message, show: setMessage };
}

export function Toast({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <div className={ui.toast} role="status" aria-live="polite">
      {message}
    </div>
  );
}
