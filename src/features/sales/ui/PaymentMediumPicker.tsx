import { AppChipGroup } from '@/design-system';

import { PAYMENT_MEDIA, type PaymentMedium } from '../domain/sale';

type Props = {
  value: PaymentMedium;
  onChange: (value: PaymentMedium) => void;
  disabled?: boolean;
};

/** Elige cómo se pagó: efectivo, transferencia u otro. */
export function PaymentMediumPicker({ value, onChange, disabled }: Props) {
  return (
    <AppChipGroup
      label="Medio de pago"
      showLabel
      options={PAYMENT_MEDIA}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
