import { useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import { Calendar } from "lucide-react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";

const DateField = ({ value, onChange, testId, error }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = value ? dayjs(value).toDate() : undefined;
  const display = value ? dayjs(value).format("D MMM YYYY") : "";

  return (
    <div className="date-field-wrap" ref={ref}>
      <button
        type="button"
        className={`input-box date-field${error ? " input-error" : ""}`}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={`date-display${display ? "" : " placeholder"}`}>
          {display || "Select date"}
        </span>
        <Calendar size={16} strokeWidth={1.8} className="date-icon" />
      </button>
      {open && (
        <div className="date-popover" data-testid={`${testId}-calendar`}>
          <DayPicker
            mode="single"
            selected={selected}
            defaultMonth={selected}
            showOutsideDays
            onSelect={(d) => {
              if (d) {
                onChange(dayjs(d).format("YYYY-MM-DD"));
                setOpen(false);
              }
            }}
          />
        </div>
      )}
    </div>
  );
};

export default DateField;
