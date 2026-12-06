"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// A password input with a show/hide button. Hidden by default. React 19 passes `ref`
// as a prop, so react-hook-form's register() spreads straight onto it.
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} spellCheck={false} autoCapitalize="off" autoCorrect="off" className={`${className ?? "input"} pr-14`} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-[var(--field-radius)] text-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Icon className="size-5" aria-hidden />
      </button>
    </div>
  );
}
