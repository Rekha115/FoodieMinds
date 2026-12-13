import { useEffect, useRef, useState } from 'react';

export function useAddFeedback() {
  const [addingIds, setAddingIds] = useState<Record<number, boolean>>({});
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});
  const timersRef = useRef<Record<number, number>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const triggerAdd = async <T extends { id: number }>(
    item: T,
    onAdd: (item: T) => Promise<void> | void
  ) => {
    if (addingIds[item.id]) return;

    setAddingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await onAdd(item);
      if (timersRef.current[item.id]) {
        window.clearTimeout(timersRef.current[item.id]);
      }
      setAddedIds((prev) => ({ ...prev, [item.id]: true }));
      timersRef.current[item.id] = window.setTimeout(() => {
        setAddedIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        delete timersRef.current[item.id];
      }, 1500);
    } finally {
      setAddingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  return {
    isAdding: (id: number) => Boolean(addingIds[id]),
    isAdded: (id: number) => Boolean(addedIds[id]),
    triggerAdd
  };
}
