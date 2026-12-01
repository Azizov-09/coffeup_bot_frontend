import { ExternalLink, MapPin, Navigation, Phone } from 'lucide-react';
import { isValidCoordinates, mapLinks, sanitizePhoneHref } from '../lib/format';
import type { FulfillmentType } from '../lib/labels';
import { PermissionGuard } from './PermissionGuard';
import { FulfillmentBadge } from './StatusBadge';

export interface GeoInfo {
  fulfillment: FulfillmentType;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  landmark: string | null;
  entrance: string | null;
  apartment: string | null;
  deliveryInstructions: string | null;
  branchName: string;
  customerPhone: string | null;
}

export function LocationCard({ info }: { info: GeoInfo }) {
  const links = mapLinks(info.latitude, info.longitude);
  const hasCoords = isValidCoordinates(info.latitude, info.longitude);
  const phoneHref = sanitizePhoneHref(info.customerPhone);

  return (
    <PermissionGuard roles={['ADMIN', 'OPERATOR']}>
      <div className="location-card">
        <div className="location-header">
          <div className="location-title">
            <MapPin size={18} />
            <strong>Manzil va joylashuv</strong>
          </div>
          <FulfillmentBadge type={info.fulfillment} />
        </div>

        <dl className="detail-list">
          {info.branchName && (
            <div>
              <dt>Filial</dt>
              <dd>{info.branchName}</dd>
            </div>
          )}
        {info.fulfillment === 'DELIVERY' ? (
          <>
            <div>
              <dt>Manzil</dt>
              <dd>{info.address ?? 'Manzil kiritilmagan'}</dd>
            </div>
            {(info.landmark || info.entrance || info.apartment) && (
              <div>
                <dt>Mo'ljal va kirish</dt>
                <dd>
                  {[
                    info.landmark,
                    info.entrance ? `Pod'ezd: ${info.entrance}` : null,
                    info.apartment ? `Xonadon: ${info.apartment}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              </div>
            )}
            {info.deliveryInstructions && (
              <div>
                <dt>Yetkazish izohi</dt>
                <dd>{info.deliveryInstructions}</dd>
              </div>
            )}
            <div>
              <dt>GPS koordinatalar</dt>
              <dd>
                {hasCoords
                  ? `${info.latitude?.toFixed(6)}, ${info.longitude?.toFixed(6)}`
                  : 'GPS koordinatalari mavjud emas'}
              </dd>
            </div>
          </>
        ) : (
          <div>
            <dt>Topshirish usuli</dt>
            <dd>Mijoz filialdan olib ketadi</dd>
          </div>
        )}
      </dl>

      <div className="button-row location-actions">
        {links ? (
          <>
            <a
              className="button button-secondary"
              href={links.google}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={16} />
              Google Maps
              <ExternalLink size={14} />
            </a>
            <a
              className="button button-secondary"
              href={links.yandex}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MapPin size={16} />
              Yandex Maps
              <ExternalLink size={14} />
            </a>
          </>
        ) : (
          info.fulfillment === 'DELIVERY' && (
            <span className="status-badge status-warning">GPS xaritasi uchun koordinata yo'q</span>
          )
        )}
        {phoneHref && (
          <a className="button button-primary" href={phoneHref}>
            <Phone size={16} />
            Mijoz bilan bog'lanish
          </a>
        )}
      </div>
      </div>
    </PermissionGuard>
  );
}
