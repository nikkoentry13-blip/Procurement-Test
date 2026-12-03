import { useEffect, useRef, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";

const slugify = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * ComboBoxField: dropdown dengan opsi dari master list + bisa ketik manual.
 * Nilai yang diketik manual tetap tersimpan sebagai value (creatable select).
 */
const ComboBoxField = ({ value, options = [], onChange, placeholder = "Select or type", testId }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value || "");
  const ref = useRef(null);

  // Sinkronkan tampilan teks saat value berubah dari luar
  useEffect(() => {
    setText(value || "");
  }, [value]);

  const commit = (val) => {
    const clean = (val || "").trim();
    setText(clean);
    onChange(clean);
  };

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        if (open) {
          // Commit teks yang sedang diketik saat klik di luar
          const clean = (text || "").trim();
          onChange(clean);
          setText(clean);
        }
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open, text, onChange]);

  const query = (text || "").trim().toLowerCase();
  const filtered =
    query && query !== (value || "").trim().toLowerCase()
      ? options.filter((o) => o.toLowerCase().includes(query))
      : options;
  const exactMatch = options.some((o) => o.trim().toLowerCase() === query);
  const showCreate = query.length > 0 && !exactMatch;

  return (
    <div className="select-field combobox-field" ref={ref}>
      <div className="input-box search-trigger">
        <input
          type="text"
          className="search-input"
          placeholder={placeholder}
          value={text}
          data-testid={testId}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(text);
              setOpen(false);
            }
            if (e.key === "Escape") {
              setText(value || "");
              setOpen(false);
            }
          }}
        />
        <ChevronDown
          size={18}
          strokeWidth={1.8}
          className="select-chevron"
          onClick={() => setOpen((o) => !o)}
        />
      </div>
      {open && (
        <div className="select-menu" data-testid={`${testId}-menu`}>
          {filtered.map((o) => (
            <div
              key={o}
              className={`select-option${o === value ? " selected" : ""}`}
              data-testid={`${testId}-option-${slugify(o)}`}
              onMouseDown={(e) => {
                e.preventDefault();
                commit(o);
                setOpen(false);
              }}
            >
              {o}
            </div>
          ))}
          {showCreate && (
            <div
              className="select-option create-option"
              data-testid={`${testId}-create-option`}
              onMouseDown={(e) => {
                e.preventDefault();
                commit(text);
                setOpen(false);
              }}
            >
              <Plus size={14} strokeWidth={2} />
              <span>
                Use "{text.trim()}" (new)
              </span>
            </div>
          )}
          {filtered.length === 0 && !showCreate && (
            <div className="select-empty">No options</div>
          )}
        </div>
      )}
    </div>
  );
};

export default ComboBoxField;
