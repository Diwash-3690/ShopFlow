import React, { useId } from "react";

function InputField({
  label,
  type = "text",
  placeholder,
  value,
  onChange,
  name,
  id,
  required = false,
  error = "",
}) {
  const generatedId = useId();
  const inputId = id || name || generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="space-y-1.5 text-left">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--foreground)]">
          {label} {required && <span className="text-rose-600" aria-hidden="true">*</span>}
        </label>
      )}

      <input
        id={inputId}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`w-full min-h-[44px] border rounded-xl px-3.5 py-2.5 text-sm text-[var(--foreground)] bg-[var(--card)] placeholder:text-[var(--muted-foreground)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--commerce-green)]/20 focus:border-[var(--commerce-green)] transition-[border-color,box-shadow] duration-150 ${
          error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : "border-[var(--input)] hover:border-[var(--border-strong)]"
        }`}
      />
      {error && (
        <p id={errorId} className="text-xs text-rose-600 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

export default InputField;
