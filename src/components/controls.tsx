/** Reusable form controls used across the labs and the Evidence Engine. */
import { useId } from 'react';
import type { CityDaily } from '../types';
import { useUi } from '../app/hooks';
import { classNames } from '../utils/format';

const CITY_NAMES_HI: Record<string, string> = {
  jamshedpur: 'जमशेदपुर',
  ranchi: 'राँची',
  mumbai: 'मुंबई',
  delhi: 'दिल्ली',
  chennai: 'चेन्नई',
  kolkata: 'कोलकाता',
  bengaluru: 'बेंगलुरु',
  nagpur: 'नागपुर',
};

export function cityLabel(city: { id: string; name: string }, language: 'en' | 'hi'): string {
  return language === 'hi' ? (CITY_NAMES_HI[city.id] ?? city.name) : city.name;
}

export function CitySelect({
  label,
  value,
  onChange,
  cities,
  excludeId,
  id,
}: {
  label: string;
  value: string;
  onChange: (cityId: string) => void;
  cities: readonly Pick<CityDaily, 'id' | 'name' | 'state'>[];
  excludeId?: string;
  id?: string;
}) {
  const { t, language } = useUi();
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <div className="min-w-0">
      <label htmlFor={selectId} className="label">
        {label}
      </label>
      <select id={selectId} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
        {cities
          .filter((city) => city.id !== excludeId)
          .map((city) => (
            <option key={city.id} value={city.id}>
              {cityLabel(city, language)}
            </option>
          ))}
        {cities.length === 1 ? <option value={value}>{t('(only city)', '(केवल शहर)')}</option> : null}
      </select>
    </div>
  );
}

export function YearSelect({
  label,
  value,
  onChange,
  min,
  max,
  id,
}: {
  label: string;
  value: number;
  onChange: (year: number) => void;
  min: number;
  max: number;
  id?: string;
}) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const years: number[] = [];
  for (let y = min; y <= max; y += 1) years.push(y);
  return (
    <div className="min-w-0">
      <label htmlFor={selectId} className="label">
        {label}
      </label>
      <select id={selectId} className="select mono" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          title={option.hint}
          className={classNames('chip', size === 'sm' && '!min-h-[1.75rem] !px-2.5 !text-[0.72rem]')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function FormField({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={classNames('min-w-0', className)}>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[0.72rem] leading-snug text-ink-soft">{hint}</p> : null}
    </div>
  );
}

/** Small labelled range display, e.g. "1991–2025". */
export function RangeNote({ children }: { children: React.ReactNode }) {
  return <p className="mono text-[0.78rem] text-ink-soft">{children}</p>;
}
