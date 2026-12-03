import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

const slugify = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const SelectField = ({ value, options = [], onChange, placeholder = "Select", testId, error }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <div className="select-field" ref={ref}>
      <button
        type="button"
        className={`input-box select-trigger${error ? " input-error" : ""}`}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={`select-value${value ? "" : " placeholder"}`}>
          {value || placeholder}
        </span>
        <ChevronDown size={18} strokeWidth={1.8} className="select-chevron" />
      </button>
      {open && (
        <div className="select-menu" data-testid={`${testId}-menu`}>
          {options.map((opt) => (
            <div
              key={opt}
              className={`select-option${opt === value ? " selected" : ""}`}
              data-testid={`${testId}-option-${slugify(opt)}`}
              onClick={() => {
                onChange(opt);
                setOpen(false);
              }}
            >
              <span>{opt}</span>
              {opt === value && <Check size={16} strokeWidth={2} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SelectField;
