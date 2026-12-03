import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatID } from "@/lib/format";

const slugify = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const SearchableSelect = ({ products = [], onSelect, placeholder = "Search product", testId }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="select-field searchable-select" ref={ref}>
      <div className="input-box search-trigger">
        <input
          type="text"
          className="search-input"
          placeholder={placeholder}
          value={query}
          data-testid={testId}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
        <ChevronDown size={18} strokeWidth={1.8} className="select-chevron" />
      </div>
      {open && (
        <div className="select-menu" data-testid={`${testId}-menu`}>
          {filtered.length === 0 ? (
            <div className="select-empty">No products found</div>
          ) : (
            filtered.map((p) => (
              <div
                key={p.name}
                className="select-option product-option"
                data-testid={`${testId}-option-${slugify(p.name)}`}
                onClick={() => {
                  onSelect(p);
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span className="product-option-name">{p.name}</span>
                <span className="product-option-price">Rp {formatID(p.unit_price)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default SearchableSelect;
