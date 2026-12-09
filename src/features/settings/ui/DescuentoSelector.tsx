import { AppChipGroup } from '@/design-system';

const OPCIONES = [0, 25, 30, 35, 40, 45, 50];

type Props = {
  pct: number;
  disabled?: boolean;
  onChange: (pct: number) => void;
};

/** Chips con los descuentos más comunes; el guardado se muestra aunque no esté en la lista. */
export function DescuentoSelector({ pct, disabled = false, onChange }: Props) {
  const values = OPCIONES.includes(pct) ? OPCIONES : [...OPCIONES, pct].sort((a, b) => a - b);
  return (
    <AppChipGroup
      label="Tu descuento de Mary Kay"
      options={values.map((value) => ({
        value,
        label: `${value} %`,
        accessibilityLabel: `Compro con ${value} % de descuento`,
      }))}
      value={pct}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
