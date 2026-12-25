import React from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

const hours = Array.from({ length: 12 }, (_, i) => String(i + 1));
const minutes = ["00", "15", "30", "45"];

type Props = {
  label: string;
  value: string;
  timeZone: string;
  onChange: (date: Date) => void;
};

export default function ConcertDateTime({ label, value, timeZone, onChange }: Props) {
  const [day, hour, minute, period] = formatInTimeZone(value + "Z", timeZone, "yyyy-MM-dd h mm a").split(" ");

  function update(date: string, hh: string, mm: string, meridiem = period) {
    if (!date) return;
    const hour24 = (Number(hh) % 12) + (meridiem === "PM" ? 12 : 0);
    onChange(fromZonedTime(`${date}T${String(hour24).padStart(2, "0")}:${mm}`, timeZone));
  }

  return (
    <div className="form-row">
      <label className="form-label" htmlFor={label + "-date"}>{label} date</label>
      <div className="flex flex-wrap items-center gap-2 col-span-full xs:col-span-2">
        <input
          id={label + "-date"}
          className="simple-input"
          type="date"
          value={day}
          onChange={(e) => update(e.target.value, hour, minute)}
        />
        <select
          aria-label={label + " hour"}
          className="border-b-2 bg-transparent"
          value={hour}
          onChange={(e) => update(day, e.target.value, minute)}
        >
          {hours.map((hh) => <option key={hh} value={hh}>{hh}</option>)}
        </select>
        <span>:</span>
        <select
          aria-label={label + " minute"}
          className="border-b-2 bg-transparent"
          value={minute}
          onChange={(e) => update(day, hour, e.target.value)}
        >
          {/* Display an existing off-quarter time without offering it as a choice. */}
          {!minutes.includes(minute) && <option hidden disabled value={minute}>{minute}</option>}
          {minutes.map((mm) => <option key={mm} value={mm}>{mm}</option>)}
        </select>
        <select
          aria-label={label + " AM/PM"}
          className="border-b-2 bg-transparent"
          value={period}
          onChange={(e) => update(day, hour, minute, e.target.value)}
        >
          <option>AM</option>
          <option>PM</option>
        </select>
      </div>
    </div>
  );
}
