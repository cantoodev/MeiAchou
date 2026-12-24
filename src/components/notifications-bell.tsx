"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Bell, CheckCheck, Clock, FileWarning, RefreshCw, Settings2 } from "lucide-react";
import type { NotificationScope, PanelNotificationItem } from "@/app/api/app/notificacoes/route";

interface NotificationsBellProps {
  companyId: string;
  onSelectMatch?: (matchId: string) => void;
  onOpenCertidoes?: () => void;
  onOpenAlertSettings?: () => void;
}

const POLL_INTERVAL_MS = 5 * 60 * 1000; // atualiza silenciosamente a cada 5 min

function formatRelativeSync(iso: string | null): string {
  if (!iso) return "Aguardando primeiro sync";
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 2) return "Sync agora há pouco";
  if (diffMin < 60) return `Sync há ${diffMin} min`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `Sync há ${hours}h`;
  return `Sync em ${new Date(iso).toLocaleDateString("pt-BR")}`;
}

export function NotificationsBell({
  companyId,
  onSelectMatch,
  onOpenCertidoes,
  onOpenAlertSettings,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PanelNotificationItem[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [notificationScope, setNotificationScope] = useState<NotificationScope>("vale_only");
  const [loading, setLoading] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  const storageKey = `meiachou_seen_alerts_${companyId}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSeenIds(parsed.filter((v): v is string => typeof v === "string"));
          return;
        }
      }
      setSeenIds([]);
    } catch {
      setSeenIds([]);
    }
  }, [storageKey]);

  const fetchNotifications = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(
          `/api/app/notificacoes?companyId=${encodeURIComponent(companyId)}`,
          { credentials: "include" },
        );
        if (!res.ok) return;
        const payload = (await res.json()) as {
          items?: PanelNotificationItem[];
          lastSyncAt?: string | null;
          notificationScope?: NotificationScope;
        };
        setItems(payload.items ?? []);
        setLastSyncAt(payload.lastSyncAt ?? null);
        if (payload.notificationScope === "vale_and_avalie" || payload.notificationScope === "vale_only") {
          setNotificationScope(payload.notificationScope);
        }
      } catch {
        // Silencioso para não poluir a experiência do painel
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [companyId],
  );

  useEffect(() => {
    void fetchNotifications(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications(true);
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const seenSet = new Set(seenIds);
  const unreadCount = items.filter((item) => !seenSet.has(item.id)).length;

  function markAllSeen() {
    const allIds = Array.from(new Set([...seenIds, ...items.map((i) => i.id)])).slice(-80);
    setSeenIds(allIds);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(allIds));
    } catch {
      // Ignora erro de quota
    }
  }

  function markOneSeen(id: string) {
    if (seenSet.has(id)) return;
    const next = Array.from(new Set([...seenIds, id])).slice(-80);
    setSeenIds(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignora erro de quota
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <m.button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchNotifications(true);
        }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", stiffness: 500, damping: 28 }}
        aria-label={
          unreadCount > 0
            ? `Alertas (${unreadCount} não lidos)`
            : "Alertas e notificações"
        }
        aria-expanded={open}
        className="rail-btn relative"
      >
        <Bell className="h-[17px] w-[17px]" />
        {unreadCount > 0 && (
          <span className="font-mono-num absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </m.button>

      <AnimatePresence>
        {open && (
          <m.div
            role="dialog"
            aria-label="Central de alertas rápidos"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="surface-elevated fixed inset-x-4 top-[68px] z-50 w-auto overflow-hidden rounded-[18px] p-3 text-[13px] sm:origin-top-right sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-[360px]"
          >
            {/* Topo */}
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-1 pb-2.5">
              <div>
                <p className="text-[13.5px] font-semibold text-[var(--ink)]">
                  Alertas rápidos
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {formatRelativeSync(lastSyncAt)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void fetchNotifications(false)}
                  title="Atualizar alertas agora"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllSeen}
                    title="Marcar todos como lidos"
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)]"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Lidos
                  </button>
                )}
              </div>
            </div>

            {/* Lista de alertas */}
            <div className="mt-2 max-h-[320px] space-y-1.5 overflow-y-auto pr-0.5">
              {items.length === 0 ? (
                <div className="py-8 text-center text-[12.5px] text-[var(--ink-muted)]">
                  Nenhum alerta urgente no momento.
                  <br />
                  {notificationScope === "vale_and_avalie" ? (
                    <>
                      Novos editais <strong>Vale</strong> e <strong>Avalie</strong> aparecerão aqui
                      automaticamente.
                    </>
                  ) : (
                    <>
                      Novos editais <strong>Vale</strong> aparecerão aqui automaticamente.
                    </>
                  )}
                </div>
              ) : (
                items.map((item) => {
                  const unread = !seenSet.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        markOneSeen(item.id);
                        setOpen(false);
                        if (item.kind === "certidao") {
                          onOpenCertidoes?.();
                        } else if (item.matchId) {
                          onSelectMatch?.(item.matchId);
                        }
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-[12px] p-2.5 text-left transition-colors hover:bg-[var(--surface)] ${
                        unread ? "bg-[var(--bg)]" : "opacity-80"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          item.kind === "certidao"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : item.urgent
                              ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                              : "bg-[var(--surface)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {item.kind === "certidao" ? (
                          <FileWarning className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              item.kind === "certidao"
                                ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                : "bg-[var(--brand-soft)] text-[var(--brand)]"
                            }`}
                          >
                            {item.badge}
                          </span>
                          {unread && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand)]" />
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[12.5px] font-medium leading-snug text-[var(--ink)]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Rodapé */}
            <div className="mt-2 flex items-center justify-between border-t border-[var(--hairline)] px-1 pt-2.5 text-[11.5px]">
              <span className="text-[var(--ink-muted)]">
                {notificationScope === "vale_and_avalie"
                  ? "Editais Vale, Avalie e certidões"
                  : "Apenas editais Vale e certidões"}
              </span>
              {onOpenAlertSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAlertSettings();
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline"
                >
                  <Settings2 className="h-3 w-3" />
                  Configurar
                </button>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
