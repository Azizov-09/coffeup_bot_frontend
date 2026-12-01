import { LocationCard } from './LocationCard';

interface LocationProps {
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  landmark?: string | null;
  entrance?: string | null;
  apartment?: string | null;
  instructions?: string | null;
  phone?: string | null;
}

export function DeliveryLocation(props: LocationProps) {
  return (
    <LocationCard
      info={{
        fulfillment: 'DELIVERY',
        address: props.address,
        latitude: props.latitude,
        longitude: props.longitude,
        landmark: props.landmark ?? null,
        entrance: props.entrance ?? null,
        apartment: props.apartment ?? null,
        deliveryInstructions: props.instructions ?? null,
        branchName: '',
        customerPhone: props.phone ?? null,
      }}
    />
  );
}
