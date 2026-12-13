import type { VendorRecord } from '../types/api';
import { IconClock } from './Icons';
import { PhotoSlot } from './PhotoSlot';

interface VendorCardProps {
  vendor: VendorRecord;
  onViewMenu: (vendor: VendorRecord) => void;
}

export function VendorCard({ vendor, onViewMenu }: VendorCardProps) {
  const previewText = vendor.menuPreview?.length ? vendor.menuPreview.join(' · ') : vendor.cuisine;

  return (
    <div className="card">
      <PhotoSlot
        imageKey={vendor.imageKey}
        imageUrl={vendor.imageUrl}
        label={vendor.name}
        className="img"
      />
      <div className="cb">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <span className={`tag ${vendor.source === 'swiggy_mcp' ? 'g' : ''}`}>
            {vendor.sourceLabel}
          </span>
          {vendor.rating !== null && (
            <span className="tag g">★ {vendor.rating.toFixed(1)}</span>
          )}
        </div>
        <h4 style={{ marginTop: 4 }}>{vendor.name}</h4>
        <div className="m">
          {vendor.cuisine} · {vendor.priceRange} · <IconClock /> {vendor.prepTimeRange}
        </div>
        <div className="m" style={{ marginTop: 4 }}>
          <span className={`vd ${vendor.isVeg ? '' : 'nv'}`} />{' '}
          {vendor.isVeg ? 'Pure Veg' : 'Veg & Non-veg'} · Pickup: {vendor.pickupLocation}
        </div>
        <div className="m" style={{ marginTop: 4 }}>
          Menu: {previewText}
        </div>
        <div className="pr">
          <span />
          <button type="button" className="add" onClick={() => onViewMenu(vendor)}>
            View Menu
          </button>
        </div>
      </div>
    </div>
  );
}
