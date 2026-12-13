import { useEffect, useState } from 'react';
import type { PickupConfig } from '../types/api';
import { IconPin } from './Icons';

export interface CampusLocationInput {
  collegeName: string;
  campusName: string;
  pickupLocation: string;
  landmark: string;
}

interface CampusLocationModalProps {
  pickupConfig: PickupConfig | null;
  onClose: () => void;
  onSaveLocation: (input: CampusLocationInput) => Promise<void>;
}

export function CampusLocationModal({
  pickupConfig,
  onClose,
  onSaveLocation
}: CampusLocationModalProps) {
  const [collegeName, setCollegeName] = useState(pickupConfig?.collegeName || '');
  const [campusName, setCampusName] = useState(pickupConfig?.campusName || '');
  const [pickupLocation, setPickupLocation] = useState(pickupConfig?.pickupLocation || '');
  const [landmark, setLandmark] = useState(pickupConfig?.landmark || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCollege = collegeName.trim();
    const cleanPickup = pickupLocation.trim();
    if (!cleanCollege) {
      setError('Please enter your College / University Name.');
      return;
    }
    if (!cleanPickup) {
      setError('Please enter your Pickup Location / Address.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSaveLocation({
        collegeName: cleanCollege,
        campusName: campusName.trim(),
        pickupLocation: cleanPickup,
        landmark: landmark.trim()
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save campus location');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Configure Campus Location"
    >
      <div className="modal-card" style={{ width: 'min(540px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <span className="tag">Proposed Campus Pickup · Pilot Simulation</span>
            <h2 style={{ margin: '8px 0 4px', fontSize: 22 }}>
              {pickupConfig?.isConfigured ? 'Edit Campus Pickup Location' : 'Add Your Campus Location'}
            </h2>
          </div>
          <button type="button" className="chip" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="m" style={{ marginBottom: 14 }}>
          Enter your college and preferred campus gate or collection point. Changing this updates your pickup details across all screens without clearing your cart or orders.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="fld" style={{ gridTemplateColumns: '1fr', gap: 12 }}>
            <label>
              College / University Name *
              <input
                type="text"
                placeholder="e.g., ABC College of Engineering"
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                required
              />
            </label>

            <label>
              Campus Name (optional)
              <input
                type="text"
                placeholder="e.g., Main Campus or North Campus"
                value={campusName}
                onChange={(e) => setCampusName(e.target.value)}
              />
            </label>

            <label>
              Pickup Location / Address *
              <input
                type="text"
                placeholder="e.g., Gate No. 2"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                required
              />
            </label>

            <label>
              Landmark (optional)
              <input
                type="text"
                placeholder="e.g., Near Central Library"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />
            </label>
          </div>

          {error && (
            <p className="note" style={{ color: '#c62828', fontWeight: 600, marginBottom: 10 }}>
              {error}
            </p>
          )}

          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
            <button type="button" className="chip" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="b" disabled={saving}>
              <IconPin /> {saving ? 'Saving...' : 'Save Location'}
            </button>
          </div>
        </form>

        <p className="note" style={{ marginTop: 14 }}>
          Proposed FoodieMinds feature for campus pilot simulation — colleges and pickup points are not officially partnered with Swiggy.
        </p>
      </div>
    </div>
  );
}
