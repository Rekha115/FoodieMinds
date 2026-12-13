import type { MenuItemRecord } from '../types/api';
import { IconClock } from './Icons';
import { PhotoSlot } from './PhotoSlot';

interface FoodCardProps {
  item: MenuItemRecord;
  onAdd: (item: MenuItemRecord) => void;
  badgeText?: string;
  showSourceTag?: boolean;
}

export function FoodCard({ item, onAdd, badgeText, showSourceTag = false }: FoodCardProps) {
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
            className={`tag ${item.source === 'swiggy_mcp' ? 'g' : ''}`}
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
            className="add"
            onClick={() => onAdd(item)}
            disabled={item.source === 'swiggy_mcp'}
            title={
              item.source === 'swiggy_mcp'
                ? 'Live Swiggy items are view-only in demo pickup checkout'
                : `Add ${item.name} to cart`
            }
          >
            {item.source === 'swiggy_mcp' ? 'Live Item' : '+ Add'}
          </button>
        </div>
      </div>
    </div>
  );
}
