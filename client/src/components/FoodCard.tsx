import { useAddFeedback } from '../hooks/useAddFeedback';
import type { MenuItemRecord } from '../types/api';
import { IconClock } from './Icons';
import { PhotoSlot } from './PhotoSlot';

interface FoodCardProps {
  item: MenuItemRecord;
  onAdd: (item: MenuItemRecord) => Promise<void> | void;
  badgeText?: string;
  showSourceTag?: boolean;
}

export function FoodCard({ item, onAdd, badgeText, showSourceTag = false }: FoodCardProps) {
  const { isAdding, isAdded, triggerAdd } = useAddFeedback();
  const adding = isAdding(item.id);
  const added = isAdded(item.id);
  const isLiveReadOnly = item.source === 'swiggy_mcp';

  const buttonLabel = isLiveReadOnly
    ? 'Live Item'
    : adding
      ? 'Adding...'
      : added
        ? 'Added ✓'
        : '+ Add';

  return (
    <div className="card" style={{ position: 'relative' }}>
      <PhotoSlot imageKey={item.imageKey} imageUrl={item.imageUrl} label={item.name} className="img" />
      {badgeText && (
        <span className="tag g" style={{ position: 'absolute', top: 12, left: 12 }}>
          {badgeText}
        </span>
      )}
      <div className="cb">
        {showSourceTag && (
          <span
            className={`tag ${isLiveReadOnly ? 'g' : ''}`}
            style={{ marginBottom: 6 }}
          >
            {item.sourceLabel}
          </span>
        )}
        <h4>{item.name}</h4>
        <div className="m">
          <IconClock /> {item.prepMinutes} min ·{' '}
          <span className={`vd ${item.isVeg ? '' : 'nv'}`} aria-label={item.isVeg ? 'Veg' : 'Non-veg'} />{' '}
          {item.isVeg ? 'Veg' : 'Non-veg'} · {item.vendorName}
        </div>
        <div className="pr">
          <b>₹{item.price}</b>
          <button
            type="button"
            className={`add ${added ? 'added' : ''}`.trim()}
            onClick={() => void triggerAdd(item, onAdd)}
            disabled={isLiveReadOnly || adding}
            title={
              isLiveReadOnly
                ? 'Live Swiggy items are view-only in demo pickup checkout'
                : `Add ${item.name} to cart`
            }
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
