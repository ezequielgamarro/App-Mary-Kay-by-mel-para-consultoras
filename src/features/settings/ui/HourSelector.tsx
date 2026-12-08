import { AppChipGroup } from '@/design-system';

import { formatHour } from '../domain/preferences';

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // de 7 a 20

type HourSelectorProps = {
  hour: number;
  disabled?: boolean;
  onChange: (hour: number) => void;
};

/** Selector simple de hora en punto: chips de 7:00 a 20:00; la elegida lleva tilde. */
export function HourSelector({ hour, disabled = false, onChange }: HourSelectorProps) {
  // Si la hora guardada no está en la lista, igual se muestra para poder ver cuál es.
  const hours = HOURS.includes(hour) ? HOURS : [...HOURS, hour].sort((a, b) => a - b);
  const options = hours.map((value) => ({
    value,
    label: formatHour(value),
    accessibilityLabel: `Avisar a las ${formatHour(value)}`,
  }));

  return (
    <AppChipGroup
      label="Hora del aviso"
      options={options}
      value={hour}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
