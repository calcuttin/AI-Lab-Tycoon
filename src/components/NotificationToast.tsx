import { useEffect, useState } from 'react';
import { subscribeToNotifications, type NotificationPayload } from '../systems/feedback';

interface Notification extends NotificationPayload {
  id: string;
  count?: number;
}

function addNotification(current: Notification[], next: Notification) {
  if (!next.challenge) return [...current, next];
  const prior = current.find(n => n.challenge === next.challenge);
  if (!prior) return [...current, next];
  const count = (prior.count ?? 1) + 1;
  const reward = (prior.reward ?? 0) + (next.reward ?? 0);
  const message = `${count} ${next.challenge} challenges · +$${reward.toLocaleString()}`;
  return current.map(n => n === prior ? { ...next, count, reward, message } : n);
}

export default function NotificationToast() {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    // At fast speed several game days can pass before one toast expires.
    const timers = new Map<string, number>();
    const unsubscribe = subscribeToNotifications(notification => {
      setNotifications(prev => addNotification(prev, notification));
      const key = notification.challenge ?? notification.id;
      window.clearTimeout(timers.get(key));
      timers.set(key, window.setTimeout(() => {
        setNotifications(prev => prev.filter(entry => entry.id !== notification.id));
        timers.delete(key);
      }, notification.duration ?? 3000));
    });
    return () => {
      unsubscribe();
      timers.forEach(timer => window.clearTimeout(timer));
    };
  }, []);

  if (notifications.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[400] space-y-2 pointer-events-none"
      style={{ fontFamily: 'var(--font-pixel)' }}
      aria-live="polite"
      aria-atomic="false"
    >
      {notifications.map((notif) => {
        const colors = {
          success: { bg: '#a5c992', border: '#425637', text: '#24311d' },
          info: { bg: '#b7d98e', border: '#536b3e', text: '#24311d' },
          warning: { bg: '#d9b778', border: '#b45309', text: '#24311d' },
          error: { bg: '#e49a8e', border: '#b91c1c', text: '#24311d' },
        };

        const color = colors[notif.type];

        return (
          <div
            key={notif.challenge ?? notif.id}
            className="px-5 py-3 rounded-lg relative overflow-hidden"
            role={notif.type === 'error' ? 'alert' : 'status'}
            style={{
              background: `linear-gradient(180deg, ${color.bg} 0%, ${color.bg}dd 100%)`,
              border: `1px solid ${color.border}`,
              boxShadow: 'none',
              color: color.text,
              minWidth: 280,
              maxWidth: 'min(400px, calc(100vw - 32px))',
              overflowWrap: 'anywhere',
              animation: 'slideInRight 0.3s ease-out',
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 'bold', textShadow: 'none' }}>
              {notif.message}
            </div>
          </div>
        );
      })}

      <style>{`
        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(100%);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>
    </div>
  );
}
